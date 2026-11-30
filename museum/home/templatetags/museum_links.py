from django import template

register = template.Library()

LEGACY = {
    "8C706DDA-50C3-4A7D-9DC6-D8D1FE6CFB4A": "/events/#calendar",
    "37DCB569-4145-451A-BA26-CE2AB7194710": "/the-house/#abraham",
    "F8DD09FE-2AA5-4CA6-B296-1CD556B2E130": "/city/",
    "C6C5E6B8-0F64-4279-B2D9-05A122AF62E5": "/city/directory/?kind=places#search",
    "69C30C9C-ABF8-4363-96B0-975630602FA8": "/the-house/#inside",
    "FCEE2315-665A-41BA-B7B8-0BE8CE6D55F6": "/events/#tours",
    "D25C6981-F851-40F6-B638-964155B8EBE6": "/events/programs/#schools",
    "DF51964A-84A7-4A4F-B464-9F2E89149BD6": "/the-house/archive/",
}
DESTINATIONS = {
    **{f"https://www.beit-krinitzi.org.il/?catid=%7B{key}%7D": url for key, url in LEGACY.items()},
    "https://www.beit-krinitzi.org.il/ways_to_arrive/": "/visit/",
}


@register.filter
def museum_link(value):
    return DESTINATIONS.get(value, value)
