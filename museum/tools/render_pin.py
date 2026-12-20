"""Render the desk's enamel-headed map tack once, off the visitor's GPU.

blender -b -t 4 --factory-startup --python tools/render_pin.py
"""
from pathlib import Path
from math import cos, sin, tau, radians
import bpy

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.samples = 64
scene.cycles.use_denoising = True
scene.render.resolution_x = 256
scene.render.resolution_y = 256
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGBA'
scene.render.film_transparent = True
scene.view_settings.view_transform = 'AgX'
scene.view_settings.look = 'AgX - Medium High Contrast'
scene.world = bpy.data.worlds.new("Office bounce")
scene.world.color = (.23, .175, .125)


def material(name, color, metallic, roughness, coat=0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    surface = mat.node_tree.nodes.get('Principled BSDF').inputs
    surface["Base Color"].default_value = (*color, 1)
    surface["Metallic"].default_value = metallic
    surface["Specular IOR Level"].default_value = .11 if metallic < .5 else .5
    surface["Roughness"].default_value = roughness
    surface["Coat Weight"].default_value = coat
    surface["Coat Roughness"].default_value = .19
    return mat


def lathe(name, profile, mat):
    vertices, faces = [], []
    steps = 128
    for r, z in profile:
        vertices.extend((r*cos(i*tau/steps),r*sin(i*tau/steps),z) for i in range(steps))
    for ring in range(len(profile)-1):
        for i in range(steps):
            a = ring*steps+i
            b = ring*steps+(i+1)%steps
            faces.append((a,b,b+steps,a+steps))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], faces)
    for face in mesh.polygons:
        face.use_smooth = True
    item = bpy.data.objects.new(name,mesh)
    scene.collection.objects.link(item)
    item.data.materials.append(mat)


def light(name, position, color, energy, size, height):
    bpy.ops.object.light_add(type="AREA",location=position)
    lamp = bpy.context.object
    lamp.name = name
    lamp.data.color = color
    lamp.data.energy = energy
    lamp.data.shape = 'RECTANGLE'
    lamp.data.size = size
    lamp.data.size_y = height
    lamp.rotation_euler = (-lamp.location).to_track_quat('-Z','Y').to_euler()


brass = material("Satin brass",(.64,.38,.13),.9,.23)
bronze = material("Darkened edge",(.10,.044,.012),.78,.28)
cap = material("Orange enamel",(.88,.20,.008),.01,.44,.15)
ink = material("Inlaid cross",(.008,.004,.002),.0,.54)
lathe("Machined rim",[(.001,-.33),(.25,-.33),(.44,-.30),(.77,-.26),(.946,-.2),
      (.99,-.146),(1,-.084),(1,.03),(.98,.082),(.95,.12),(.9,.13),(.855,.117),
      (.84,.068),(.001,.063)],brass)
lathe("Collar",[(.001,-.51),(.23,-.51),(.29,-.47),(.33,-.36),(.56,-.29),(.001,-.25)],bronze)
lathe("Edge detail",[(.996,-.129),(1.006,-.122),(1.006,-.054),(.999,-.043)],bronze)
lathe("Glazed face",[(.001,.076),(.84,.076),(.875,.109),(.883,.135),
      (.85,.18),(.78,.209),(.54,.24),(.22,.25),(.001,.252)],cap)
# A single inlay avoids coincident surfaces at the centre.
r, d = .50, .079
outline = [(-d,-r),(d,-r),(d,-d),(r,-d),(r,d),(d,d),
           (d,r),(-d,r),(-d,d),(-r,d),(-r,-d),(-d,-d)]
mesh = bpy.data.meshes.new("Inlay")
mesh.from_pydata([(x,y,.26) for x,y in outline], [], [tuple(range(len(outline)))])
cross = bpy.data.objects.new("Inlay",mesh)
scene.collection.objects.link(cross)
mesh.materials.append(ink)
solid = cross.modifiers.new("Inlay thickness","SOLIDIFY")
solid.thickness = .04
bevel = cross.modifiers.new("Soft edge","BEVEL")
bevel.width = .01
bevel.segments = 3

light("Window",(-4,-2,5),(1,.91,.79),510,4,.9)
light("Sky",(-1,3,4),(.89,.94,1),260,4,2)
light("Wall",(4,-4,1),(1,.80,.56),150,1,4)
light("Reflection",(-3,-4,-2),(1,.9,.79),135,1,4)
bpy.ops.object.camera_add(location=(0,-6,6.6))
cam=bpy.context.object
cam.data.type="ORTHO"
cam.data.ortho_scale=2.12
cam.rotation_euler=(-cam.location).to_track_quat('-Z','Y').to_euler()
scene.camera=cam
scene.render.filepath=str(Path(__file__).resolve().parents[1]/'home/static/museum/rg/map-tack.png')
bpy.ops.render.render(write_still=True)
