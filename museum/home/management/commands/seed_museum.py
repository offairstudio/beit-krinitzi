import json
from pathlib import Path
from django.conf import settings
from django.core.files import File
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from wagtail.images import get_image_model
from wagtail.models import Locale, Page, Site
from home.models import ArticlePage, HomePage
from home.management.interior_seed import add_interiors


class Command(BaseCommand):
    help = "Install the Hebrew edition and its interior pages, preserving editorial updates."

    @transaction.atomic
    def handle(self, *args, **kwargs):
        directory = settings.BASE_DIR / "seed"
        edition = json.loads((directory / "edition.json").read_text())
        current = HomePage.objects.first()
        if current:
            installed = add_interiors(current, directory, edition)
            self.stdout.write(f"Interior pages installed: {installed}.")
            return
        root = Page.get_first_root_node()
        site = Site.objects.get(is_default_site=True)
        if (
            site.root_page.specific_class != Page
            or site.root_page.get_children().exists()
        ):
            raise CommandError("The default site already contains editorial pages.")
        locale, _ = Locale.objects.get_or_create(language_code="he")
        home = HomePage(
            title="בית קריניצי",
            slug="museum",
            locale=locale,
            search_description=edition["description"],
        )
        root.add_child(instance=home)
        images = {}
        focal_points = edition.get("image_focal_points", {})

        def resolve(value):
            if isinstance(value, dict):
                return {k: resolve(v) for k, v in value.items()}
            if isinstance(value, list):
                return [resolve(v) for v in value]
            if isinstance(value, str) and value.startswith("image:"):
                name = value[6:]
                if name not in images:
                    filename = name + ".webp"
                    with (directory / "images" / filename).open("rb") as stream:
                        images[name] = get_image_model().objects.create(
                            title=edition["images"][name],
                            file=File(stream, name=Path(filename).name),
                            **focal_points.get(name, {}),
                        )
                return images[name].pk
            return value

        article_data = resolve(edition["chapter"])
        article = ArticlePage(locale=locale, **article_data)
        home.add_child(instance=article)
        article.save_revision().publish()
        sections = resolve(edition["sections"])
        sections[-1]["value"]["chapter"] = article.pk
        home.sections = sections
        home.save_revision().publish()
        site.root_page = home
        site.site_name = "בית קריניצי"
        site.hostname = settings.ALLOWED_HOSTS[0]
        from urllib.parse import urlparse

        origin = urlparse(settings.WAGTAILADMIN_BASE_URL)
        site.port = origin.port or (443 if origin.scheme == "https" else 80)
        site.save()
        installed = add_interiors(home, directory, edition)
        self.stdout.write(f"Published the museum edition and {installed} interior pages.")
