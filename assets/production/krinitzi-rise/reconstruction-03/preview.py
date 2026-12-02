"""Show the current film plates inside the local museum homepage."""
from hashlib import blake2s
import os
from pathlib import Path
import re
import sys
from socketserver import ThreadingMixIn
from wsgiref.simple_server import WSGIServer, make_server

SHOT = Path(__file__).resolve().parent
CURRENT_PLATES = SHOT.parent / "reconstruction-04" / "site-demo"
MAP_REVIEW = SHOT.parents[1] / "map-journey" / "frames-v1"
MAP_TAKE = MAP_REVIEW.parent / "take-01" / "site-demo"
MAP_STREET = MAP_REVIEW.parent / "street-take-01" / "site-demo"
MUSEUM = SHOT.parents[3] / "museum"
STATIC = MUSEUM / "home/static/museum"
VERSIONED_ASSET = re.compile(r"^/_preview/[0-9a-f]{16}(?=/static/museum/)")
sys.path.insert(0, str(MUSEUM))
os.environ["MUSEUM_ENV"] = "local"
os.environ["DJANGO_SETTINGS_MODULE"] = "config.settings"

import django

django.setup()

from django.conf import settings
from django.contrib.staticfiles.handlers import StaticFilesHandler
from django.core.wsgi import get_wsgi_application
from django.http import FileResponse
from django.urls import path
from whitenoise import WhiteNoise
from config.urls import urlpatterns as site_urls
from home.share_preview import render_homepage


def preview(request):
    return render_homepage(
        request,
        has_rise=(CURRENT_PLATES / "rise.mp4").is_file(),
        has_leaves=(CURRENT_PLATES / "leaves.mp4").is_file(),
        has_settling=(CURRENT_PLATES / "settling.mp4").is_file(),
        has_street=(MAP_STREET / "street-journey.mp4").is_file(),
    )


def map_frames(request):
    return FileResponse((MAP_REVIEW / "index.html").open("rb"), content_type="text/html; charset=utf-8")


urlpatterns = [path("", preview), path("map-frames/", map_frames), *site_urls]
settings.ROOT_URLCONF = __name__


def preview_assets(application):
    def serve(environ, start_response):
        path = environ["PATH_INFO"]
        match = VERSIONED_ASSET.match(path)
        if match:
            environ = {**environ, "PATH_INFO": path[match.end():]}
        elif path.endswith("/"):
            # A versioned directory also changes the URL of every relative CSS and JS import.
            assets = sorted(file for suffix in ("*.css", "*.js") for file in STATIC.rglob(suffix))
            stamps = "\n".join(f"{file.relative_to(STATIC)}:{file.stat().st_mtime_ns}" for file in assets)
            revision = blake2s(stamps.encode(), digest_size=8).hexdigest()
            environ = {**environ, "museum.preview_asset_prefix": f"/_preview/{revision}"}
        return application(environ, start_response)

    return serve


class LocalServer(ThreadingMixIn, WSGIServer):
    daemon_threads = True
    request_queue_size = 128


if __name__ == "__main__":
    app = WhiteNoise(StaticFilesHandler(get_wsgi_application()), max_age=0, autorefresh=True)
    app.add_files(SHOT / "site-demo", prefix="shot/")
    app.add_files(CURRENT_PLATES, prefix="frames/")
    app.add_files(MUSEUM / "home/static/museum/films", prefix="static/museum/films/")
    if MAP_TAKE.is_dir():
        app.add_files(MAP_TAKE, prefix="map-take/")
    if MAP_STREET.is_dir():
        app.add_files(MAP_STREET, prefix="map-street/")
    for folder in ("frames", "review"):
        app.add_files(MAP_REVIEW / folder, prefix=f"map-frames/{folder}/")
    with make_server("127.0.0.1", 8775, preview_assets(app), server_class=LocalServer) as server:
        server.serve_forever()
