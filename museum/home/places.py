"""Public detail pages for the museum's places collection."""

from django.shortcuts import get_object_or_404, redirect, render
from django.urls import reverse
from wagtail.models import Site

from .directory_map import place_map_url
from .models import CollectionEntry

PLACE_KEYS = {
    "elite-factory": "places-4fa020b5-dda5-4c53-b0be-49fbd7e3a842",
    "ramat-gan-stadium": "places-9d40e867-1760-4ab5-b9ff-f9a48f1f1feb",
    "cinema-ordea": "places-9278b138-991c-4427-8f4c-87b722dc70d5",
    "bar-ilan-university": "places-a7e05249-0bf3-40fb-9598-efd03bfe05bc",
    "great-synagogue": "places-33a7b8e5-3e5d-449f-8263-e62d8818433e",
    "city-hall": "places-30c43ce9-282a-4d3a-bbd6-0869d3bd5bdb",
    "abraham-garden": "places-1019dc69-4d8e-4480-ae97-636b0f92a2b5",
    "abraham-garden-amphitheatre": "places-a83ed41a-3f25-46b2-8513-2db4f1b5d946",
}
PLACE_SLUGS = {key: slug for slug, key in PLACE_KEYS.items()}
PLACE_HERO_PHOTOS = {PLACE_KEYS["elite-factory"]: "place-elite-matson"}


def place_url(key):
    return reverse("museum-place", args=[PLACE_SLUGS.get(key, key)])


def comparison_pairs(home):
    comparison = next((block.value for block in home.sections if block.block_type == "compare"), None)
    return comparison["pairs"] if comparison else []


def directory_place_images(request, keys):
    if not keys:
        return {}
    home = Site.find_for_request(request).root_page.specific
    images = {
        pair["directory_record"]: pair["before"]
        for pair in comparison_pairs(home)
        if pair.get("directory_record") in keys and pair.get("before")
    }
    curated_keys = [PLACE_HERO_PHOTOS[key] for key in keys if key in PLACE_HERO_PHOTOS]
    for photo in CollectionEntry.objects.filter(key__in=curated_keys).select_related("image").exclude(image=None):
        images[photo.group] = photo.image
    return images


def place_detail(request, slug):
    key = PLACE_KEYS.get(slug, slug)
    places = CollectionEntry.objects.filter(kind="places").select_related("image")
    place = get_object_or_404(places, key=key)
    if slug in PLACE_SLUGS:
        return redirect(place_url(key), permanent=True)

    root = Site.find_for_request(request).root_page.specific
    pairs = comparison_pairs(root)
    pair = next((pair for pair in pairs if pair.get("directory_record") == key), None)
    gallery = CollectionEntry.objects.filter(kind="gallery", group=key).select_related("image").exclude(
        image=None,
    ).order_by("order", "pk")
    hero_key = PLACE_HERO_PHOTOS.get(key)
    hero_photo = gallery.filter(key=hero_key).first() if hero_key else None
    if hero_photo:
        gallery = gallery.exclude(pk=hero_photo.pk)
    hero_image, hero_caption = (pair["before"], pair["before_label"]) if pair else (place.image, place.caption)
    if hero_photo:
        hero_image, hero_caption = hero_photo.image, hero_photo.caption
    story_photo = gallery.first() if place.text else None
    related_keys = [item["directory_record"] for item in pairs if item.get("directory_record") not in ("", None, key)]
    related = places.filter(key__in=related_keys).order_by("order", "title")[:3]
    return render(request, "home/interior/place.html", {
        "page": place,
        "interior_page": True,
        "place": place,
        "place_pair": pair,
        "place_map_url": place_map_url(key),
        "place_image": hero_image,
        "place_hero_caption": hero_caption,
        "place_hero_source": hero_photo.source if hero_photo else "",
        "place_story_photo": story_photo,
        "place_gallery": gallery.exclude(pk=story_photo.pk) if story_photo else gallery,
        "related_places": related,
    })
