"""Interior-page section types and public views of the museum collections."""

import re
import unicodedata

from django.core.paginator import Paginator
from django.db.models import Q
from django.utils import timezone
from wagtail import blocks
from wagtail.images.blocks import ImageChooserBlock

from .directory_map import LOCATIONS, pin_for

EDITORIAL_FEATURES = ["h3", "h4", "bold", "italic", "link", "ol", "ul"]
DIRECTORY_TYPES = {
    "people": "אנשים",
    "places": "מקומות",
    "streets": "רחובות ושכונות",
    "families": "רמת גן שלי",
}
TIMELINE_SUBJECTS = {
    "subject1": "בראי המדינה",
    "subject2": "עירוניות ושגשוג",
    "subject3": "מקומות בעיר",
    "subject4": "הווי העיר",
    "subject5": "דמויות בעיר",
}
GALLERY_ALBUMS = {
    "subject1": "בית קריניצי",
    "subject2": "אצלנו בבית",
    "subject3": "הצלמניה",
}
EVENT_TYPES = {"meetings": "מפגשים", "workshops": "סדנאות", "shows": "סרטים ומופעים"}
EVENT_AUDIENCES = {
    "all": "קהל רחב",
    "families": "משפחות",
    "adults": "מבוגרים",
    "schools": "בתי ספר וגנים",
}
SECTION_WIDGETS = {
    "floor_plan": "תכנית הבית",
    "timeline": "ציר הזמן",
    "directory": "מאגר העיר",
    "gallery": "גלריית האלבומים",
    "events": "לוח אירועים",
}


class Section(blocks.StructBlock):
    title = blocks.CharBlock(label="כותרת")
    anchor = blocks.RegexBlock(r"^[a-z][a-z0-9-]*$", label="עוגן לקישורים")
    subtitle = blocks.CharBlock(required=False, label="כותרת משנה")
    text = blocks.RichTextBlock(features=EDITORIAL_FEATURES, required=False, label="תוכן")
    picture = ImageChooserBlock(required=False, label="תמונה")
    caption = blocks.CharBlock(required=False, label="כיתוב וקרדיט לתמונה")
    layout = blocks.ChoiceBlock(
        choices=[("split", "שתי עמודות"), ("wide", "עמודה אחת")],
        default="split",
        label="פריסה",
    )
    tinted = blocks.BooleanBlock(required=False, label="רקע ירקרק")
    shortcut = blocks.BooleanBlock(required=False, label="קישור ברשימת הניווט בעמוד")
    widget = blocks.ChoiceBlock(choices=SECTION_WIDGETS.items(), required=False, label="רכיב")

    class Meta:
        label = "חלק בעמוד"
        icon = "doc-full"


class InteriorSections(blocks.StreamBlock):
    section = Section()

    def clean(self, value):
        cleaned = super().clean(value)
        anchors = [block.value["anchor"] for block in cleaned]
        if len(anchors) != len(set(anchors)):
            from wagtail.blocks import StreamBlockValidationError

            raise StreamBlockValidationError(non_block_errors=["יש לתת עוגן ייחודי לכל חלק."])
        return cleaned


def searchable(text):
    normalized = "".join(
        letter for letter in unicodedata.normalize("NFKD", text)
        if not unicodedata.combining(letter)
    )
    return " ".join(re.findall(r"[^\W_]+", normalized.lower()))


def directory_context(request, entries):
    from .places import directory_place_images

    query = request.GET.get("q", "")[:100].strip()
    kind = request.GET.get("kind", "")
    kind = kind if kind in DIRECTORY_TYPES else ""
    view = "map" if request.GET.get("view") == "map" and kind in ("places", "") else "cards"
    records = entries.filter(kind__in=DIRECTORY_TYPES).select_related("image").order_by("order", "title", "pk")
    if kind:
        records = records.filter(kind=kind)
    for term in searchable(query).split():
        records = records.filter(search_text__contains=term)
    results = Paginator(records, 12).get_page(request.GET.get("p"))
    selected = request.GET.get("record")
    record = records.filter(key=selected).first() if selected else None

    cards = []
    pins = []
    current_pin = None
    if view == "map":
        pins = [pin_for(entry) for entry in records.filter(kind="places", key__in=LOCATIONS)]
        current_pin = next((pin for pin in pins if pin["entry"].key == request.GET.get("pin")), None)
        if current_pin:
            entry = current_pin["entry"]
            current_pin["image"] = directory_place_images(request, {entry.key}).get(entry.key, entry.image)
    else:
        entries_on_page = list(results)
        place_images = directory_place_images(request, {entry.key for entry in entries_on_page if entry.kind == "places"})
        cards = [
            {
                "entry": entry,
                "image": place_images.get(entry.key, entry.image),
                "has_pin": entry.key in LOCATIONS,
            }
            for entry in entries_on_page
        ]

    return {
        "directory_types": DIRECTORY_TYPES,
        "directory_kind": kind,
        "directory_query": query,
        "directory_results": results,
        "directory_record": record,
        "directory_view": view,
        "directory_cards": cards,
        "directory_pins": pins,
        "directory_current_pin": current_pin,
    }


def timeline_context(request, entries):
    entries = entries.filter(kind="timeline", year__isnull=False)
    decades = sorted({
        year // 10 * 10 for year in entries.values_list("year", flat=True).distinct()
    })
    period = request.GET.get("decade", "")
    subject = request.GET.get("subject", "")
    if len(period) == 4 and period.isdecimal() and int(period) in decades:
        decade = int(period)
        entries = entries.filter(year__gte=decade, year__lte=decade + 9)
    else:
        decade = None
    if subject in TIMELINE_SUBJECTS:
        entries = entries.filter(group=subject)
    years = sorted(set(entries.values_list("year", flat=True)))
    requested_year = request.GET.get("year", "")
    year = int(requested_year) if len(requested_year) == 4 and requested_year.isdecimal() and int(requested_year) in years else None
    year = year or (years[0] if years else None)
    return {
        "timeline_decades": decades,
        "timeline_decade": decade,
        "timeline_subjects": TIMELINE_SUBJECTS,
        "timeline_subject": subject,
        "timeline_years": years,
        "timeline_year": year,
        "timeline_entries": entries.filter(year=year).select_related("image").order_by("order", "pk"),
    }


def gallery_context(request, entries):
    album = request.GET.get("album", "subject1")
    if album not in GALLERY_ALBUMS:
        album = "subject1"
    return {
        "gallery_albums": GALLERY_ALBUMS,
        "gallery_album": album,
        "gallery_entries": entries.filter(kind="gallery", group=album).select_related("image").order_by("order", "pk"),
    }


def events_context(request, events):
    kind = request.GET.get("type", "")
    audience = request.GET.get("audience", "")
    period = request.GET.get("period", "")
    today = timezone.localdate()
    events = events.filter(is_public=True, date__gte=today)
    if kind in EVENT_TYPES:
        events = events.filter(kind=kind)
    if audience in EVENT_AUDIENCES:
        events = events.filter(Q(audience=audience) | Q(audience="all"))
    if period == "month":
        events = events.filter(date__year=today.year, date__month=today.month)
    return {
        "event_types": EVENT_TYPES,
        "event_audiences": EVENT_AUDIENCES,
        "event_type": kind,
        "event_audience": audience,
        "event_period": period,
        "upcoming_events": events.order_by("date", "title"),
    }
