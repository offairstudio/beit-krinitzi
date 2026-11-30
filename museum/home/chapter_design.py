"""Art direction for the museum chapters, keyed by their established routes."""

from dataclasses import dataclass


@dataclass(frozen=True)
class ChapterDesign:
    image: str
    credit: str
    style: str
    target: str
    action: str


CHAPTERS = {
    "/the-house/": ChapterDesign(
        "house", "שולחן ערוך בתצוגה · תצלום מתיעוד הבית", "scene", "inside", "להיכנס לבית",
    ),
    "/city/": ChapterDesign(
        "city", "מגלריית אתרים ואירועים · אוסף בית קריניצי", "scene", "timeline", "לציר הזמן",
    ),
    "/events/": ChapterDesign(
        "events-source", "פעילות חקר · אוסף בית קריניצי", "scene", "calendar", "ללוח הפעילויות",
    ),
    "/visit/": ChapterDesign(
        "visit", "הכניסה למוזיאון · תצלום מתיעוד הבית", "scene", "booking", "לתיאום ביקור",
    ),
    "/the-house/archive/": ChapterDesign(
        "archive", "מסמכים בתצוגה · גלריית ״הצלמניה״", "exhibit", "albums", "לאלבומי הגלריה",
    ),
    "/city/directory/": ChapterDesign(
        "directory", "מגלריית אתרים ואירועים · אוסף בית קריניצי", "index", "search", "לחיפוש במאגר",
    ),
    "/association/": ChapterDesign(
        "association", "משפחת קריניצי · אוסף בית קריניצי", "exhibit", "vision", "לחזון העמותה",
    ),
    "/public-information/": ChapterDesign(
        "public-information", "חלל התצוגה · תצלום מתיעוד הבית", "index", "accessibility", "למידע על נגישות",
    ),
    "/events/programs/": ChapterDesign(
        "programs", "״הרפתקה אל העבר״ · גלריית ״אצלנו בבית״", "exhibit", "families", "לתוכניות ולתערוכות",
    ),
    "/visit/contact/": ChapterDesign(
        "contact", "דלת בית קריניצי · אוסף בית קריניצי", "index", "booking", "לפרטי הקשר",
    ),
    "/events/haganah-centenary/": ChapterDesign(
        "auditorium", "אולם בית קריניצי · תצלום מן האוסף", "screening", "recording", "לתיעוד הכנס",
    ),
}

PAPER_SECTIONS = {
    ("/the-house/", "inside"),
    ("/city/", "timeline"),
    ("/events/", "calendar"),
    ("/visit/", "booking"),
    ("/visit/contact/", "booking"),
    ("/city/directory/", "search"),
    ("/public-information/", "accessibility"),
    ("/public-information/", "terms"),
    ("/association/", "documents"),
}

SECTION_PHOTOS = {
    ("/the-house/", "abraham"): ("portrait", "אברהם קריניצי · אוסף בית קריניצי"),
    ("/events/", "exhibitions"): ("exhibits", "מתוך ״רמת גן במפות״ · אוסף בית קריניצי"),
    ("/events/", "tours"): ("tour", ""),
    ("/events/", "past"): ("auditorium", "אולם בית קריניצי · תצלום מן האוסף"),
    ("/visit/", "arrival"): ("visit-interior", "חלל בבית קריניצי · תצלום מתיעוד הבית"),
    ("/events/programs/", "families"): ("workshop", ""),
    ("/events/programs/", "adults"): ("tour", ""),
    ("/events/programs/", "kindergarten"): ("programs", "מתוך גלריית ״אצלנו בבית״"),
}


def chapter_context(page, parts):
    path = page.get_url_parts()
    route = path[2] if path else ""
    design = CHAPTERS.get(route)
    target = next((part for part in parts if design and part["anchor"] == design.target), parts[0])
    return {
        "chapter_design": design,
        "chapter_target": target["anchor"],
        "chapter_action": design.action if design and target["anchor"] == design.target else target["title"],
        "chapter_programs": route == "/events/programs/",
        "chapter_sections": [
            {
                "part": part,
                "paper": (route, part["anchor"]) in PAPER_SECTIONS,
                "photo": SECTION_PHOTOS.get((route, part["anchor"])),
            }
            for part in parts
        ],
    }
