"""Select the survey geometry for the homepage's open-front-roof view."""

import bmesh
from mathutils import Vector

SHELL = (
    "FULL | Exterior and permit additions",
    "FULL | Ground floor traced walls and passages",
    "SITE | connections and photo-led hut",
    "REPAIR | connected building envelope",
    "ENTRANCE | longitudinal beams and flags",
)
INTERIOR = (
    "FULL | Photo furnishings",
    "FULL | Photographic displays",
    "Precision | photographed furniture joinery",
    "Photographic chair reconstruction | 039 046",
    "PHOTO FIT | bed sewing and mirror revision",
)
OVERHEAD = ("roof", "ceiling", "gable", "eave continuity", "soffit", "raised clay tile course")
REAR_COVER = {"Eave continuity north", "Repair | vestibule roof"}
ANNEX_FLASHING = "Northern junction flashing"
AT_RIDGE = {"Hipped roof.001", "Eave continuity west", "Eave continuity east"}
RIDGE_Y = 4.73


def trim_at_ridge(obj):
    # The furnished rooms end just south of the original ridge.
    if obj.data.users > 1:
        obj.data = obj.data.copy()
    mesh = bmesh.new()
    mesh.from_mesh(obj.data)
    matrix = obj.matrix_world
    # Set the two eaves just behind the new fascia so their end faces never overlap it.
    cut_y = RIDGE_Y if obj.name == "Hipped roof.001" else RIDGE_Y + .035
    cut = bmesh.ops.bisect_plane(
        mesh,
        geom=[*mesh.verts, *mesh.edges, *mesh.faces],
        dist=1e-5,
        plane_co=matrix.inverted() @ Vector((0, cut_y, 0)),
        plane_no=(matrix.to_3x3().transposed() @ Vector((0, 1, 0))).normalized(),
        clear_inner=True,
    )
    if obj.name == "Hipped roof.001":
        # Close the attic at the cut so the empty rear rooms sit behind a roof section.
        ridge = sorted(
            (vert for vert in mesh.verts if abs((matrix @ vert.co).y - RIDGE_Y) < 1e-4),
            key=lambda vert: (matrix @ vert.co).x,
        )
        bottom = [mesh.verts.new(matrix.inverted() @ Vector((x, RIDGE_Y, 4.65))) for x in (-.12, 19.7)]
        mesh.faces.new([*bottom, *reversed(ridge)])
    else:
        rim = [edge for edge in cut["geom_cut"] if isinstance(edge, bmesh.types.BMEdge) and edge.is_boundary]
        bmesh.ops.holes_fill(mesh, edges=rim, sides=0)
    mesh.normal_update()
    mesh.to_mesh(obj.data)
    mesh.free()


def cover_rear_annex(obj, clay):
    # Reuse the annex slab footprint. Its shallow roof meets the main hip at the
    # original eave height and falls toward the rear perimeter wall.
    if obj.data.users > 1:
        obj.data = obj.data.copy()
    matrix = obj.matrix_world
    inverse = matrix.inverted()
    roof = obj.data
    upper = [v for v in roof.vertices if (matrix @ v.co).z > 4.0]
    front = min((matrix @ v.co).y for v in upper)
    back = max((matrix @ v.co).y for v in upper)
    for vert in upper:
        point = matrix @ vert.co
        point.z = 4.89 - .75 * (point.y - front) / (back - front)
        vert.co = inverse @ point
    roof.materials.append(clay)
    bottom = set(range(len(roof.vertices))) - {v.index for v in upper}
    for face in roof.polygons:
        if not set(face.vertices).issubset(bottom):
            face.material_index = len(roof.materials) - 1
    roof.update()


def cutaway_objects(scene, *, interior=False):
    names = SHELL + INTERIOR if interior else SHELL
    visible = {
        obj for name in names for obj in scene.collection.children[name].all_objects
        if obj.type in {"MESH", "CURVE"} and obj.visible_get() and not obj.hide_render
    }
    clay = scene.objects["Hipped roof.001"].data.materials[0]
    objects = set()
    for obj in visible:
        if obj.name == "Upper roof.001":
            cover_rear_annex(obj, clay)
        elif obj.name == ANNEX_FLASHING:
            continue
        elif obj.name in AT_RIDGE:
            trim_at_ridge(obj)
        elif obj.name not in REAR_COVER and any(part in obj.name.lower() for part in OVERHEAD):
            continue
        objects.add(obj)
    return objects
