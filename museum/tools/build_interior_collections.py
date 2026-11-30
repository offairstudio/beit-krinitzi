"""Build portable Wagtail seed records from the museum's collected source files."""

import json
import re
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin, urlsplit

from PIL import Image, ImageOps

APP = Path(__file__).resolve().parents[1]
MATERIALS = APP.parent / "materials"
SEED = APP / "seed"
ORIGIN = "https://www.beit-krinitzi.org.il/"
DOCUMENTS = {
    "bylaws": "4715588e6d9f-takanon.pdf",
    "good-standing-2022": "3bedaf974c9d-yishur_nihul_takin_2022.pdf",
    "good-standing-2023": "6f7ca3bba33e-yishur_nihul_takin_2023.pdf",
    "financial-report-2020": "676de785bb1e-yishur_doch_kaspi_2020.pdf",
    "nonprofit-certificate": "f480e99e3405-Mcert.pdf",
}
FEATURED = {
    ("people", "קריניצי אברהם"): ("abraham-krinitzi", "אברהם קריניצי", 0),
    ("places", "גן המלך דוד"): ("king-david-garden", "גן המלך דוד", 1),
    ("streets", "קריניצי"): ("krinitzi-street", "רחוב קריניצי", 2),
    ("streets", "תל בנימין"): ("tel-binyamin", "שכונת תל בנימין", 3),
}


class TextExtractor(HTMLParser):
    def __init__(self):
        super().__init__()
        self.parts = []

    def handle_endtag(self, tag):
        if tag in {"div", "p", "li", "h2", "h3"}:
            self.parts.append("\n")

    def handle_starttag(self, tag, attrs):
        if tag == "br":
            self.parts.append("\n")

    def handle_data(self, data):
        self.parts.append(data)


def plain(value):
    parser = TextExtractor()
    parser.feed(value or "")
    return "\n".join(line for row in "".join(parser.parts).splitlines() if (line := " ".join(row.split())))


def read(name):
    return json.loads((MATERIALS / name).read_text())


def main():
    media = {
        urlsplit(item["url"]).path.casefold(): item
        for item in read("media/dynamic-manifest.json") + read("media/manifest.json")
        if item.get("local_path")
    }
    image_dir = SEED / "images" / "interior"
    image_dir.mkdir(exist_ok=True)
    images = {}

    def photo(source):
        item = media.get(urlsplit(source or "").path.casefold())
        if not item:
            return None
        path = MATERIALS / item["local_path"]
        if path.suffix.lower() not in {".jpg", ".jpeg", ".png", ".gif", ".webp"}:
            return None
        key = path.name.split("-")[0]
        if key not in images:
            with Image.open(path) as original:
                image = ImageOps.exif_transpose(original).convert("RGB")
                image.thumbnail((1400, 1000))
                image.save(image_dir / (key + ".webp"), "WEBP", quality=82)
            images[key] = next(iter(item.get("alt", [])), "") or path.stem.split("-", 1)[-1]
        return "image:interior/" + key

    records = []
    files = {
        "people": "people",
        "places": "places",
        "streets": "streets-neighborhoods",
        "timeline": "timeline",
        "gallery": "gallery",
    }
    for kind, filename in files.items():
        for row in read(f"content/{filename}.json"):
            title = plain(row.get("Title"))
            summary = plain(row.get("Summary"))
            body = plain(row.get("Body"))
            description = "\n\n".join(dict.fromkeys(part for part in (summary, body) if part))
            subtitle = plain(row.get("SubTitle") or row.get("Subtitle"))
            key, title, order = FEATURED.get(
                (kind, title), (kind + "-" + row["Id"], title, 20 + row.get("Order", row.get("Place", 0)))
            )
            group = row.get("Subject") or (row.get("SvLookupType") or {}).get("Type") or ""
            year = None
            caption = ""
            if kind == "timeline":
                match = re.search(r"\b(?:18|19|20)\d\d\b", title)
                if not match or row["DecadeLobby"] or not description:
                    continue
                year = int(match[0])
                title, subtitle = subtitle or description.split("\n")[0], title
                # The project sources disagree on the precise date of the ceremony.
                if "השבעת הפיקוד הבכיר" in title:
                    subtitle = "1948"
                    caption = "השבעת הפיקוד הבכיר של צה״ל ברמת גן, 1948"
            raw_image = row.get("GalleryImage") or row.get("Image") or {}
            asset = photo(raw_image.get("Source"))
            if not title or (kind == "gallery" and not asset):
                continue
            if key == "krinitzi-street":
                description = "הרחוב נושא את שמו של אברהם קריניצי (1886–1969), ראש העיר הראשון. בבית מספר 64 התגוררה משפחתו, וכיום פועל בו מוזיאון העיר.\n\n" + description
            records.append(dict(
                key=key.lower(), kind=kind, group=group[:120], year=year, title=title[:280],
                subtitle=subtitle[:280], text=description, order=max(0, order),
                caption=(caption or plain(raw_image.get("Title")) or title)[:280] if asset else "",
                image_id=asset,
                source=urljoin(ORIGIN, raw_image["Source"]) if asset else "",
            ))

    records.append(dict(
        key="beit-halachmi", kind="families", title="משפחת בית הלחמי",
        text="תצלום של יהודה ומרים בית הלחמי מאוסף המשפחות של בית קריניצי. באתר המוזיאון מופיעה גם הפניה לתעודות המשפחה.",
        image_id=photo("/files/people/beit_halachmi_yehuda_ve_miryam.jpg"),
        caption="יהודה ומרים בית הלחמי", order=0,
        source="https://www.beit-krinitzi.org.il/?catid=%7BDCB833F6-6732-4AEB-9AA2-280196D21806%7D",
    ))

    extra = {
        "maps_exhibit": "/files/exhibitions/exhibitions_3.jpg",
        "posters_exhibit": "/files/exhibitions/exhibitions_2.jpg",
        "love_exhibit": "/files/exhibitions/exhibitions_1.jpg",
    }
    for key, source in extra.items():
        extra[key] = photo(source)
    if not records[-1]["image_id"]:
        family_source = next((path for path in media if "beit_halachmi_yehuda_ve_miryam" in path), "")
        records[-1]["image_id"] = photo(family_source)
    (SEED / "collections.json").write_text(json.dumps(
        {"images": images, "extra": extra, "records": records}, ensure_ascii=False, indent=2,
    ) + "\n")

    doc_dir = APP / "home/static/museum/documents"
    doc_dir.mkdir(exist_ok=True)
    for name, source in DOCUMENTS.items():
        (doc_dir / (name + ".pdf")).write_bytes((MATERIALS / "media/documents" / source).read_bytes())
    cert = MATERIALS / "media/images/f21125f03aed-registration_cert.jpg"
    (doc_dir / "registration-certificate.jpg").write_bytes(cert.read_bytes())


if __name__ == "__main__":
    main()
