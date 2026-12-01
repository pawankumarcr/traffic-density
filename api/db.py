import os
import psycopg2


def _load_env_file():
    env_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), ".env")
    if not os.path.exists(env_path):
        return
    with open(env_path, "r", encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, value = line.split("=", 1)
            os.environ.setdefault(key.strip(), value.strip())


_load_env_file()


def get_db_connection():
    default_host = "127.0.0.1" if os.name == "nt" else "172.27.48.1"
    host = os.getenv("DB_HOST", default_host)
    sslmode = os.getenv("DB_SSLMODE", "require" if "supabase.com" in host else "prefer")
    return psycopg2.connect(
        host=host,
        port=os.getenv("DB_PORT", "5432"),
        database=os.getenv("DB_NAME", "traffic-density"),
        user=os.getenv("DB_USER", "postgres"),
        password=os.getenv("DB_PASSWORD"),
        sslmode=sslmode,
        connect_timeout=int(os.getenv("DB_CONNECT_TIMEOUT", "10")),
    )
