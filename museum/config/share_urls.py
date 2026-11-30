from django.urls import include, path
from wagtail import urls as pages

from home.share_preview import homepage

urlpatterns = [path("", homepage), path("", include(pages))]
