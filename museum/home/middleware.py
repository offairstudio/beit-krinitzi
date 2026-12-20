from django.conf import settings


class PublicHeaders:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        response = self.get_response(request)
        response.headers["Permissions-Policy"] = (
            "camera=(), microphone=(), geolocation=()"
        )
        if settings.SHARE:
            response.headers["X-Robots-Tag"] = "noindex"
        if not request.path.startswith("/admin/"):
            response.headers["Content-Security-Policy"] = (
                "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; "
                f"img-src 'self' data:; media-src 'self' {' '.join(settings.FILM_ORIGINS)}; font-src 'self'; "
                "connect-src 'self'; object-src 'none'; base-uri 'none'; "
                "form-action 'self'; frame-ancestors 'self'"
            )
            if settings.SHARE and request.get_host() == "127.0.0.1:8799" and request.path == "/":
                response.headers["Content-Security-Policy"] = response.headers["Content-Security-Policy"].replace("media-src 'self'", "media-src 'self' blob:")
        return response
