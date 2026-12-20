from django.conf import settings


def design_assets(request):
    return {
        "webfont_stylesheet": settings.MUSEUM_WEBFONT_STYLESHEET,
        "packed_house": settings.SHARE,
    }
