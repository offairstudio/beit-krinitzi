"""Add the homepage house's floor structure and ground to a separate Blender revision.

From the project root: blender -b --python museum/tools/complete_house_ground.py
Then run export_house.py and export_wire.py.
"""

import json
import math
from pathlib import Path
from random import Random

import bmesh
import bpy


ROOT = Path(__file__).resolve().parents[2]
MODELS = ROOT / "assets/3d"
MANIFEST = MODELS / "LATEST_MODEL.json"
manifest = json.loads(MANIFEST.read_text())
source = MODELS / manifest.get("homepage_base", manifest["homepage"])
target = source.with_name("beit-krinitzi-opening-complete.blend")
bpy.ops.wm.open_mainfile(filepath=str(source))
scene = bpy.data.scenes[manifest["museum_scene"]]
bpy.context.window.scene = scene
site = scene.collection.children["SITE | connections and photo-led hut"]
masonry = bpy.data.materials["Site aged plaster"]


def prism(name, polygon, bottom, top, material):
    """Build a closed polygon extrusion from a counterclockwise footprint."""
    count = len(polygon)
    vertices = [(x, y, z) for z in (bottom, top) for x, y in polygon]
    faces = [tuple(reversed(range(count))), tuple(range(count, count * 2))]
    for i in range(count):
        following = (i + 1) % count
        faces.append((i, following, following + count, i + count))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], faces)
    mesh.materials.append(material)
    item = bpy.data.objects.new(name, mesh)
    site.objects.link(item)
    return item


def rectangle(left, right, front, rear):
    return [(left, front), (right, front), (right, rear), (left, rear)]


# Retain the registered tile faces and UVs. Solid slabs finish at the same underside
# as the existing veranda and archive slabs at +1.04 m.
for name in (
    "Entry continuous cement field",
    "Dining continuous bay cement field",
    "Salon cement field",
    "Northern original rooms",
):
    floor = scene.objects[name]
    surface = bmesh.new()
    surface.from_mesh(floor.data)
    surface.normal_update()
    downward = [face for face in surface.faces if face.normal.z < 0]
    bmesh.ops.reverse_faces(surface, faces=downward)
    surface.to_mesh(floor.data)
    surface.free()
    floor.data.materials.append(masonry)
    slab = floor.modifiers.new("Structural floor slab to +1.04 m", "SOLIDIFY")
    slab.thickness = floor.data.vertices[0].co.z - 1.04
    slab.offset = -1
    slab.material_offset_rim = 1

# The existing vestibule slab was filtered with the much larger site paving.
vestibule = scene.objects["Repair | vestibule floor"]
vestibule_stone = vestibule.data.materials[0].copy()
vestibule_stone.name = "Vestibule paving"
vestibule.data.materials[0] = vestibule_stone

# Close the exposed edges under the projecting bay and existing south masonry.
# The photographed bay footprint stays intact, with the slab and doorway above it.
prism("Bay foundation", [(5.08, -.4), (5.78, -1.5), (8.83, -1.5),
                       (9.6, -.4), (9.6, .14), (5.08, .14)], -.02, 1.04, masonry)
prism("South foundation below salon", rectangle(9.6, 16.28, -.12, .12),
      -.02, 1.04, masonry)

# Keep the survey's actual stairwell aperture. Trim the context to the museum
# courtyard so it rests on the exhibition grid instead of covering the entire scene.
earth = bpy.data.materials["Site earth"].copy()
earth.name = "Museum courtyard ground"
earth.node_tree.nodes.get("Principled BSDF").inputs["Base Color"].default_value = (
    .092, .080, .061, 1
)
for item in site.objects:
    if item.name.startswith("Site ground with stairwell exclusion"):
        item.hide_render = True
        item.hide_set(True)
for left, right, front, rear in [
    (-8.1, 24.8, -11.66, 5.2),
    (-8.1, -4.5, 5.2, 9.7),
    (-1.85, 24.8, 5.2, 9.7),
    (-8.1, 24.8, 9.7, 14.67),
]:
    prism("Courtyard at surveyed grade", rectangle(left, right, front, rear), -.18, -.02, earth)
bed = earth.copy()
bed.name = "Courtyard garden bed"
bed.node_tree.nodes.get("Principled BSDF").inputs["Base Color"].default_value = (
    .087, .091, .052, 1
)
scene.objects["Garden earth bed"].data.materials[0] = bed

# Use the existing approach extents at the west access and east stairs.
# The source's wider, schematic paving stays hidden in the homepage.
paving = bpy.data.materials["Site pale paving"].copy()
paving.name = "Courtyard access paving"
paving.node_tree.nodes.get("Principled BSDF").inputs["Base Color"].default_value = (
    .23, .205, .17, 1
)
prism("West courtyard access", rectangle(-4.4, 0, -1.5, 1.4), -.026, .004, paving)
prism("East courtyard access", rectangle(22.75, 24.55, 2.35, 6.3), -.026, .004, paving)

# Photo 053 shows low ground cover and pointed leaves beside the rail and tree.
# Use the existing garden palette. Keep the entrance and walking paths clear.
rng = Random(53)
vertices, faces = [], []
for x, y, height in [(4.28, -8.2, .76), (4.83, -7.35, .63), (4.12, -6.86, .48)]:
    for leaf in range(24):
        angle = leaf * 2.39996
        reach = rng.uniform(.24, .54)
        rise = rng.uniform(.52, 1.0) * height
        dx, dy = math.cos(angle), math.sin(angle)
        i = len(vertices)
        vertices.extend([
            (x, y, .03),
            (x + dx * reach * .52 - dy * .034, y + dy * reach * .52 + dx * .034, rise * .73),
            (x + dx * reach, y + dy * reach, rise),
            (x + dx * reach * .52 + dy * .034, y + dy * reach * .52 - dx * .034, rise * .73),
        ])
        faces.extend([(i, i + 1, i + 3), (i + 1, i + 2, i + 3)])
foliage = bpy.data.meshes.new("Courtyard plants")
foliage.from_pydata(vertices, [], faces)
for i in range(4):
    foliage.materials.append(bpy.data.materials[f"Garden leaf {i}"])
for face in foliage.polygons:
    face.material_index = rng.randrange(4)
plants = bpy.data.objects.new("Courtyard planting | photo053", foliage)
site.objects.link(plants)
plants["source_photo"] = "053"

bpy.ops.wm.save_as_mainfile(filepath=str(target))
manifest["homepage_base"] = str(source.relative_to(MODELS))
manifest["homepage"] = str(target.relative_to(MODELS))
MANIFEST.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n")
