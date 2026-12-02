"""Export the homepage's textured house from the Blender source in the manifest.

Run from the project root with Blender in background:
blender -b --python museum/tools/export_house.py
"""

from pathlib import Path
import json
import sys

import bpy


tool_dir = Path(__file__).resolve().parent
sys.path.insert(0, str(tool_dir))
from house_export import cutaway_objects

root = tool_dir.parents[1]
models = root / "assets/3d"
manifest = json.loads((models / "LATEST_MODEL.json").read_text())
source = models / manifest.get("homepage", manifest["file"])
target = root / "museum/home/static/museum/art/house-model/house-rear-roof.gltf"

bpy.ops.wm.open_mainfile(filepath=str(source))
scene = bpy.data.scenes[manifest["museum_scene"]]
bpy.context.window.scene = scene
bpy.ops.object.select_all(action="DESELECT")
objects = cutaway_objects(scene, interior=True)
for obj in objects:
    obj.select_set(True)

# Keep the source blend intact. Joining the evaluated meshes gives one web draw
# primitive per material while preserving the survey coordinates and texture UVs.
bpy.context.view_layer.objects.active = min(objects, key=lambda obj: obj.name)
bpy.ops.object.convert(target="MESH")
bpy.ops.object.join()
target.parent.mkdir(parents=True, exist_ok=True)
bpy.ops.export_scene.gltf(
    filepath=str(target),
    use_selection=True,
    export_format="GLTF_SEPARATE",
    export_texture_dir="textures",
    export_image_format="WEBP",
    export_animations=False,
)
