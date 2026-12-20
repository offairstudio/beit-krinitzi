"""Art direction for the museum chapters, keyed by their established routes."""

from dataclasses import dataclass


@dataclass(frozen=True)
class ChapterDesign:
    image: str
    credit: str
    style: str
    target: str
    action: str


# The front of each department is an illustrated table of contents.
OPENINGS = {
    "/the-house/": (
        ("house", "הבית מבפנים", "סיור בין החדרים והחפצים", "/the-house/inside/"),
        ("portrait", "אברהם קריניצי", "המשפחה, הבוסתן והעיר", "/the-house/abraham/"),
        ("archive", "האוספים והארכיון", "תצלומים, מסמכים ומחקר", "/the-house/archive/"),
    ),
    "/city/": (
        ("city", "ציר הזמן", "סיפורים ותצלומים מ־1914 ואילך", "/city/timeline/"),
        ("directory", "מאגר העיר", "אנשים, רחובות ושכונות", "/city/directory/"),
        ("exhibits", "גן אברהם", "מה רואים מראש הגבעה?", "/city/places/abraham-garden/"),
    ),
    "/events/": (
        ("events-source", "לוח הפעילויות", "חיפוש לפי מועד וקהל", "#calendar"),
        ("programs", "תוכניות הדרכה", "למשפחות, לגנים ולבתי ספר", "/events/programs/"),
        ("exhibits", "תערוכות", "מפות, כרזות וסיפורי אהבה", "/events/programs/#maps"),
    ),
    "/visit/": (
        ("visit", "תיאום ביקור", "הביקור בבית בתיאום מראש", "#booking"),
        ("visit-interior", "הגעה ונגישות", "ניווט והמעבר בין המפלסים", "#arrival"),
        ("tour", "ביקור בקבוצה", "הדרכה ואירוח בבית", "#groups"),
    ),
}

CHAPTERS = {
    "/the-house/inside/": ChapterDesign(
        "visit-interior", "חלל התצוגה · תיעוד הבית", "exhibit", "tour", "לסיור בדגם",
    ),
    "/the-house/abraham/": ChapterDesign(
        "portrait", "אברהם קריניצי · אוסף בית קריניצי", "exhibit", "road", "לסיפור המשפחה",
    ),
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
    ("/the-house/inside/", "plan"),
    ("/the-house/abraham/", "garden"),
    ("/city/", "timeline"),
    ("/events/", "calendar"),
    ("/visit/", "booking"),
    ("/visit/contact/", "booking"),
    ("/public-information/", "accessibility"),
    ("/public-information/", "terms"),
    ("/association/", "documents"),
}

SECTION_PHOTOS = {
    ("/the-house/", "family"): ("association", "משפחת קריניצי · אוסף בית קריניצי"),
    ("/the-house/", "collection"): ("archive", "מסמכים בתצוגה · הצלמניה"),
    ("/city/", "history"): ("exhibits", "מתוך ״רמת גן במפות״"),
    ("/the-house/archive/", "research"): ("public-information", "חלל התצוגה בבית"),
    ("/visit/", "groups"): ("workshop", "פעילות במוזיאון"),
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
        "chronicle": route == "/city/timeline/",
        "opening": OPENINGS.get(route),
        "house_lobby": route == "/the-house/",
        "tour_page": route == "/the-house/inside/",
        "family_page": route == "/the-house/abraham/",
        "chapter_directory": route == "/city/directory/",
        "chapter_target": target["anchor"],
        "chapter_action": design.action if design and (target["anchor"] == design.target or design.target == "tour") else target["title"],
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
