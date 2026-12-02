from django import template
from django.templatetags.static import static
from wagtail.models import Site

from home.chapter_design import CHAPTERS

register = template.Library()

LEGACY = {
    "8C706DDA-50C3-4A7D-9DC6-D8D1FE6CFB4A": "/events/#calendar",
    "37DCB569-4145-451A-BA26-CE2AB7194710": "/the-house/#abraham",
    "F8DD09FE-2AA5-4CA6-B296-1CD556B2E130": "/city/",
    "C6C5E6B8-0F64-4279-B2D9-05A122AF62E5": "/city/directory/?kind=places#search",
    "69C30C9C-ABF8-4363-96B0-975630602FA8": "/the-house/#inside",
    "FCEE2315-665A-41BA-B7B8-0BE8CE6D55F6": "/events/#tours",
    "D25C6981-F851-40F6-B638-964155B8EBE6": "/events/programs/#schools",
    "DF51964A-84A7-4A4F-B464-9F2E89149BD6": "/the-house/archive/",
}
DESTINATIONS = {
    **{f"https://www.beit-krinitzi.org.il/?catid=%7B{key}%7D": url for key, url in LEGACY.items()},
    "https://www.beit-krinitzi.org.il/ways_to_arrive/": "/visit/",
}


@register.filter
def museum_link(value):
    return DESTINATIONS.get(value, value)


@register.simple_tag
def museum_place_url(key):
    from home.places import place_url

    return place_url(key)


@register.simple_tag
def museum_house_items(house):
    from home.house_items import house_items

    return house_items(house)


def museum_asset_url(request, name):
    prefix = request.META.get("museum.preview_asset_prefix", "") if request else ""
    return prefix + static(name)


@register.simple_tag(takes_context=True)
def museum_asset(context, name):
    return museum_asset_url(context.get("request"), name)


@register.inclusion_tag("home/interior/page_end.html", takes_context=True)
def museum_interior_end(context):
    request = context.get("request")
    if not request:
        return {}
    root = Site.find_for_request(request).root_page.specific
    visit = next((section.value for section in root.sections if section.block_type == "visit"), None)
    category = request.path.strip("/").split("/", 1)[0]
    following = {
        "the-house": "city", "city": "events", "events": "visit", "visit": "the-house",
    }.get(category, "the-house")
    return {
        "request": request,
        "v": visit,
        "destination": root.get_children().live().public().filter(slug=following).first(),
        "destination_art": CHAPTERS[f"/{following}/"].image,
    }
