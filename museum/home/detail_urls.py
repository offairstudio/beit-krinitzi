from django.urls import path

from .house_items import house_item_detail
from .places import place_detail

urlpatterns = [
    path("city/places/<slug:slug>/", place_detail, name="museum-place"),
    path("the-house/objects/<slug:slug>/", house_item_detail, name="museum-house-item"),
]
