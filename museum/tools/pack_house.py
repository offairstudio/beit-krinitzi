"""Pack the survey geometry losslessly. Textures stay separate for browser caching."""

import gzip
import json
from pathlib import Path
import struct


def pack_house(directory: Path):
    name = "house-rear-roof"
    document = json.loads((directory / f"{name}.gltf").read_bytes())
    buffer, = document["buffers"]
    geometry = (directory / buffer.pop("uri")).read_bytes()
    if buffer["byteLength"] != len(geometry):
        raise ValueError("House mesh does not match its glTF buffer length")

    # GLB v2 requires four-byte alignment and space padding for the JSON chunk.
    descriptor = json.dumps(document, separators=(",", ":")).encode()
    descriptor += b" " * (-len(descriptor) % 4)
    geometry += b"\0" * (-len(geometry) % 4)
    length = 28 + len(descriptor) + len(geometry)
    with (directory / f"{name}.packed.bin").open("wb") as output:
        with gzip.GzipFile(fileobj=output, mode="wb", compresslevel=6, mtime=0) as bundle:
            bundle.write(struct.pack("<4sII", b"glTF", 2, length))
            for kind, chunk in ((b"JSON", descriptor), (b"BIN\0", geometry)):
                bundle.write(struct.pack("<I4s", len(chunk), kind))
                bundle.write(chunk)
