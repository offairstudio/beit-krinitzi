import re
from urllib.parse import urlparse

from django.conf import settings
from django.core.exceptions import ValidationError
from django.core.validators import URLValidator
from wagtail import blocks
from wagtail.images.blocks import ImageChooserBlock


class VideoURL(blocks.CharBlock):
    def __init__(self, **kwargs):
        super().__init__(
            required=False,
            help_text="קישור HTTPS משרת המדיה, או קובץ MP4 מספריית הסרטים המקומית",
            **kwargs,
        )

    def clean(self, value):
        url = super().clean(value)
        if not url or re.fullmatch(r"/static/museum/films/[A-Za-z0-9_-]+\.mp4", url):
            return url
        URLValidator(schemes=["https"])(url)
        parsed = urlparse(url)
        if f"https://{parsed.netloc}" not in settings.FILM_ORIGINS:
            raise ValidationError("יש לבחור קובץ משרת המדיה שהוגדר לאתר")
        return url


class Heading(blocks.StructBlock):
    title = blocks.CharBlock(label="כותרת")
    text = blocks.TextBlock(label="תיאור")


class FeatureURL(blocks.CharBlock):
    def clean(self, value):
        url = super().clean(value)
        if not re.fullmatch(r"/(?!/)[^\s\\]*", url):
            URLValidator(schemes=["https"])(url)
        return url


class FeatureStory(blocks.StructBlock):
    image = ImageChooserBlock(label="תמונה")
    title = blocks.CharBlock(label="כותרת", max_length=64)
    label = blocks.CharBlock(label="כיתוב קצר מעל הכותרת", max_length=24, required=False)
    url = FeatureURL(label="קישור", help_text="כתובת HTTPS או נתיב באתר שמתחיל בלוכסן")


class Hero(blocks.StructBlock):
    image = ImageChooserBlock(label="תמונת המשפחה")
    intro = VideoURL(label="סרטון פתיחה")
    intro_poster = ImageChooserBlock(required=False, label="פריים ראשון של הפתיח")
    loop = VideoURL(label="לולאת עלים")
    rise = VideoURL(label="סרטון קימה בשליטת גלילה")
    caption = blocks.CharBlock(label="שורת הפתיחה")
    credit = blocks.CharBlock(label="קרדיט")
    feature_image = ImageChooserBlock(label="תמונה בכרטיס הראשון")
    feature_title = blocks.CharBlock(label="כותרת הכרטיס הראשון")
    feature_url = FeatureURL(label="קישור לכרטיס הראשון")
    feature_stories = blocks.ListBlock(
        FeatureStory(), label="כרטיסי עדכון נוספים", default=[], max_num=4, required=False,
    )


class Portrait(Heading):
    image = ImageChooserBlock(label="פריים העמידה")
    url = blocks.URLBlock(label="לביוגרפיה")


class Fact(Heading):
    image = ImageChooserBlock(label="פריים")
    detail_image = ImageChooserBlock(required=False, label="צילום בחלונית")
    detail_credit = blocks.CharBlock(required=False, label="קרדיט לתמונה בחלונית")


class MapStory(Heading):
    desk = ImageChooserBlock(label="קריניצי ליד השולחן")
    video = VideoURL(label="מהשולחן ליישוב בגלילה")
    facts = blocks.ListBlock(Fact(), min_num=1, max_num=8, label="תחנות וגילויים")
    url = blocks.URLBlock(label="סיפורה של העיר")


class Pair(Heading):
    before = ImageChooserBlock(label="אז")
    after = ImageChooserBlock(
        label="עכשיו",
        required=False,
        help_text="כרטיס ארכיוני יכול להציג תצלום אחד.",
    )
    before_label = blocks.CharBlock(label="כיתוב אז")
    after_label = blocks.CharBlock(label="כיתוב עכשיו", required=False)
    photo_credit = blocks.RichTextBlock(
        features=["link"], label="קרדיט ומקור לתצלומים", required=False
    )
    directory_record = blocks.CharBlock(label="מזהה המקום במאגר העיר", required=False, max_length=90)


class Compare(blocks.StructBlock):
    title = blocks.CharBlock(label="כותרת")
    pairs = blocks.ListBlock(Pair(), min_num=1, label="זוגות השוואה")
    url = blocks.URLBlock(label="לאוסף המקומות")


class Room(Heading):
    image = ImageChooserBlock(label="תצלום חדר")
    anchor = blocks.ChoiceBlock(
        choices=[("entry", "מבואה"), ("dining", "חדר האוכל"), ("salon", "סלון"), ("sewing", "מכונת התפירה")]
    )


class House(Heading):
    image = ImageChooserBlock(label="מבט פתיחה")
    archive = ImageChooserBlock(label="חזית היסטורית")
    interior = ImageChooserBlock(label="צילום פנים")
    rooms = blocks.ListBlock(Room(), min_num=1, label="נקודות במודל")
    url = blocks.URLBlock(label="לאוסף")


class Card(Heading):
    image = ImageChooserBlock()
    cta = blocks.CharBlock(label="כיתוב כפתור")
    url = blocks.URLBlock()


class Activities(Heading):
    cards = blocks.ListBlock(Card(), min_num=1, label="כרטיסים")


class Person(blocks.StructBlock):
    name = blocks.CharBlock(label="שם")
    term = blocks.CharBlock(label="תקופת כהונה")
    x = blocks.FloatBlock(min_value=0, max_value=100, label="מיקום אופקי משמאל באחוזים")
    y = blocks.FloatBlock(min_value=0, max_value=100, label="מיקום אנכי מלמעלה באחוזים")


class Mayors(Heading):
    image = ImageChooserBlock(label="תמונה קבוצתית")
    foreground = ImageChooserBlock(required=False, label="שכבת דמויות שקופה מעל הכותרת")
    people = blocks.ListBlock(Person(), min_num=1, label="דמויות")


class Visit(blocks.StructBlock):
    title = blocks.CharBlock(label="כותרת")
    address = blocks.CharBlock(label="כתובת")
    text = blocks.TextBlock(label="מידע למבקר")
    url = blocks.URLBlock(label="מידע ותיאום")
    chapter_image = ImageChooserBlock(label="תמונת הפרק הבא")
    chapter = blocks.PageChooserBlock(page_type="home.ArticlePage", label="הפרק הבא")


SECTIONS = [
    ("hero", Hero(label="פתיחה")),
    ("portrait", Portrait(label="קריניצי")),
    ("map", MapStory(label="המפה והיישוב")),
    ("compare", Compare(label="אז ועכשיו")),
    ("house", House(label="הבית")),
    ("activities", Activities(label="פעילויות")),
    ("mayors", Mayors(label="ראשי העיר")),
    ("visit", Visit(label="ביקור והפרק הבא")),
]
