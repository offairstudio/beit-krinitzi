"""Install the interior edition alongside a new or existing museum homepage."""

import json

from django.core.files import File
from django.core.management.base import CommandError
from wagtail.images import get_image_model

from home.models import ArticlePage, CollectionEntry


def add_interiors(home, directory, edition):
    pages = json.loads((directory / "interior.json").read_text())
    collections = json.loads((directory / "collections.json").read_text())
    available = {"/": home}
    new = 0
    loaded_images = {}
    image_names = edition["images"] | {
        "interior/" + name: title for name, title in collections["images"].items()
    }

    def get_image(reference):
        name = reference.removeprefix("image:")
        if name not in loaded_images:
            path = directory / "images" / (name + ".webp")
            image_model = get_image_model()
            title = image_names[name][:250]
            existing = image_model.objects.filter(
                title=title, file="original_images/" + path.name
            ).first()
            if existing:
                loaded_images[name] = existing.pk
            else:
                with path.open("rb") as stream:
                    loaded_images[name] = image_model.objects.create(
                        title=title, file=File(stream, name=path.name)
                    ).pk
        return loaded_images[name]

    for page in pages:
        path = page.pop("path")
        parent_path, slug = path.rstrip("/").rsplit("/", 1)
        parent = available[parent_path + "/"]
        existing = parent.get_children().filter(slug=slug).first()
        if existing and existing.specific_class is not ArticlePage:
            raise CommandError(f"An existing page already owns the path {path}.")
        article = existing.specific if existing else ArticlePage(locale=home.locale, slug=slug)
        available[path] = article
        if article.content_sections or (existing and path != "/the-house/"):
            continue
        parts = page.pop("content_sections")
        for part in parts:
            value = part["value"]
            if value.get("picture"):
                value["picture"] = get_image(value["picture"])
        if existing:
            # Upgrade the published chapter in place, preserving its identity and every editor field.
            # A pending revision remains pending and keeps its own editorial changes.
            has_draft = article.has_unpublished_changes and article.latest_revision_id
            article.presentation = page["presentation"]
            article.content_sections = parts
            old_intro = edition["chapter"]["introduction"]
            if not has_draft and article.introduction == old_intro:
                article.introduction = page["introduction"]
            article.save(update_fields=["introduction", "presentation", "content_sections"])
            if has_draft:
                fields = {
                    "presentation": article.presentation,
                    "content_sections": article.serializable_data()["content_sections"],
                }
                for revision in (article.live_revision, article.latest_revision):
                    if revision:
                        revision.content = revision.content | fields
                        revision.save(update_fields=["content"])
            else:
                article.save_revision().publish()
        else:
            for field, value in page.items():
                setattr(article, field, value)
            article.content_sections = parts
            parent.add_child(instance=article)
            article.save_revision().publish()
        new += 1

    if not CollectionEntry.objects.exists():
        records = []
        for row in collections["records"]:
            image = row.pop("image_id")
            if image:
                row["image_id"] = get_image(image)
            entry = CollectionEntry(**row)
            entry.index_text()
            records.append(entry)
        CollectionEntry.objects.bulk_create(records, batch_size=150)
    return new
