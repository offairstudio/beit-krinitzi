from django import template
from django.templatetags.static import static
from wagtail.models import Site

from home.chapter_design import CHAPTERS, SECTION_PHOTOS

register = template.Library()

LEGACY = {
    "8C706DDA-50C3-4A7D-9DC6-D8D1FE6CFB4A": "/events/#calendar",
    "37DCB569-4145-451A-BA26-CE2AB7194710": "/the-house/abraham/",
    "F8DD09FE-2AA5-4CA6-B296-1CD556B2E130": "/city/",
    "C6C5E6B8-0F64-4279-B2D9-05A122AF62E5": "/city/directory/?kind=places#search",
    "69C30C9C-ABF8-4363-96B0-975630602FA8": "/the-house/inside/",
    "FCEE2315-665A-41BA-B7B8-0BE8CE6D55F6": "/events/#tours",
    "D25C6981-F851-40F6-B638-964155B8EBE6": "/events/programs/#schools",
    "DF51964A-84A7-4A4F-B464-9F2E89149BD6": "/the-house/archive/",
}
DESTINATIONS = {
    **{f"https://www.beit-krinitzi.org.il/?catid=%7B{key}%7D": url for key, url in LEGACY.items()},
    "https://www.beit-krinitzi.org.il/ways_to_arrive/": "/visit/",
}


EVENT_NAV_CARDS = (
    ("events/", "calendar", "פעילויות בבית קריניצי", "events-source"),
    ("events/", "tours", "סיורים ברחבי העיר", "tour-square"),
    ("events/programs/", "schools", "חוויות לקבוצות ולכיתות", "programs"),
)


@register.filter
def term_parts(value):
    role, _, years = value.partition(" · ")
    return role, years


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


@register.simple_tag(takes_context=True)
def museum_navigation(context):
    from home.models import ArticlePage

    categories = (
        ("the-house", "הבית והמוזיאון", ("inside", "abraham"), "association/"),
        ("city", "סיפורה של רמת גן", ("timeline",), None),
        ("events", "אירועים ופעילויות", (), None),
    )
    request = context.get("request")
    site = Site.find_for_request(request) if request else None
    pages = {}
    if site:
        root = site.root_page
        entries = (
            ArticlePage.objects.descendant_of(root).live().public()
            .filter(depth__lte=root.depth + 2)
            .only("depth", "url_path", "title", "content_sections")
        )
        pages = {entry.url_path.removeprefix(root.url_path): entry for entry in entries}

    navigation = []
    for slug, title, featured, related in categories:
        route = f"/{slug}/"
        page = pages.get(f"{slug}/")
        cards = []
        links = []
        if page:
            if slug == "events":
                for path, anchor, label, image in EVENT_NAV_CARDS:
                    target = pages.get(path)
                    if target and any(block.value["anchor"] == anchor for block in target.content_sections):
                        cards.append({
                            "title": label,
                            "href": f"/{path}#{anchor}",
                            "image": f"museum/art/chapters/{image}.webp",
                        })
            featured_links = {card["href"] for card in cards}
            for block in page.content_sections:
                part = block.value
                anchor = part["anchor"]
                destination = {"title": part["title"], "href": f"{route}#{anchor}"}
                if slug == "the-house" and anchor in (*featured, "collection"):
                    child_slug = "archive" if anchor == "collection" else anchor
                    if f"the-house/{child_slug}/" in pages:
                        continue
                if slug == "city" and anchor == "timeline" and "city/timeline/" in pages:
                    destination["href"] = "/city/timeline/"
                if anchor in featured:
                    image = SECTION_PHOTOS.get((route, anchor), (CHAPTERS[route].image,))[0]
                    cards.append({**destination, "image": f"museum/art/chapters/{image}.webp"})
                elif part["shortcut"] and destination["href"] not in featured_links:
                    links.append(destination)
            if slug == "city" and "city/directory/" in pages:
                cards.append({
                    "title": "מקומות בעיר",
                    "href": "/city/directory/?kind=places#search",
                    "image": "museum/art/stadium.webp",
                })
            for path, child in pages.items():
                if path.startswith(f"{slug}/") and child.depth == page.depth + 1:
                    if path == "city/timeline/":
                        continue
                    href = f"/{path}"
                    destination = {"title": child.title, "href": href}
                    if slug != "events" and href in CHAPTERS:
                        image = CHAPTERS[href].image
                        cards.append({**destination, "image": f"museum/art/chapters/{image}.webp"})
                    else:
                        links.append(destination)
        if related in pages:
            links.append({"title": pages[related].title, "href": f"/{related}"})
        navigation.append({"slug": slug, "title": title, "href": route, "cards": cards, "links": links})
    return navigation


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
