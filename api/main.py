import os
import base64
import hashlib
import hmac
import json
import re
import secrets
import time
import uuid
import shutil
import subprocess
from io import BytesIO

from db import get_db_connection
from fastapi import FastAPI, UploadFile, File, HTTPException, BackgroundTasks, Depends, Header, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, StreamingResponse, JSONResponse
from openpyxl import Workbook

from psycopg2 import IntegrityError, sql
from pydantic import BaseModel, Field
from typing import Optional

app = FastAPI(title="Traffic Density API")

DEFAULT_CORS_ORIGINS = [
    "http://localhost:5173",
    "http://localhost:5174",
    "http://localhost:5175",
    "http://localhost:5176",
]
CORS_ORIGINS = [
    origin.strip()
    for origin in os.environ.get("CORS_ORIGINS", ",".join(DEFAULT_CORS_ORIGINS)).split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    origin = request.headers.get("origin", "")
    headers = {}
    if origin and (
        origin in CORS_ORIGINS
        or re.fullmatch(r"https://.*\.vercel\.app", origin)
    ):
        headers = {
            "Access-Control-Allow-Origin": origin,
            "Access-Control-Allow-Credentials": "true",
        }
    return JSONResponse(
        status_code=500,
        content={"detail": f"Server error: {str(exc)}"},
        headers=headers,
    )

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
UPLOAD_DIR = os.path.join(BASE_DIR, "uploads")
OUTPUT_DIR = os.path.join(BASE_DIR, "outputs")

os.makedirs(UPLOAD_DIR, exist_ok=True)
os.makedirs(OUTPUT_DIR, exist_ok=True)

ALLOWED_EXTENSIONS = {".mp4", ".avi", ".mov", ".mkv", ".webm"}

jobs = {}
AUTH_SECRET = os.environ.get("TRAFFIC_AUTH_SECRET") or secrets.token_urlsafe(48)

class AuthPayload(BaseModel):
    email: str = Field(min_length=3, max_length=254)
    password: str = Field(min_length=8, max_length=128)
    name: Optional[str] = Field(default=None, max_length=100)

def _users_schema(cursor):
    cursor.execute(
        """
        SELECT column_name, data_type, is_nullable, column_default
        FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = 'users'
        ORDER BY ordinal_position
        """
    )

    rows = cursor.fetchall()

    columns = {
        row[0].lower(): {
            "name": row[0],
            "type": row[1],
            "nullable": row[2] == "YES",
            "default": row[3],
        }
        for row in rows
    }

    if not columns:
        cursor.execute(
            """
            CREATE TABLE IF NOT EXISTS public.users (
                id SERIAL PRIMARY KEY,
                username VARCHAR(100),
                email VARCHAR(254) UNIQUE NOT NULL,
                password_hash TEXT NOT NULL,
                is_admin BOOLEAN NOT NULL DEFAULT FALSE,
                created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
            )
            """
        )
        cursor.connection.commit()
        cursor.execute(
            """
            SELECT column_name, data_type, is_nullable, column_default
            FROM information_schema.columns
            WHERE table_schema = current_schema() AND table_name = 'users'
            ORDER BY ordinal_position
            """
        )
        rows = cursor.fetchall()
        columns = {
            row[0].lower(): {
                "name": row[0],
                "type": row[1],
                "nullable": row[2] == "YES",
                "default": row[3],
            }
            for row in rows
        }

    if not columns:
        raise HTTPException(
            status_code=500,
            detail="The public.users table was not found."
        )

    email_column = next(
        (columns[key]["name"] for key in ("email", "email_address") if key in columns),
        None
    )

    password_column = next(
        (
            columns[key]["name"]
            for key in ("password_hash", "hashed_password", "password", "pass_hash")
            if key in columns
        ),
        None
    )

    name_column = next(
        (
            columns[key]["name"]
            for key in ("name", "full_name", "username", "user_name", "display_name")
            if key in columns
        ),
        None
    )

    id_column = next(
        (columns[key]["name"] for key in ("id", "user_id") if key in columns),
        None
    )

    if not email_column or not password_column:
        raise HTTPException(
            status_code=500,
            detail="The users table needs an email column and a password or password_hash column."
        )

    return columns, email_column, password_column, name_column, id_column

def _password_hash(password):
    salt = secrets.token_bytes(16)
    rounds = 310000

    digest = hashlib.pbkdf2_hmac(
        "sha256",
        password.encode("utf-8"),
        salt,
        rounds
    )

    salt_text = base64.urlsafe_b64encode(salt).decode("ascii").rstrip("=")
    digest_text = base64.urlsafe_b64encode(digest).decode("ascii").rstrip("=")

    return f"pbkdf2_sha256${rounds}${salt_text}${digest_text}"

def _verify_password(password, stored_value):
    stored = str(stored_value or "")

    if stored.startswith("pbkdf2_sha256$"):
        try:
            _, rounds, salt_text, digest_text = stored.split("$", 3)

            salt = base64.urlsafe_b64decode(
                salt_text + "=" * (-len(salt_text) % 4)
            )

            expected = base64.urlsafe_b64decode(
                digest_text + "=" * (-len(digest_text) % 4)
            )

            actual = hashlib.pbkdf2_hmac(
                "sha256",
                password.encode("utf-8"),
                salt,
                int(rounds)
            )

            return hmac.compare_digest(actual, expected), False

        except (ValueError, TypeError):
            return False, False

    return hmac.compare_digest(
        stored.encode("utf-8"),
        password.encode("utf-8")
    ), True

def _make_access_token(user):
    payload = {
        "sub": str(user["id"] or user["email"]),
        "email": user["email"],
        "name": user["name"],
        "is_admin": user.get("is_admin", False),
        "exp": int(time.time()) + 86400,
    }

    body = base64.urlsafe_b64encode(
        json.dumps(payload, separators=(",", ":")).encode("utf-8")
    ).decode("ascii").rstrip("=")

    signature = hmac.new(
        AUTH_SECRET.encode("utf-8"),
        body.encode("ascii"),
        hashlib.sha256
    ).digest()

    signature_text = base64.urlsafe_b64encode(
        signature
    ).decode("ascii").rstrip("=")

    return f"{body}.{signature_text}"

def _decode_access_token(token):
    try:
        body, signature_text = token.split(".", 1)

        expected = hmac.new(
            AUTH_SECRET.encode("utf-8"),
            body.encode("ascii"),
            hashlib.sha256
        ).digest()

        supplied = base64.urlsafe_b64decode(
            signature_text + "=" * (-len(signature_text) % 4)
        )

        if not hmac.compare_digest(expected, supplied):
            return None

        payload_bytes = base64.urlsafe_b64decode(
            body + "=" * (-len(body) % 4)
        )

        payload = json.loads(payload_bytes.decode("utf-8"))

        return payload if int(payload.get("exp", 0)) > int(time.time()) else None

    except (ValueError, TypeError, json.JSONDecodeError):
        return None

def get_current_user(authorization: Optional[str] = Header(default=None)):
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(
            status_code=401,
            detail="Please sign in to continue."
        )

    user = _decode_access_token(authorization.split(None, 1)[1].strip())

    if not user:
        raise HTTPException(
            status_code=401,
            detail="Your session expired. Please sign in again."
        )

    return user

def _public_user(row, description, email_column, name_column, id_column):
    values = {
        column.name: value
        for column, value in zip(description, row)
    }

    email = values.get(email_column, "")
    name = values.get(name_column, "") if name_column else ""
    user_id = values.get(id_column, email) if id_column else email

    return {
        "id": str(user_id),
        "name": str(name or email),
        "email": str(email),
        "is_admin": bool(values.get("is_admin", False)),
    }

def _auth_response(user):
    return {
        "access_token": _make_access_token(user),
        "token_type": "bearer",
        "user": user
    }

def _validate_email(email):
    normalized = email.strip().lower()

    if not re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+", normalized):
        raise HTTPException(
            status_code=422,
            detail="Enter a valid email address."
        )

    return normalized

@app.post("/auth/register")
def register_user(payload: AuthPayload):
    email = _validate_email(payload.email)

    if len(payload.password) < 8:
        raise HTTPException(
            status_code=422,
            detail="Password must be at least 8 characters."
        )

    conn = get_db_connection()
    cursor = conn.cursor()

    try:
        columns, email_column, password_column, name_column, id_column = _users_schema(cursor)

        cursor.execute(
            sql.SQL(
                "SELECT 1 FROM {} WHERE LOWER({}) = LOWER(%s) LIMIT 1"
            ).format(
                sql.Identifier("users"),
                sql.Identifier(email_column)
            ),
            (email,)
        )

        if cursor.fetchone():
            raise HTTPException(
                status_code=409,
                detail="An account with this email already exists."
            )

        values = {
            email_column: email,
            password_column: _password_hash(payload.password)
        }

        if name_column:
            values[name_column] = (
                (payload.name or "").strip() or email.split("@", 1)[0]
            )

        for key, column in columns.items():
            if (
                column["nullable"]
                or column["default"] is not None
                or column["name"] in values
            ):
                continue

            if key in ("created_at", "created_on", "registered_at") and "timestamp" in column["type"]:
                values[column["name"]] = time.strftime("%Y-%m-%d %H:%M:%S")
                continue

            if key in ("created_at", "created_on", "registered_at") and column["type"] == "date":
                values[column["name"]] = time.strftime("%Y-%m-%d")
                continue

            if column["name"] != id_column:
                raise HTTPException(
                    status_code=500,
                    detail=f"The users table requires the '{column['name']}' field. Add it to the registration form."
                )

        insert_columns = list(values.keys())

        query = sql.SQL(
            "INSERT INTO {} ({}) VALUES ({}) RETURNING *"
        ).format(
            sql.Identifier("users"),
            sql.SQL(", ").join(
                sql.Identifier(column) for column in insert_columns
            ),
            sql.SQL(", ").join(
                sql.Placeholder() for _ in insert_columns
            )
        )

        cursor.execute(
            query,
            tuple(values[column] for column in insert_columns)
        )

        row = cursor.fetchone()

        user = _public_user(
            row,
            cursor.description,
            email_column,
            name_column,
            id_column
        )

        conn.commit()

        return _auth_response(user)

    except IntegrityError:
        conn.rollback()

        raise HTTPException(
            status_code=409,
            detail="An account with this email already exists."
        )

    except Exception:
        conn.rollback()
        raise

    finally:
        cursor.close()
        conn.close()


def _require_admin(user):
    if not user.get("is_admin"):
        raise HTTPException(
            status_code=403,
            detail="Admin access is required."
        )


@app.get("/admin/users-report")
def admin_users_report(user=Depends(get_current_user)):
    _require_admin(user)
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        cursor.execute(
            """
            SELECT u.id, u.username, u.email, u.created_at, u.is_admin,
                   v.id AS video_id, v.filename, v.upload_date, v.status, v.job_id
            FROM users u
            FULL OUTER JOIN videos v ON v.user_id::text = u.id::text
            ORDER BY u.id ASC NULLS LAST, v.upload_date DESC NULLS LAST
            """
        )
        rows = cursor.fetchall()

        users_map = {}
        total_videos = 0
        completed_videos = 0
        failed_videos = 0

        for row in rows:
            uid, username, email, created_at, is_admin, vid, filename, upload_date, status, job_id = row
            map_key = uid if uid is not None else "unassigned"
            if map_key not in users_map:
                users_map[map_key] = {
                    "id": uid if uid is not None else "—",
                    "username": username or email or "Unassigned",
                    "email": email or "—",
                    "created_at": created_at.isoformat() if created_at else None,
                    "is_admin": bool(is_admin) if is_admin is not None else False,
                    "videos": [],
                }
            if vid is not None:
                total_videos += 1
                if status == "completed":
                    completed_videos += 1
                elif status == "failed":
                    failed_videos += 1
                users_map[map_key]["videos"].append({
                    "video_id": vid,
                    "filename": filename,
                    "upload_date": upload_date.isoformat() if upload_date else None,
                    "status": status or "unknown",
                    "job_id": job_id,
                    "video_url": f"/result/{job_id}" if status == "completed" and job_id else None,
                })

        return {
            "summary": {
                "total_users": len(users_map),
                "total_videos": total_videos,
                "completed_videos": completed_videos,
                "failed_videos": failed_videos,
            },
            "users": list(users_map.values()),
        }
    finally:
        cursor.close()
        conn.close()


@app.get("/admin/report.xlsx")
def admin_report_excel(user=Depends(get_current_user)):
    _require_admin(user)
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        cursor.execute(
            """
            SELECT u.id, u.username, u.email, u.created_at,
                   COUNT(v.id) AS video_count
            FROM users u
            LEFT JOIN videos v ON v.user_id::text = u.id::text
            GROUP BY u.id, u.username, u.email, u.created_at
            ORDER BY u.id ASC
            """
        )
        user_rows = cursor.fetchall()

        cursor.execute(
            """
            SELECT u.id, u.username, v.filename, v.upload_date, v.status, v.job_id
            FROM videos v
            LEFT JOIN users u ON v.user_id::text = u.id::text
            ORDER BY v.upload_date DESC NULLS LAST
            """
        )
        video_rows = cursor.fetchall()

        workbook = Workbook()
        users_sheet = workbook.active
        users_sheet.title = "Users"
        users_sheet.append(["User ID", "Username", "Email", "Registered At", "Videos Uploaded"])
        for uid, username, email, created_at, video_count in user_rows:
            users_sheet.append([
                uid,
                username or email,
                email,
                created_at.strftime("%Y-%m-%d %H:%M:%S") if created_at else "",
                int(video_count or 0),
            ])
        users_sheet.freeze_panes = "A2"
        users_sheet.auto_filter.ref = users_sheet.dimensions

        videos_sheet = workbook.create_sheet(title="Videos")
        videos_sheet.append(["User ID", "Username", "Filename", "Date", "Time", "Status", "Job ID", "Video Link"])
        for uid, username, filename, upload_date, status, job_id in video_rows:
            date_str = upload_date.strftime("%Y-%m-%d") if upload_date else ""
            time_str = upload_date.strftime("%H:%M:%S") if upload_date else ""
            video_link = f"http://127.0.0.1:8002/result/{job_id}" if status == "completed" and job_id else ""
            videos_sheet.append([
                uid if uid is not None else "Unassigned",
                username or "Unassigned",
                filename or "",
                date_str,
                time_str,
                status or "",
                job_id or "",
                video_link,
            ])
        videos_sheet.freeze_panes = "A2"
        videos_sheet.auto_filter.ref = videos_sheet.dimensions

        for sheet in (users_sheet, videos_sheet):
            for column_cells in sheet.columns:
                width = min(
                    max(max(len(str(cell.value or "")) for cell in column_cells) + 2, 12),
                    48
                )
                sheet.column_dimensions[column_cells[0].column_letter].width = width

        output = BytesIO()
        workbook.save(output)
        output.seek(0)

        return StreamingResponse(
            output,
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            headers={
                "Content-Disposition": 'attachment; filename="traffic-admin-report.xlsx"'
            }
        )
    finally:
        cursor.close()
        conn.close()

@app.post("/auth/login")
def login_user(payload: AuthPayload):
    email = _validate_email(payload.email)

    conn = get_db_connection()
    cursor = conn.cursor()

    try:
        _, email_column, password_column, name_column, id_column = _users_schema(cursor)

        cursor.execute(
            sql.SQL(
                "SELECT * FROM {} WHERE LOWER({}) = LOWER(%s) LIMIT 1"
            ).format(
                sql.Identifier("users"),
                sql.Identifier(email_column)
            ),
            (email,)
        )

        row = cursor.fetchone()

        if not row:
            raise HTTPException(
                status_code=401,
                detail="Email or password is incorrect."
            )

        values = {
            column.name: value
            for column, value in zip(cursor.description, row)
        }

        user = _public_user(
            row,
            cursor.description,
            email_column,
            name_column,
            id_column
        )

        valid, legacy_password = _verify_password(
            payload.password,
            values.get(password_column)
        )

        if not valid:
            raise HTTPException(
                status_code=401,
                detail="Email or password is incorrect."
            )

        if legacy_password:
            cursor.execute(
                sql.SQL(
                    "UPDATE {} SET {} = %s WHERE {} = %s"
                ).format(
                    sql.Identifier("users"),
                    sql.Identifier(password_column),
                    sql.Identifier(email_column)
                ),
                (_password_hash(payload.password), values[email_column])
            )

            conn.commit()

        return _auth_response(user)

    finally:
        cursor.close()
        conn.close()

@app.get("/auth/me")
def current_session(user=Depends(get_current_user)):
    return {
        "user": {
            "id": user["sub"],
            "name": user["name"],
            "email": user["email"],
            "is_admin": user.get("is_admin", False)
        }
    }

@app.get("/admin/users.xlsx")
def export_users_excel(user=Depends(get_current_user)):
    if not user.get("is_admin"):
        raise HTTPException(
            status_code=403,
            detail="Admin access is required to export user records."
        )

    conn = get_db_connection()
    cursor = conn.cursor()

    try:
        columns, email_column, _, name_column, id_column = _users_schema(cursor)

        admin_column = columns.get("is_admin")

        if not admin_column:
            raise HTTPException(
                status_code=403,
                detail="Admin export is not configured for this database."
            )

        cursor.execute(
            sql.SQL(
                "SELECT {} FROM {} WHERE LOWER({}) = LOWER(%s)"
            ).format(
                sql.Identifier(admin_column["name"]),
                sql.Identifier("users"),
                sql.Identifier(email_column)
            ),
            (user["email"],)
        )

        admin_row = cursor.fetchone()

        if not admin_row or not admin_row[0]:
            raise HTTPException(
                status_code=403,
                detail="Admin access is required to export user records."
            )

        exported = []

        for key, header in (
            (id_column, "User ID"),
            (name_column, "Username"),
            (email_column, "Email")
        ):
            if key and all(key != column for column, _ in exported):
                exported.append((key, header))

        date_column = next(
            (
                columns[key]["name"]
                for key in ("created_at", "created_on", "registered_at")
                if key in columns
            ),
            None
        )

        if date_column:
            exported.append((date_column, "Registered At"))

        if not exported:
            raise HTTPException(
                status_code=500,
                detail="No safe user fields are available to export."
            )

        cursor.execute(
            sql.SQL(
                "SELECT {} FROM {} ORDER BY {} ASC"
            ).format(
                sql.SQL(", ").join(
                    sql.Identifier(column) for column, _ in exported
                ),
                sql.Identifier("users"),
                sql.Identifier(email_column)
            )
        )

        rows = cursor.fetchall()

        workbook = Workbook()
        sheet = workbook.active
        sheet.title = "Users"

        sheet.append([header for _, header in exported])

        for row in rows:
            sheet.append(list(row))

            for cell in sheet[sheet.max_row]:
                if isinstance(cell.value, str):
                    cell.data_type = "s"

        sheet.freeze_panes = "A2"
        sheet.auto_filter.ref = sheet.dimensions

        for column_cells in sheet.columns:
            width = min(
                max(
                    max(len(str(cell.value or "")) for cell in column_cells) + 2,
                    12
                ),
                42
            )

            sheet.column_dimensions[
                column_cells[0].column_letter
            ].width = width

        output = BytesIO()
        workbook.save(output)
        output.seek(0)

        return StreamingResponse(
            output,
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            headers={
                "Content-Disposition": 'attachment; filename="traffic-users.xlsx"'
            }
        )

    finally:
        cursor.close()
        conn.close()


def _require_admin(user):
    if not user.get("is_admin"):
        raise HTTPException(
            status_code=403,
            detail="Admin access is required."
        )


@app.get("/admin/users-report")
def admin_users_report(user=Depends(get_current_user)):
    _require_admin(user)
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        cursor.execute(
            """
            SELECT u.id, u.username, u.email, u.created_at, u.is_admin,
                   v.id AS video_id, v.filename, v.upload_date, v.status, v.job_id
            FROM users u
            FULL OUTER JOIN videos v ON v.user_id::text = u.id::text
            ORDER BY u.id ASC NULLS LAST, v.upload_date DESC NULLS LAST
            """
        )
        rows = cursor.fetchall()

        users_map = {}
        total_videos = 0
        completed_videos = 0
        failed_videos = 0

        for row in rows:
            uid, username, email, created_at, is_admin, vid, filename, upload_date, status, job_id = row
            map_key = uid if uid is not None else "unassigned"
            if map_key not in users_map:
                users_map[map_key] = {
                    "id": uid if uid is not None else "—",
                    "username": username or email or "Unassigned",
                    "email": email or "—",
                    "created_at": created_at.isoformat() if created_at else None,
                    "is_admin": bool(is_admin) if is_admin is not None else False,
                    "videos": [],
                }
            if vid is not None:
                total_videos += 1
                if status == "completed":
                    completed_videos += 1
                elif status == "failed":
                    failed_videos += 1
                users_map[map_key]["videos"].append({
                    "video_id": vid,
                    "filename": filename,
                    "upload_date": upload_date.isoformat() if upload_date else None,
                    "status": status or "unknown",
                    "job_id": job_id,
                    "video_url": f"/result/{job_id}" if status == "completed" and job_id else None,
                })

        return {
            "summary": {
                "total_users": len(users_map),
                "total_videos": total_videos,
                "completed_videos": completed_videos,
                "failed_videos": failed_videos,
            },
            "users": list(users_map.values()),
        }
    finally:
        cursor.close()
        conn.close()


@app.get("/admin/report.xlsx")
def admin_report_excel(user=Depends(get_current_user)):
    _require_admin(user)
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        cursor.execute(
            """
            SELECT u.id, u.username, u.email, u.created_at,
                   COUNT(v.id) AS video_count
            FROM users u
            LEFT JOIN videos v ON v.user_id::text = u.id::text
            GROUP BY u.id, u.username, u.email, u.created_at
            ORDER BY u.id ASC
            """
        )
        user_rows = cursor.fetchall()

        cursor.execute(
            """
            SELECT u.id, u.username, v.filename, v.upload_date, v.status, v.job_id
            FROM videos v
            LEFT JOIN users u ON v.user_id::text = u.id::text
            ORDER BY v.upload_date DESC NULLS LAST
            """
        )
        video_rows = cursor.fetchall()

        workbook = Workbook()
        users_sheet = workbook.active
        users_sheet.title = "Users"
        users_sheet.append(["User ID", "Username", "Email", "Registered At", "Videos Uploaded"])
        for uid, username, email, created_at, video_count in user_rows:
            users_sheet.append([
                uid,
                username or email,
                email,
                created_at.strftime("%Y-%m-%d %H:%M:%S") if created_at else "",
                int(video_count or 0),
            ])
        users_sheet.freeze_panes = "A2"
        users_sheet.auto_filter.ref = users_sheet.dimensions

        videos_sheet = workbook.create_sheet(title="Videos")
        videos_sheet.append(["User ID", "Username", "Filename", "Date", "Time", "Status", "Job ID", "Video Link"])
        for uid, username, filename, upload_date, status, job_id in video_rows:
            date_str = upload_date.strftime("%Y-%m-%d") if upload_date else ""
            time_str = upload_date.strftime("%H:%M:%S") if upload_date else ""
            video_link = f"http://127.0.0.1:8002/result/{job_id}" if status == "completed" and job_id else ""
            videos_sheet.append([
                uid if uid is not None else "Unassigned",
                username or "Unassigned",
                filename or "",
                date_str,
                time_str,
                status or "",
                job_id or "",
                video_link,
            ])
        videos_sheet.freeze_panes = "A2"
        videos_sheet.auto_filter.ref = videos_sheet.dimensions

        for sheet in (users_sheet, videos_sheet):
            for column_cells in sheet.columns:
                width = min(
                    max(max(len(str(cell.value or "")) for cell in column_cells) + 2, 12),
                    48
                )
                sheet.column_dimensions[column_cells[0].column_letter].width = width

        output = BytesIO()
        workbook.save(output)
        output.seek(0)

        return StreamingResponse(
            output,
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            headers={
                "Content-Disposition": 'attachment; filename="traffic-admin-report.xlsx"'
            }
        )
    finally:
        cursor.close()
        conn.close()

def update_video_db(job_id, status, result_path=None):
    conn = get_db_connection()

    try:
        cursor = conn.cursor()

        cursor.execute(
            """
            UPDATE videos
            SET status = %s, result_path = %s
            WHERE job_id = %s
            """,
            (status, result_path, job_id)
        )

        conn.commit()
        cursor.close()

    finally:
        conn.close()

@app.get("/")
def home():
    return {"message": "Traffic Density API is running"}

@app.get("/health")
def health():
    return {"status": "online"}

def run_processing(job_id, input_path, output_path):
    try:
        from processor import process_video

        jobs[job_id]["status"] = "processing"

        try:
            update_video_db(job_id, "processing")
        except Exception as db_error:
            print("Database update error:", db_error)

        def update_progress(progress_data):
            jobs[job_id].update(progress_data)

        result = process_video(
            input_path,
            output_path,
            progress_callback=update_progress
        )

        jobs[job_id].update({
            "status": "completed",
            "progress": 100,
            "result": result
        })

        try:
            update_video_db(job_id, "completed", output_path)
        except Exception as db_error:
            print("Database update error:", db_error)

    except Exception as error:
        jobs[job_id].update({
            "status": "failed",
            "error": str(error)
        })

        try:
            update_video_db(job_id, "failed")
        except Exception as db_error:
            print("Database update error:", db_error)

# --------------------------------------------------
# VIDEO UPLOAD - AUTHENTICATION TEMPORARILY REMOVED
# --------------------------------------------------

@app.post("/upload")
async def upload_video(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    authorization: Optional[str] = Header(default=None),
):
    uploader_id = None
    if authorization and authorization.lower().startswith("bearer "):
        token_user = _decode_access_token(authorization.split(None, 1)[1].strip())
        if token_user and str(token_user.get("sub", "")).isdigit():
            uploader_id = int(token_user["sub"])
    extension = os.path.splitext(file.filename or "")[1].lower()

    if extension not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail="Unsupported video format."
        )

    job_id = str(uuid.uuid4())

    input_path = os.path.join(
        UPLOAD_DIR,
        f"{job_id}{extension}"
    )

    output_path = os.path.join(
        OUTPUT_DIR,
        f"{job_id}_processed.mp4"
    )

    original_preview_path = os.path.join(
        UPLOAD_DIR,
        f"{job_id}_preview.mp4"
    )

    # Save uploaded video

    try:
        with open(input_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)

    finally:
        await file.close()

    # Generate browser-compatible preview

    try:
        subprocess.run(
            [
                "ffmpeg", "-y", "-i", input_path,
                "-map", "0:v:0", "-map", "0:a?",
                "-vf", "scale='min(1920,iw)':-2",
                "-c:v", "libx264", "-profile:v", "main", "-level:v", "4.1",
                "-pix_fmt", "yuv420p", "-preset", "veryfast", "-crf", "23",
                "-c:a", "aac", "-b:a", "128k",
                "-movflags", "+faststart",
                original_preview_path,
            ],
            check=True,
            capture_output=True,
            text=True,
        )

    except subprocess.CalledProcessError as error:
        raise HTTPException(
            status_code=400,
            detail=f"Could not prepare browser video preview: {error.stderr[-1000:]}"
        ) from error

    # Insert video metadata into PostgreSQL

    conn = None
    cursor = None

    try:
        conn = get_db_connection()
        cursor = conn.cursor()

        cursor.execute(
            """
            SELECT data_type FROM information_schema.columns
            WHERE table_schema = current_schema() AND table_name = 'videos' AND column_name = 'user_id'
            """
        )
        uid_col = cursor.fetchone()
        safe_uploader_id = uploader_id
        if uid_col and uid_col[0] == "uuid" and isinstance(uploader_id, int):
            safe_uploader_id = None

        cursor.execute(
            """
            INSERT INTO videos (job_id, user_id, filename, file_path, status, result_path)
            VALUES (%s, %s, %s, %s, %s, %s)
            """,
            (job_id, safe_uploader_id, file.filename, input_path, "queued", None)
        )

        conn.commit()

    except Exception as db_error:
        if conn:
            conn.rollback()

        print("Database insertion error:", db_error)

        raise HTTPException(
            status_code=500,
            detail="Could not save video details to database."
        )

    finally:
        if cursor:
            cursor.close()

        if conn:
            conn.close()

    # Create in-memory job

    jobs[job_id] = {
        "status": "queued",
        "progress": 0,
        "processed_frames": 0,
        "total_frames": 0,
        "original_preview_path": original_preview_path,
        "graph_data": []
    }

    # Start background processing

    background_tasks.add_task(
        run_processing,
        job_id,
        input_path,
        output_path
    )

    return {
        "message": "Video uploaded successfully.",
        "job_id": job_id,
        "status": "queued"
    }

