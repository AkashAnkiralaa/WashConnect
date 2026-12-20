import os, dj_database_url
from django.db.backends.signals import connection_created

SECRET_KEY = os.environ["DJANGO_SECRET_KEY"]
ALLOWED_HOSTS = [
    "localhost",
    "127.0.0.1",
    "testserver",
    os.environ.get("RENDER_EXTERNAL_HOSTNAME", "washconnect-django.onrender.com"),
]
INSTALLED_APPS = [
    "django.contrib.contenttypes",
    "django.contrib.auth",
    "django.contrib.sessions",
    "corsheaders",
    "wash",
]
MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "corsheaders.middleware.CorsMiddleware",
    "django.middleware.common.CommonMiddleware",
]
CORS_ALLOWED_ORIGINS = [
    "capacitor://localhost",
    "https://washconnect-akash.vercel.app",
    "http://localhost:5173",
]
ROOT_URLCONF = "wash.views"
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"
USE_TZ = True
SESSION_COOKIE_AGE = 86400
DATA_UPLOAD_MAX_MEMORY_SIZE = 16384
GOOGLE_CLIENT_ID = os.getenv("GOOGLE_CLIENT_ID", "")
DATABASES = {
    "default": dj_database_url.parse(
        os.environ["DATABASE_URL"], conn_max_age=45, conn_health_checks=True
    )
}


def schema(sender, connection, **kwargs):
    if connection.vendor == "postgresql":
        with connection.cursor() as cursor:
            cursor.execute("SET search_path TO washconnect")


connection_created.connect(schema)

if DATABASES["default"]["ENGINE"] == "django.db.backends.postgresql":
    from pathlib import Path

    DATABASES["default"].setdefault("OPTIONS", {}).update(
        sslmode="verify-full",
        sslrootcert=str(Path(__file__).resolve().parent.parent / "supabase-ca.crt"),
    )
