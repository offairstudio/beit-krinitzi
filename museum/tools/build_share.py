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
    from tools.pack_house import pack_house

    os.environ.setdefault("DJANGO_SECRET_KEY", get_random_secret_key())

    # Stage assets before settings discover static-file directories.
    if STATE.exists():
        rmtree(STATE)
    (STATE / "static").mkdir(parents=True)
    films = PRODUCTION / "krinitzi-rise/reconstruction-04/site-demo"
    copy_assets(films, "frames", (
        "leaves-mask.png", "leaves.mp4", "opening.webp", "rise-first.webp",
        "rise.mp4", "standing.webp", "settling.mp4",
    ))
    copy_assets(PRODUCTION / "krinitzi-rise/reconstruction-03/site-demo", "shot", ("preview.css",))
    copy_assets(PRODUCTION / "map-journey/street-take-01/site-demo", "map-street", ("street-journey.mp4",))
    (STATE / "media/images").mkdir(parents=True, exist_ok=True)
    stage_webfonts()

    import django

    django.setup()
    from django.conf import settings
    from django.core.management import call_command
    from django.test import Client
    from wagtail.images import get_image_model

    from home.house_items import house_items
    from home.models import CollectionEntry, HomePage
    from home.places import PLACE_KEYS, comparison_pairs, place_url

    call_command("migrate", interactive=False, verbosity=0)
    call_command("seed_museum")
    client = Client(HTTP_HOST=settings.ALLOWED_HOSTS[0])
    chapters = json.loads((MUSEUM / "seed/interior.json").read_text())
    home = HomePage.objects.live().get()
    house = next(block.value for block in home.sections if block.block_type == "house")
    details = (
        *(place_url(key) for key in PLACE_KEYS.values()),
        *("/the-house/objects/" + anchor + "/" for anchor, item in house_items(house).items() if item["image"]),
    )
    for path in ("/", "/?still=1", *(page["path"] for page in chapters), *details):
        response = client.get(path)
        if response.status_code != 200:
            raise RuntimeError(f"Could not render {path}: HTTP {response.status_code}")
    # Search, albums and timeline filters can expose photos outside the default views.
    used_images = CollectionEntry.objects.exclude(image=None).values("image_id")
    for image in get_image_model().objects.filter(pk__in=used_images).iterator(chunk_size=100):
        image.get_renditions("max-1100x850", "max-420x290", "max-720x520|format-webp")
    place_images = CollectionEntry.objects.filter(kind="places").exclude(image=None).values("image_id")
    for image in get_image_model().objects.filter(pk__in=place_images).iterator(chunk_size=100):
        image.get_renditions("max-760x500|format-webp", "max-1360x850|format-webp")
    for pair in comparison_pairs(home):
        if pair.get("directory_record") and pair.get("before"):
            pair["before"].get_rendition("max-720x520|format-webp")
    # Vercel runs collectstatic again after the build command. Both passes
    # need to discover the packed geometry from the same static source.
    pack_house(MUSEUM / "home/static/museum/art/house-model")
    call_command("collectstatic", interactive=False, verbosity=0)


def stage_webfonts():
    output = STATE / "webfonts"
    faces = []
    for variable, style, weight in (
        ("MUSEUM_BARLEV_REGULAR_WOFF2", "regular", 400),
        ("MUSEUM_BARLEV_WOFF2", "bold", 700),
    ):
        encoded = os.getenv(variable)
        if not encoded:
            continue
        font = b64decode(encoded, validate=True)
        if len(font) < 48 or font[:4] != b"wOF2" or int.from_bytes(font[8:12], "big") != len(font):
            raise ValueError(f"{variable} must contain a complete WOFF2 file.")
        filename = f"barlev-aaa-{style}.woff2"
        output.mkdir(exist_ok=True)
        (output / filename).write_bytes(font)
        faces.append(
            f'@font-face {{\n  font-family: "Museum BarLev";\n'
            f'  src: url("{filename}") format("woff2");\n'
            f"  font-weight: {weight};\n  font-display: swap;\n}}"
        )
    if faces:
        if not os.getenv("MUSEUM_BARLEV_REGULAR_WOFF2"):
            faces.append(":root:not(.has-demo-fonts) { --portrait-display-scale: .78; }")
        (output / "barlev-share.css").write_text("\n\n".join(faces) + "\n", encoding="utf-8")


def copy_assets(source, folder, names):
    output = STATE / folder
    output.mkdir(parents=True, exist_ok=True)
    for name in names:
        copyfile(source / name, output / name)


if __name__ == "__main__":
    main()
