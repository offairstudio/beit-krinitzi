import os
from pathlib import Path
from urllib.parse import urlparse

from django.core.exceptions import ImproperlyConfigured

BASE_DIR = Path(__file__).resolve().parent.parent
ENVIRONMENT = os.getenv("MUSEUM_ENV", "share" if os.getenv("VERCEL") == "1" else "")
LOCAL = ENVIRONMENT == "local"
SHARE = ENVIRONMENT == "share"
if LOCAL:
    STATE = Path(
        os.getenv(
            "MUSEUM_STATE_DIR",
            Path.home() / "Library/Application Support/BeitKrinitziMuseum",
        )
    )
elif SHARE:
    STATE = BASE_DIR / "share_data"
else:
    STATE = Path(os.environ["MUSEUM_STATE_DIR"])
if not SHARE:
    STATE.mkdir(mode=0o700, parents=True, exist_ok=True)
DEBUG = LOCAL
if LOCAL:
    # Local state is private and survives autoreload.
    from django.core.management.utils import get_random_secret_key

    keyfile = STATE / "secret"
    if not keyfile.exists():
        try:
            with open(
                os.open(keyfile, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600), "w"
            ) as out:
                out.write(get_random_secret_key())
        except FileExistsError:
            pass
    SECRET_KEY = keyfile.read_text()
    ALLOWED_HOSTS = ["127.0.0.1", "localhost", "[::1]"]
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.sqlite3",
            "NAME": STATE / "museum.sqlite3",
        }
    }
    WAGTAILADMIN_BASE_URL = "http://127.0.0.1:8766"
elif SHARE:
    SECRET_KEY = os.environ["DJANGO_SECRET_KEY"]
    share_host = os.getenv("VERCEL_PROJECT_PRODUCTION_URL", "localhost")
    ALLOWED_HOSTS = [
        host for host in (
            share_host, os.getenv("VERCEL_URL"), os.getenv("VERCEL_BRANCH_URL")
        ) if host
    ]
    WAGTAILADMIN_BASE_URL = f"https://{share_host}"
    share_build = os.getenv("MUSEUM_SHARE_BUILD") == "1"
    database = STATE / "museum.sqlite3"
    DATABASES = {"default": {
        "ENGINE": "django.db.backends.sqlite3",
        "NAME": database if share_build else f"{database.as_uri()}?mode=ro&immutable=1",
    }}
    SESSION_COOKIE_SECURE = CSRF_COOKIE_SECURE = True
else:
    SECRET_KEY = os.environ["DJANGO_SECRET_KEY"]
    WAGTAILADMIN_BASE_URL = os.environ["PUBLIC_ORIGIN"].rstrip("/")
    origin = urlparse(WAGTAILADMIN_BASE_URL)
    if (
        origin.scheme != "https"
        or not origin.hostname
        or origin.path
        or len(SECRET_KEY) < 50
    ):
        raise ImproperlyConfigured("Set a valid HTTPS origin and a strong secret.")
    ALLOWED_HOSTS = [origin.hostname]
    CSRF_TRUSTED_ORIGINS = [WAGTAILADMIN_BASE_URL]
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.postgresql",
            "NAME": os.environ["PGDATABASE"],
            "USER": os.environ["PGUSER"],
            "PASSWORD": os.environ["PGPASSWORD"],
            "HOST": os.environ["PGHOST"],
            "PORT": os.getenv("PGPORT", "5432"),
            "OPTIONS": {"sslmode": os.getenv("PGSSLMODE", "verify-full")},
        }
    }
    SECURE_SSL_REDIRECT = SESSION_COOKIE_SECURE = CSRF_COOKIE_SECURE = True
    SECURE_HSTS_SECONDS = 31536000
    SECURE_HSTS_INCLUDE_SUBDOMAINS = os.getenv("HSTS_SUBDOMAINS") == "1"
    SECURE_HSTS_PRELOAD = os.getenv("HSTS_PRELOAD") == "1"
    if os.getenv("TRUST_TLS_PROXY") == "1":
        SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
    EMAIL_BACKEND = "django.core.mail.backends.smtp.EmailBackend"
    EMAIL_HOST = os.getenv("EMAIL_HOST", "localhost")
    EMAIL_PORT = int(os.getenv("EMAIL_PORT", "587"))
    EMAIL_USE_TLS = True
    EMAIL_HOST_USER = os.getenv("EMAIL_HOST_USER", "")
    EMAIL_HOST_PASSWORD = os.getenv("EMAIL_HOST_PASSWORD", "")
    DEFAULT_FROM_EMAIL = os.getenv("DEFAULT_FROM_EMAIL", "webmaster@" + origin.hostname)

