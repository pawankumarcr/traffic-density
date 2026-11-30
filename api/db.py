import os
import psycopg2

def get_db_connection():
    # FastAPI may run directly on Windows or inside WSL. PostgreSQL is on the
    # Windows host, so each runtime needs the host address it can reach.
    default_host = "127.0.0.1" if os.name == "nt" else "172.27.48.1"
    return psycopg2.connect(
        host=os.getenv("DB_HOST", default_host),
        port=os.getenv("DB_PORT", "5432"),
        database=os.getenv("DB_NAME", "traffic-density"),
        user=os.getenv("DB_USER", "postgres"),
        password=os.getenv("DB_PASSWORD"),
        connect_timeout=int(os.getenv("DB_CONNECT_TIMEOUT", "5")),
    )
