from datetime import timedelta
from io import StringIO
from tempfile import TemporaryDirectory

from django.conf import settings
from django.core.management import call_command
from django.test import TestCase, override_settings
from django.utils import timezone
from wagtail.models import Site

from .models import ArticlePage, CollectionEntry, HomePage, MuseumEvent


class EditorialFlowTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.media = TemporaryDirectory()
        cls.addClassCleanup(cls.media.cleanup)
        override = override_settings(MEDIA_ROOT=cls.media.name)
        override.enable()
        cls.addClassCleanup(override.disable)
        call_command("seed_museum", stdout=StringIO())

    def test_seed_preserves_existing_edition(self):
        home = HomePage.objects.get()
        original = home.latest_revision_id
        call_command("seed_museum", stdout=StringIO())
        home.refresh_from_db()
        self.assertEqual(original, home.latest_revision_id)
        self.assertEqual(Site.objects.get(is_default_site=True).root_page_id, home.pk)

    def test_public_edition_and_chapter(self):
        response = self.client.get("/")
        self.assertEqual(response.status_code, 200)
        self.assertContains(response, 'dir="rtl"')
        self.assertContains(response, 'class="pair"', count=8)
        self.assertContains(response, "data-single", count=2)
        self.assertContains(response, 'aria-label="השוואה בין אז לעכשיו', count=6)
        self.assertContains(response, "שחזור AI</span>", count=5)
        self.assertContains(response, "2022 · שחזור AI")
        self.assertContains(response, "2023 · שחזור AI", count=2)
        self.assertContains(response, "2024 · שחזור AI", count=2)
        self.assertContains(response, "1959 ואילך")
        self.assertNotContains(response, 'class="pair-credit"')
        self.assertNotContains(response, "הדמיית תקופת המגורים")
        self.assertContains(response, 'class="person"', count=6)
        self.assertContains(response, "לאוסף פריטי המוזיאון")
        self.assertNotContains(response, 'class="house-hint"')
        self.assertContains(self.client.get("/the-house/"), "מבית המשפחה")
        self.assertIn("object-src 'none'", response.headers["Content-Security-Policy"])

    def test_unpublished_change_stays_private(self):
        home = HomePage.objects.get()
        sections = list(home.sections.raw_data)
        sections[0]["value"]["caption"] = "טיוטת עריכה לבדיקה"
        home.sections = sections
        revision = home.save_revision()
        self.assertNotContains(self.client.get("/"), "טיוטת עריכה לבדיקה")
        revision.publish()
        self.assertContains(self.client.get("/"), "טיוטת עריכה לבדיקה")

    def test_admin_requires_authentication(self):
        response = self.client.get("/admin/")
        self.assertEqual(response.status_code, 302)
        self.assertIn("/admin/login/", response.headers["Location"])

    def test_interior_pages_and_links(self):
        routes = {
            "/the-house/": "הבית והמוזיאון",
            "/city/": "סיפורה של רמת גן",
            "/events/": "אירועים ופעילויות",
            "/visit/": "לביקור במוזיאון",
            "/the-house/inside/": "הבית מבפנים",
            "/the-house/abraham/": "אברהם קריניצי",
            "/the-house/archive/": "האוספים והארכיון",
            "/city/timeline/": "רמת גן לאורך השנים",
            "/city/directory/": "מאגר העיר",
            "/association/": "אודות העמותה",
            "/public-information/": "מידע לציבור",
            "/events/programs/": "תוכניות ותערוכות",
            "/visit/contact/": "יצירת קשר ותיאום",
            "/events/haganah-centenary/": "כנס מאה שנים לארגון ההגנה",
        }
        self.assertEqual(ArticlePage.objects.count(), len(routes))
        home = self.client.get("/")
        for path, title in routes.items():
            with self.subTest(path=path):
                response = self.client.get(path)
                self.assertContains(response, f"<h1 data-text-reveal>{title}</h1>", html=True)
                self.assertContains(response, 'aria-label="ניווט תחתון"')
                self.assertContains(response, 'class="next-chapter next-chapter--category"')
                self.assertContains(response, 'href="/visit/"')
        for path in ("/the-house/", "/city/", "/events/", "/visit/"):
            self.assertContains(home, f'href="{path}"')

    def test_story_navigation_and_year_lookup(self):
        lobby = self.client.get("/the-house/")
        for slug in ("inside", "abraham", "archive"):
            self.assertContains(lobby, f'href="/the-house/{slug}/"')
        tour = self.client.get("/the-house/inside/")
        self.assertContains(tour, "data-stop=", count=7)
        self.assertContains(tour, 'name="period"', count=4)
        timeline = self.client.get("/city/timeline/")
        self.assertContains(timeline, 'class="year-story"', count=12)
        self.assertContains(timeline, 'href="#year-1956"')
        self.assertContains(timeline, 'value="2017"')
        self.assertContains(self.client.get("/city/?year=1926"), 'class="timeline-search" open')

    def test_catalog_and_timeline_filter_published_content(self):
        directory = "/city/directory/"
        result = self.client.get(directory, {"q": "קְרִינִיצִי", "kind": "streets", "record": "krinitzi-street"})
        self.assertContains(result, "אל הבית והמוזיאון")
        self.assertContains(result, "רחוב קריניצי")
        self.assertTrue(all(entry.kind == "streets" for entry in result.context["directory_results"]))
        self.assertGreater(CollectionEntry.objects.count(), 1300)
        self.assertContains(self.client.get(directory, {"q": "מילהמומצאתלבדיקה"}), "לא נמצאו רשומות")
        city = self.client.get("/city/", {"decade": "1920", "year": "1926"})
        self.assertEqual(city.context["timeline_year"], 1926)
        self.assertTrue(all(year // 10 == 192 for year in city.context["timeline_years"]))
        self.assertContains(city, 'aria-current="true">1926')
        gallery = self.client.get("/the-house/archive/", {"album": "subject2"})
        self.assertEqual(gallery.context["gallery_entries"].count(), 4)
        self.assertContains(gallery, "data-enlarge", count=4)

    def test_place_details_and_house_item_links(self):
        home = self.client.get("/")
        self.assertContains(home, 'href="/city/places/cinema-ordea/"')
        self.assertContains(home, 'href="/the-house/objects/entry/"')
        places = self.client.get("/city/directory/", {"q": "קולנוע אורדע", "kind": "places"})
        self.assertContains(places, 'href="/city/places/cinema-ordea/"')
        orda = self.client.get("/city/places/cinema-ordea/")
        self.assertContains(orda, "<h1 data-text-reveal>קולנוע אורדע</h1>", html=True)
        self.assertContains(orda, "בניית קולנוע אורדע, 1937")
        self.assertContains(orda, 'class="place-compare"')
        self.assertContains(orda, 'class="compare-stage"')
        self.assertContains(orda, 'class="visit" id="site-map"')
        self.assertContains(orda, 'class="next-chapter next-chapter--category" href="/events/"')
        elite = self.client.get("/city/places/elite-factory/")
        self.assertContains(elite, "חזיתו המעוגלת הפכה לסימן ההיכר")
        self.assertContains(elite, "https://hdl.loc.gov/loc.pnp/matpc.04316")
        amphitheatre = self.client.get("/city/places/abraham-garden-amphitheatre/")
        self.assertContains(amphitheatre, "טריבונות האמפיתיאטרון וקיר הבמה")
        self.assertContains(amphitheatre, "אירוע באמפיתיאטרון עם שושנה דמארי")
        garden = self.client.get("/city/places/abraham-garden/")
        self.assertContains(garden, "<h1 data-text-reveal>גן אברהם</h1>", html=True)
        self.assertNotContains(garden, 'class="place-compare"')
        self.assertContains(self.client.get("/the-house/objects/entry/"), "<h1 data-text-reveal>קיר התמונות</h1>", html=True)
        self.assertEqual(self.client.get("/the-house/objects/unknown/").status_code, 404)
        self.assertEqual(self.client.get("/city/places/krinitzi-street/").status_code, 404)

    def test_calendar_filters_and_keeps_past_and_drafts_out_of_schedule(self):
        tomorrow = timezone.localdate() + timedelta(days=1)
        options = {"kind": "workshops", "audience": "families"}
        MuseumEvent.objects.create(title="פעילות למשפחות", date=tomorrow, is_public=True, **options)
        MuseumEvent.objects.create(title="טיוטת פעילות", date=tomorrow, **options)
        MuseumEvent.objects.create(title="פעילות ישנה", date=tomorrow - timedelta(days=2), is_public=True, **options)
        response = self.client.get("/events/", {"type": "workshops", "audience": "families"})
        self.assertContains(response, "פעילות למשפחות")
        self.assertNotContains(response, "טיוטת פעילות")
        self.assertNotContains(response, "פעילות ישנה")

    def test_legacy_chapter_keeps_its_identity_and_pending_draft(self):
        chapter = ArticlePage.objects.get(slug="the-house")
        chapter.content_sections = []
        chapter.save(update_fields=["content_sections"])
        live_intro = chapter.introduction
        chapter.introduction = "פתיח בטיוטה"
        draft = chapter.save_revision()
        call_command("seed_museum", stdout=StringIO())
        chapter.refresh_from_db()
        self.assertEqual(chapter.latest_revision_id, draft.pk)
        self.assertEqual(chapter.introduction, live_intro)
        self.assertEqual(chapter.get_latest_revision_as_object().introduction, "פתיח בטיוטה")
        self.assertTrue(chapter.get_latest_revision_as_object().content_sections)
        self.assertNotContains(self.client.get("/the-house/"), "פתיח בטיוטה")