INSTALLED_APPS = [
    "home",
    # Serve local assets through WhiteNoise too, so scroll-seekable films support byte ranges.
    *(["whitenoise.runserver_nostatic"] if LOCAL or SHARE else []),
    "wagtail.contrib.redirects",
    "wagtail.sites",
    "wagtail.users",
    "wagtail.snippets",
    "wagtail.documents",
    "wagtail.images",
    "wagtail.search",
    "wagtail.admin",
    "wagtail",
    "modelcluster",
    "taggit",
    "django_filters",
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "axes",
]
MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
    "axes.middleware.AxesMiddleware",
    "home.middleware.PublicHeaders",
    "wagtail.contrib.redirects.middleware.RedirectMiddleware",
]
AUTHENTICATION_BACKENDS = [
    "axes.backends.AxesStandaloneBackend",
    "django.contrib.auth.backends.ModelBackend",
]
AXES_FAILURE_LIMIT = 6
AXES_COOLOFF_TIME = 1
AXES_LOCKOUT_PARAMETERS = [["username", "ip_address"]]
ROOT_URLCONF = "config.share_urls" if SHARE else "config.urls"
WSGI_APPLICATION = "config.wsgi.application"
TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
                "home.context.design_assets",
            ]
        },
    }
]
AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation." + name}
    for name in [
        "UserAttributeSimilarityValidator",
        "MinimumLengthValidator",
        "CommonPasswordValidator",
        "NumericPasswordValidator",
    ]
]
LANGUAGE_CODE = "he"
WAGTAIL_CONTENT_LANGUAGES = [("he", "עברית")]
TIME_ZONE = "Asia/Jerusalem"
USE_TZ = USE_I18N = True
STATIC_URL = "/static/"
STATIC_ROOT = STATE / "static"
MEDIA_ROOT = STATE / "media"
MEDIA_URL = "/static/published-media/" if SHARE else "/media/"
STATICFILES_DIRS = (
    [STATE / "dev-fonts"] if LOCAL and (STATE / "dev-fonts").exists() else []
)
LOCAL_FILM_PREVIEW = False
if LOCAL:
    production = BASE_DIR.parent / "assets/production"
    plates = production / "krinitzi-rise/reconstruction-04/site-demo"
    shot = production / "krinitzi-rise/reconstruction-03/site-demo"
    street = production / "map-journey/street-take-01/site-demo"
    LOCAL_FILM_PREVIEW = all(asset.is_file() for asset in (
        shot / "preview.css", street / "street-journey.mp4",
        *(plates / name for name in (
            "opening.webp", "standing.webp", "rise-first.webp", "rise.mp4",
            "settling.mp4", "leaves.mp4", "leaves-mask.png",
        )),
    ))
    if LOCAL_FILM_PREVIEW:
        STATICFILES_DIRS.extend([("frames", plates), ("shot", shot), ("map-street", street)])
if SHARE:
    STATICFILES_DIRS.extend(
        (prefix, folder) for prefix, folder in (
            ("published-media/images", MEDIA_ROOT / "images"),
            ("frames", STATE / "frames"),
            ("shot", STATE / "shot"),
            ("map-street", STATE / "map-street"),
            ("museum/fonts", STATE / "webfonts"),
        ) if folder.is_dir()
    )
STORAGES = {
    "default": {"BACKEND": "django.core.files.storage.FileSystemStorage"},
    "staticfiles": {
        "BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"
        if LOCAL or SHARE
        else "whitenoise.storage.CompressedManifestStaticFilesStorage"
    },
}
WAGTAIL_SITE_NAME = "בית קריניצי"
WAGTAILIMAGES_MAX_UPLOAD_SIZE = 16 * 1024 * 1024
WAGTAILIMAGES_EXTENSIONS = ["gif", "jpg", "jpeg", "png", "webp"]
WAGTAILDOCS_EXTENSIONS = ["pdf"]
WAGTAILDOCS_SERVE_METHOD = "serve_view"
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"
X_FRAME_OPTIONS = "DENY"
SECURE_REFERRER_POLICY = "strict-origin-when-cross-origin"
if LOCAL:
    EMAIL_BACKEND = "django.core.mail.backends.console.EmailBackend"

# Supply the same asset layout under a licensed static directory for release.
font_dir = None if SHARE else os.getenv("MUSEUM_WEBFONT_DIR")
if font_dir:
    STATICFILES_DIRS.append(Path(font_dir))
MUSEUM_WEBFONT_STYLESHEET = (
    "museum/fonts/display.css"
    if font_dir or (LOCAL and (STATE / "dev-fonts/museum/fonts/display.css").exists())
    else ""
)
if SHARE and (
    (STATE / "webfonts" / "barlev-share.css").is_file()
    or any(os.getenv(name) for name in ("MUSEUM_BARLEV_REGULAR_WOFF2", "MUSEUM_BARLEV_WOFF2"))
):
    MUSEUM_WEBFONT_STYLESHEET = "museum/fonts/barlev-share.css"
DATA_UPLOAD_MAX_NUMBER_FIELDS = 10000

FILM_ORIGINS = [
    url.rstrip("/") for url in os.getenv("MUSEUM_FILM_ORIGINS", "").split() if url
]
