"""Verified public landmarks for the city archive map."""

from urllib.parse import urlencode

# The base map uses a linear projection and the same bounds.
WEST, SOUTH, EAST, NORTH = 34.794, 32.056, 34.860, 32.103
LOCATIONS = {
    "king-david-garden": (32.086108, 34.813670),  # OSM way 508942605
    "ohel-shem-gymnasium": (32.083816, 34.819834),  # Historical site, now Yahalom School (way 334369699)
    "places-4fa020b5-dda5-4c53-b0be-49fbd7e3a842": (32.082986, 34.803928),  # Preserved building, plan 506-0152595
    "places-9d40e867-1760-4ab5-b9ff-f9a48f1f1feb": (32.100318, 34.824425),  # OSM way 294628634
    "places-9278b138-991c-4427-8f4c-87b722dc70d5": (32.084049, 34.814524),  # OSM way 175068439
    "places-a7e05249-0bf3-40fb-9598-efd03bfe05bc": (32.069421, 34.844720),  # OSM way 48629331
    "places-33a7b8e5-3e5d-449f-8263-e62d8818433e": (32.083472, 34.815307),  # OSM node 704446915
    "places-30c43ce9-282a-4d3a-bbd6-0869d3bd5bdb": (32.082575, 34.814294),  # OSM node 1696708022
    "places-1019dc69-4d8e-4480-ae97-636b0f92a2b5": (32.087116, 34.818669),  # OSM way 104708772
    "places-7475f75f-b981-4c4c-a079-c10535c860ef": (32.083440, 34.801021),  # OSM node 315035009
    "places-cf7ca972-979a-41cd-96bf-a85af7acaf88": (32.083919, 34.800090),  # OSM way 570658755
    "places-e63a4988-8ee6-4113-a62d-bfb54207ef3d": (32.067991, 34.834932),  # OSM way 103730656
    "places-52c11b69-378f-4538-bfab-a430dd5bd2fd": (32.073262, 34.803848),  # OSM way 167164339
    "places-8ba90745-347c-415f-84d6-3ca7a6ac9777": (32.091318, 34.804140),  # OSM way 1197962918
    "places-878732ef-6651-43cf-b0f2-f42c08c8cdc6": (32.074030, 34.830721),  # OSM way 103730769
    "places-59c04dc0-d177-4091-bf6a-93faa3d22bb1": (32.082346, 34.811435),  # OSM way 104708802
    "places-46107216-1639-4168-8d21-258dc1e155c0": (32.066561, 34.827533),  # OSM way 543888241
}


def pin_for(entry):
    latitude, longitude = LOCATIONS[entry.key]
    return {
        "entry": entry,
        "x": (longitude - WEST) / (EAST - WEST) * 100,
        "y": (NORTH - latitude) / (NORTH - SOUTH) * 100,
        "external_url": f"https://www.openstreetmap.org/?mlat={latitude}&mlon={longitude}#map=18/{latitude}/{longitude}",
    }


def place_map_url(key):
    if key not in LOCATIONS:
        return ""
    query = urlencode({"kind": "places", "view": "map", "pin": key})
    return f"/city/directory/?{query}#map"