# --------------------------------------------------
# ORIGINAL VIDEO - AUTHENTICATION TEMPORARILY REMOVED
# --------------------------------------------------

@app.get("/original/{job_id}")
def get_original_preview(job_id: str):
    if job_id not in jobs:
        raise HTTPException(
            status_code=404,
            detail="Job not found."
        )

    preview_path = jobs[job_id].get("original_preview_path")

    if not preview_path or not os.path.exists(preview_path):
        raise HTTPException(
            status_code=404,
            detail="Original video preview not found."
        )

    return FileResponse(
        preview_path,
        media_type="video/mp4"
    )

# --------------------------------------------------
# STATUS - AUTHENTICATION TEMPORARILY REMOVED
# --------------------------------------------------

@app.get("/status/{job_id}")
def get_status(job_id: str):
    if job_id not in jobs:
        raise HTTPException(
            status_code=404,
            detail="Job not found."
        )

    return jobs[job_id]

# --------------------------------------------------
# PROCESSED VIDEO - AUTHENTICATION TEMPORARILY REMOVED
# --------------------------------------------------

@app.get("/result/{job_id}")
def get_result(job_id: str):
    if job_id not in jobs:
        raise HTTPException(
            status_code=404,
            detail="Job not found."
        )

    if jobs[job_id]["status"] != "completed":
        raise HTTPException(
            status_code=409,
            detail="Video processing is not completed yet."
        )

    output_path = jobs[job_id]["result"]["output_path"]

    if not os.path.exists(output_path):
        raise HTTPException(
            status_code=404,
            detail="Processed video file not found."
        )

    return FileResponse(
        output_path,
        media_type="video/mp4",
        filename="traffic_processed.mp4"
    )

@app.get("/saved-video")
def saved_video(current_user=Depends(get_current_user)):
    video_path = os.path.join(
        OUTPUT_DIR,
        "d4b8cc78-17fb-4f54-9d7c-7b15ceb32edc_processed.mp4"
    )

    if not os.path.exists(video_path):
        raise HTTPException(
            status_code=404,
            detail="Saved video not found."
        )

    return FileResponse(
        video_path,
        media_type="video/mp4",
        filename="processed_traffic.mp4"
    )