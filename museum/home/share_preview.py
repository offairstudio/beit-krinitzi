"""Render the published homepage with the continuous film sequence."""

from bs4 import BeautifulSoup
from django.http import HttpResponse

from .models import HomePage


def homepage(request):
    return render_homepage(request, prefix="/static")


def render_homepage(
    request, *, prefix="", has_rise=True, has_leaves=True, has_street=True, has_settling=True,
    asset_revision="",
):
    page = HomePage.objects.live().public().get()
    rendered = page.serve(request).render()
    doc = BeautifulSoup(rendered.content, "html.parser")
    if asset_revision:
        for tag, attr, filename in (("link", "href", "site.css"), ("script", "src", "site.js")):
            resource = doc.find(tag, attrs={attr: f"/static/museum/{filename}"})
            if resource:
                resource[attr] += f"?v={asset_revision}"
    animate = request.GET.get("still") != "1"
    show_film = animate and has_rise
    for selector, name, dimensions in [
        (".hero-image > .cover", "opening", (2048, 1250)),
        (".portrait > .cover", "standing", (1672, 941)),
    ]:
        img = doc.select_one(selector)
        img.attrs.pop("srcset", None)
        img.attrs.pop("sizes", None)
        if show_film and name == "opening":
            name, dimensions = "rise-first", (2560, 1080)
        img["src"] = f"{prefix}/frames/{name}.webp"
        img["width"], img["height"] = map(str, dimensions)
        if selector == ".hero-image > .cover":
            img["fetchpriority"] = "high"
            doc.head.find("meta", attrs={"name": "viewport"}).insert_after(doc.new_tag(
                "link", rel="preload", href=img["src"],
                attrs={"as": "image", "fetchpriority": "high"},
            ))

    hero = doc.select_one(".hero")
    hero.attrs.pop("data-rise", None)
    for film in hero.select("video"):
        film.decompose()
    if show_film:
        hero["data-rise"] = f"{prefix}/frames/rise.mp4"
        hero["data-portrait-track"] = "demo"
        image = hero.select_one(".hero-image")
        image.append(doc.new_tag("video", muted="", playsinline="", preload="none"))
        if has_leaves:
            hero["data-leaves"] = f"{prefix}/frames/leaves.mp4"
            if has_settling:
                hero["data-settling"] = f"{prefix}/frames/settling.mp4"
            camera = doc.new_tag("div", attrs={"class": "entrance-camera"})
            for layer in list(image.find_all(recursive=False)):
                camera.append(layer.extract())
            camera.append(doc.new_tag(
                "video", attrs={"class": "entrance-leaves", "aria-hidden": "true"},
                muted="", playsinline="", loop="", preload="none",
            ))
            camera.append(doc.new_tag(
                "video", attrs={"class": "entrance-settling", "aria-hidden": "true"},
                muted="", playsinline="", preload="none",
            ))
            image.append(camera)
    doc.head.append(doc.new_tag("link", rel="stylesheet", href=f"{prefix}/shot/preview.css"))

    map_story = doc.select_one(".map-story:not([data-film])")
    if map_story and animate:
        map_story["data-map-preview"] = f"{prefix}/map-street/street-journey.mp4" if has_street else ""
        for img in map_story.select(".desk > img.cover, .map-mat > img.cover"):
            # Send the sticky stage's sizes before the parser can select a smaller rendition.
            img["sizes"] = (
                "(prefers-reduced-motion: no-preference) and (max-aspect-ratio: 16/9) 185vh, "
                "(prefers-reduced-motion: no-preference) 112vw, 100vw"
            )
        doc.head.append(doc.new_tag("link", rel="stylesheet", href="/static/museum/map-journey.css"))
    response = HttpResponse(str(doc))
    response["Cache-Control"] = "no-store"
    response["X-Robots-Tag"] = "noindex"
    return response
