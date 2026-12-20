"""Museum items exposed by the house model."""

from django.http import Http404
from django.shortcuts import render
from wagtail.models import Site


def house_items(house):
    return {
        "archive": {
            "title": "תצלום הבית ההיסטורי",
            "image": house["archive"],
            "text": "בתצלום הארכיון נראים החזית, החלונות וגג הרעפים של בית המשפחה. בבית הזה אירחו אברהם ושרה קריניצי את בני המשפחה ואת אורחיהם.",
        },
        "interior": {
            "title": "השולחן הערוך",
            "image": house["interior"],
            "text": "השולחן הערוך ניצב בצריף הראשונים שבחצר. רצפת העץ, פינת הכיור וכלי האוכל הם חלק מתצוגה שממחישה את חיי היומיום ביישוב הצעיר. חדר האוכל של המשפחה נמצא בבית האבן.",
        },
        **{room["anchor"]: room for room in house["rooms"]},
    }


def house_item_detail(request, slug):
    root = Site.find_for_request(request).root_page.specific
    house = next((block.value for block in root.sections if block.block_type == "house"), None)
    item = house_items(house).get(slug) if house else None
    if not item or not item["image"]:
        raise Http404
    return render(request, "home/interior/place.html", {
        "page": item,
        "object_page": True,
        "interior_page": True,
        "place": item,
        "place_image": item["image"],
    })
