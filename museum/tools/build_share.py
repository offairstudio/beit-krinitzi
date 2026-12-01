"""Build the public, read-only sharing edition from versioned release inputs."""

from base64 import b64decode
import json
import os
from pathlib import Path
from shutil import copyfile, rmtree
import sys


MUSEUM = Path(__file__).resolve().parents[1]
STATE = MUSEUM / "share_data"
PRODUCTION = MUSEUM.parent / "assets/production"


def main():
    sys.path.insert(0, str(MUSEUM))
    os.environ.update(
        DJANGO_SETTINGS_MODULE="config.settings",
        MUSEUM_ENV="share",
        MUSEUM_SHARE_BUILD="1",
    )
    from django.core.management.utils import get_random_secret_key

    os.environ.setdefault("DJANGO_SECRET_KEY", get_random_secret_key())

    # Stage assets before settings discover static-file directories.
    if STATE.exists():
        rmtree(STATE)
    (STATE / "static").mkdir(parents=True)
    films = PRODUCTION / "krinitzi-rise/reconstruction-04/site-demo"
    copy_assets(films, "frames", (
        "leaves-mask.png", "leaves.mp4", "opening.webp", "rise-first.webp",
        "rise.mp4", "standing.webp",
    ))
    copy_assets(PRODUCTION / "krinitzi-rise/reconstruction-03/site-demo", "shot", ("preview.css",))
    copy_assets(PRODUCTION / "map-journey/street-take-01/site-demo", "map-street", ("street-journey.mp4",))
    (STATE / "media/images").mkdir(parents=True, exist_ok=True)
    if encoded_font := os.getenv("MUSEUM_BARLEV_WOFF2"):
        font = b64decode(encoded_font, validate=True)
        if len(font) < 48 or font[:4] != b"wOF2" or int.from_bytes(font[8:12], "big") != len(font):
            raise ValueError("MUSEUM_BARLEV_WOFF2 must contain a complete WOFF2 file.")
        webfonts = STATE / "webfonts"
        webfonts.mkdir()
        (webfonts / "barlev-aaa-bold.woff2").write_bytes(font)
        copyfile(MUSEUM / "tools/barlev-share.css", webfonts / "barlev-share.css")

    import django

    django.setup()
    from django.conf import settings
    from django.core.management import call_command
    from django.test import Client
    from wagtail.images import get_image_model

    from home.models import CollectionEntry

    call_command("migrate", interactive=False, verbosity=0)
    call_command("seed_museum")
    client = Client(HTTP_HOST=settings.ALLOWED_HOSTS[0])
    chapters = json.loads((MUSEUM / "seed/interior.json").read_text())
    for path in ("/", "/?still=1", *(page["path"] for page in chapters)):
        response = client.get(path)
        if response.status_code != 200:
            raise RuntimeError(f"Could not render {path}: HTTP {response.status_code}")
    # Search, albums and timeline filters can expose photos outside the default views.
    used_images = CollectionEntry.objects.exclude(image=None).values("image_id")
    for image in get_image_model().objects.filter(pk__in=used_images).iterator(chunk_size=100):
        image.get_renditions("max-1100x850", "max-420x290")
    call_command("collectstatic", interactive=False, verbosity=0)


def copy_assets(source, folder, names):
    output = STATE / folder
    output.mkdir(parents=True, exist_ok=True)
    for name in names:
        copyfile(source / name, output / name)


if __name__ == "__main__":
    main()
