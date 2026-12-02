"""Install the interior edition alongside a new or existing museum homepage."""

import json

from django.core.files import File
from django.core.management.base import CommandError
from wagtail.images import get_image_model

from home.models import ArticlePage, CollectionEntry


def add_interiors(home, directory, edition):
    pages = json.loads((directory / "interior.json").read_text())
    collections = json.loads((directory / "collections.json").read_text())
    curation = json.loads((directory / "place-curation.json").read_text())
    place_profiles = curation["places"]
    place_photos = curation["photos"]
    available = {"/": home}
    new = 0
    loaded_images = {}
    image_names = edition["images"] | {
        "interior/" + name: title for name, title in collections["images"].items()
    } | {photo["image"]: photo["caption"] for photo in place_photos if not photo["image"].startswith("interior/")}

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

    def add_records(rows):
        records = []
        for data in rows:
            row = data.copy()
            image = row.pop("image_id", None)
            if image:
                row["image_id"] = get_image(image)
            entry = CollectionEntry(**row)
            entry.index_text()
            records.append(entry)
        CollectionEntry.objects.bulk_create(records, batch_size=150)

    if not CollectionEntry.objects.exists():
        add_records(collections["records"])
    additional_places = edition.get("additional_places", [])
    existing = set(CollectionEntry.objects.filter(
        key__in=[row["key"] for row in additional_places]
    ).values_list("key", flat=True))
    add_records(row for row in additional_places if row["key"] not in existing)
    source_places = {row["key"]: row for row in collections["records"] if row["key"] in place_profiles}
    for place in CollectionEntry.objects.filter(kind="places", key__in=place_profiles):
        profile = place_profiles[place.key]
        original = source_places[place.key]
        fields = {
            field: profile[field]
            for field in ("title", "subtitle", "text")
            if getattr(place, field) == original.get(field, "") and getattr(place, field) != profile[field]
        }
        if fields:
            for field, value in fields.items():
                setattr(place, field, value)
            place.save(update_fields=fields.keys())
    existing_photos = set(CollectionEntry.objects.filter(
        key__in=[photo["key"] for photo in place_photos]
    ).values_list("key", flat=True))
    add_records(
        {
            "key": photo["key"], "kind": "gallery", "group": photo["place"],
            "title": photo["caption"], "caption": photo["caption"],
            "image_id": photo["image"], "order": 1000 + order, "source": photo.get("source", ""),
        }
        for order, photo in enumerate(place_photos) if photo["key"] not in existing_photos
    )
    for key, quote in curation["quotes"].items():
        CollectionEntry.objects.filter(key=key, kind="places", story_quote="").update(
            story_quote=quote["text"], story_quote_source=quote["source"],
        )
    add_fact_illustrations(home, edition, get_image)
    return new


def add_fact_illustrations(home, edition, get_image):
    map_section = next(section["value"] for section in edition["sections"] if section["type"] == "map")
    details = {(fact["title"], fact["text"]): fact for fact in map_section["facts"] if fact.get("detail_image")}

    def fill(page):
        changed = False
        for section in page.sections:
            if section.block_type != "map":
                continue
            for fact in section.value["facts"]:
                source = details.get((fact["title"], fact["text"]))
                if source and not fact.get("detail_image"):
                    fact["detail_image"] = get_image_model().objects.get(pk=get_image(source["detail_image"]))
                    fact["detail_credit"] = source["detail_credit"]
                    changed = True
        return changed

    if fill(home):
        home.save(update_fields=["sections"])
    for revision in {home.live_revision, home.latest_revision} - {None}:
        page = revision.as_object()
        if fill(page):
            revision.content["sections"] = page.serializable_data()["sections"]
            revision.save(update_fields=["content"])
