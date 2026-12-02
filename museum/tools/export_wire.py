"""Export the current Blender scene's architectural wireframe for the homepage.

Run from the project root with Blender in background:
blender -b --python museum/tools/export_wire.py
"""

import json
import math
from pathlib import Path
import struct
import sys

import bmesh
import bpy


TOOL_DIR = Path(__file__).resolve().parent
sys.path.insert(0, str(TOOL_DIR))
from house_export import cutaway_objects

ROOT = TOOL_DIR.parents[1]
MODELS = ROOT / "assets/3d"
manifest = json.loads((MODELS / "LATEST_MODEL.json").read_text())
source = MODELS / manifest.get("homepage", manifest["file"])
target = ROOT / "museum/home/static/museum/art/house-rear-roof.edges"
vertex = struct.Struct("<6h")

bpy.ops.wm.open_mainfile(filepath=str(source))
scene = bpy.data.scenes[manifest["museum_scene"]]
bpy.context.window.scene = scene
depsgraph = bpy.context.evaluated_depsgraph_get()
segments = set()
for original in cutaway_objects(scene):
    obj = original.evaluated_get(depsgraph)
    mesh = bmesh.new()
    mesh.from_mesh(obj.to_mesh())
    mesh.transform(obj.matrix_world)
    bmesh.ops.remove_doubles(mesh, verts=mesh.verts, dist=0.002)
    mesh.normal_update()
    for edge in mesh.edges:
        if len(edge.link_faces) == 2 and edge.calc_face_angle(0) < math.radians(22):
            continue
        a, b = (v.co for v in edge.verts)
        if (b - a).length < 0.08:
            continue
        if any(not (-0.5 < v.z < 13) for v in (a, b)):
            continue
        pair = (tuple(round(c * 100) for c in v) for v in (a, b))
        segments.add(tuple(sorted(pair)))
    mesh.free()
    obj.to_mesh_clear()

with target.open("wb") as stream:
    for a, b in sorted(segments):
        stream.write(vertex.pack(*a, *b))
print(f"Exported {len(segments)} architectural edges from {source.name}")
