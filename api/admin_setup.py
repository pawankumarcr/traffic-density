"""
One-time setup: add is_admin column to users table and grant admin to id=1.
Run with: DB_PASSWORD=pawan1234 python admin_setup.py
"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
os.environ.setdefault("DB_PASSWORD", "pawan1234")
from db import get_db_connection

conn = get_db_connection()
cur = conn.cursor()
cur.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS is_admin BOOLEAN NOT NULL DEFAULT FALSE")
cur.execute("UPDATE users SET is_admin = TRUE WHERE id = 1")
conn.commit()
cur.execute("SELECT id, username, email, is_admin FROM users")
rows = cur.fetchall()
print("Users in DB:")
for row in rows:
    print(" ", row)
cur.close()
conn.close()
print("Done.")
