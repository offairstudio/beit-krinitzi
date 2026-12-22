from django.db import models
from wagtail.admin.panels import FieldPanel
from wagtail.fields import RichTextField, StreamField
from wagtail.models import Page
from wagtail.snippets.models import register_snippet
from .blocks import SECTIONS
from .chapter_design import chapter_context
from . import interior


class ArticlePage(Page):
    introduction = models.TextField(verbose_name="פתיח", blank=True)
    image = models.ForeignKey(
        "wagtailimages.Image", blank=True, null=True, on_delete=models.SET_NULL, related_name="+"
    )
    body = RichTextField(
        features=["h2", "h3", "bold", "italic", "link", "ol", "ul"], verbose_name="תוכן מקדים", blank=True
    )
    presentation = models.CharField(
        max_length=12,
        choices=[("dark", "מדור עם כותרת ירוקה"), ("paper", "עמוד משנה בהיר")],
        default="paper",
        verbose_name="סגנון עמוד פנימי",
    )
    content_sections = StreamField(interior.InteriorSections(), blank=True, verbose_name="חלקי העמוד")
    content_panels = Page.content_panels + [
        FieldPanel(n) for n in ("introduction", "image", "body", "presentation", "content_sections")
    ]
    parent_page_types = ["home.HomePage", "home.ArticlePage"]
    subpage_types = ["home.ArticlePage"]

    def get_context(self, request, *args, **kwargs):
        context = super().get_context(request, *args, **kwargs)
        parts = [block.value for block in self.content_sections]
        if not parts:
            return context
        context.update(
            interior_page=True,
            interior_parent=self.get_parent().specific,
            interior_parts=parts,
            interior_shortcuts=[part for part in parts if part["shortcut"]],
        )
        context.update(chapter_context(self, parts))
        if context["chronicle"]:
            from .chronicle import illustrated_stories, recent_stories

            context["interior_parts"] = list(illustrated_stories(parts, CollectionEntry.objects))
            years = {part["subtitle"] for part in parts}
            context["recent"] = [s for s in recent_stories() if s["subtitle"] not in years]
            context["mayor"] = CollectionEntry.objects.filter(
                key="people-36699166-8d35-4134-99da-67d6cfbd9108"
            ).select_related("image").first()
            context["archive_years"] = sorted(set(CollectionEntry.objects.filter(
                kind="timeline", year__isnull=False
            ).values_list("year", flat=True)))
        if context["tour_page"]:
            from .house_items import house_items

            root = self.get_parent().get_parent().specific
            house = next((b.value for b in root.sections if b.block_type == "house"), None)
            if house:
                context.update(tour=house, stops=house_items(house))
        entries = CollectionEntry.objects.all()
        widgets = {
            "timeline": lambda: interior.timeline_context(request, entries),
            "directory": lambda: interior.directory_context(request, entries),
            "gallery": lambda: interior.gallery_context(request, entries),
            "events": lambda: interior.events_context(request, MuseumEvent.objects.all()),
        }
        for widget in {part["widget"] for part in parts} & widgets.keys():
            context.update(widgets[widget]())
        return context


class HomePage(Page):
    max_count = 1
    subpage_types = ["home.ArticlePage"]
    sections = StreamField(
        SECTIONS,
        block_counts={name: {"min_num": 1, "max_num": 1} for name, _ in SECTIONS},
        verbose_name="רצועות דף הבית",
    )
    content_panels = Page.content_panels + [FieldPanel("sections")]

    def get_context(self, request, *args, **kwargs):
        context = super().get_context(request, *args, **kwargs)
        context["comparison_position"] = 1
        place = request.GET.get("place")
        if place:
            comparison = next((section.value for section in self.sections if section.block_type == "compare"), None)
            if comparison:
                position = next(
                    (index for index, pair in enumerate(comparison["pairs"], start=1) if pair["title"] == place),
                    None,
                )
                if position is not None:
                    context["comparison_position"] = position
                    context["comparison_place_selected"] = True
        return context


@register_snippet
class CollectionEntry(models.Model):
    key = models.SlugField(max_length=90, unique=True, verbose_name="מזהה הרשומה")
    kind = models.CharField(
        max_length=15,
        choices=[*interior.DIRECTORY_TYPES.items(), ("timeline", "ציר הזמן"), ("gallery", "גלריה")],
        verbose_name="סוג",
    )
    group = models.CharField(
        max_length=120, blank=True, verbose_name="נושא או אלבום",
        help_text="בציר הזמן ובגלריה משתמשים במזהי הקבוצות מהמהדורה.",
    )
    year = models.PositiveSmallIntegerField(null=True, blank=True, verbose_name="שנה")
    title = models.CharField(max_length=280, verbose_name="שם")
    subtitle = models.CharField(max_length=280, blank=True, verbose_name="כותרת משנה או תאריך")
    text = models.TextField(blank=True, verbose_name="תיאור")
    story_quote = models.CharField(max_length=400, blank=True, verbose_name="ציטוט לסיפור המקום")
    story_quote_source = models.CharField(max_length=280, blank=True, verbose_name="מקור הציטוט")
    image = models.ForeignKey(
        "wagtailimages.Image", blank=True, null=True, on_delete=models.SET_NULL, related_name="+",
        verbose_name="תצלום",
    )
    caption = models.CharField(max_length=280, blank=True, verbose_name="כיתוב לתצלום")
    source = models.URLField(max_length=650, blank=True, verbose_name="מקור או מסמך")
    order = models.PositiveIntegerField(default=1000, verbose_name="סדר תצוגה")
    search_text = models.TextField(editable=False)

    class Meta:
        verbose_name = "רשומה מהאוסף"
        verbose_name_plural = "רשומות האוסף"
        indexes = [models.Index(fields=["kind", "year", "group"])]

    def __str__(self):
        return self.title

    def index_text(self):
        self.search_text = interior.searchable(" ".join((self.title, self.subtitle, self.group, self.text)))

    def save(self, *args, **kwargs):
        self.index_text()
        if kwargs.get("update_fields") is not None:
            kwargs["update_fields"] = {*kwargs["update_fields"], "search_text"}
        return super().save(*args, **kwargs)


@register_snippet
class MuseumEvent(models.Model):
    title = models.CharField(max_length=200, verbose_name="שם האירוע")
    date = models.DateField(verbose_name="תאריך")
    time = models.TimeField(blank=True, null=True, verbose_name="שעת התחלה")
    kind = models.CharField(max_length=15, choices=interior.EVENT_TYPES.items(), verbose_name="סוג")
    audience = models.CharField(max_length=15, choices=interior.EVENT_AUDIENCES.items(), verbose_name="קהל")
    description = models.TextField(blank=True, verbose_name="פרטים")
    registration = models.URLField(blank=True, verbose_name="קישור להרשמה")
    is_public = models.BooleanField(default=False, verbose_name="להציג בלוח")

    class Meta:
        verbose_name = "אירוע בלוח"
        verbose_name_plural = "אירועים בלוח"

    def __str__(self):
        return self.title
