"""Builds the camp models. Run from the repository root:

/Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup --python models/build_camp.py

Each named object is placed by the website. Units are metres, and every object stands on the ground.
"""

import math
import random
from pathlib import Path

import bmesh
import bpy
from mathutils import Matrix, Vector

OUTPUT = Path(__file__).resolve().parents[1] / "web/public/models/camp.glb"
random.seed(8)
bpy.ops.wm.read_factory_settings(use_empty=True)


def material(name, colour, roughness=0.75, metallic=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    shader = m.node_tree.nodes["Principled BSDF"]
    shader.inputs["Base Color"].default_value = (*colour, 1)
    shader.inputs["Roughness"].default_value = roughness
    shader.inputs["Metallic"].default_value = metallic
    m.use_backface_culling = False
    return m


FABRIC = material("fabric", (0.90, 0.42, 0.03))
FABRIC_DARK = material("fabric-dark", (0.45, 0.10, 0.03))
SKIRT = material("skirt", (0.55, 0.52, 0.45), 0.9)
POLE = material("pole", (0.75, 0.77, 0.8), 0.35, 0.8)
ROPE = material("rope", (0.8, 0.8, 0.76), 0.9)
STONE = material("stone", (0.22, 0.20, 0.18), 0.95)
SUIT = material("suit", (0.72, 0.05, 0.03), 0.7)
DARK = material("dark", (0.03, 0.035, 0.05), 0.6)
FLAGS = [
    material(f"flag-{n}", c, 0.85)
    for n, c in {
        "blue": (0.03, 0.12, 0.55), "white": (0.85, 0.85, 0.82), "red": (0.65, 0.03, 0.03),
        "green": (0.03, 0.32, 0.10), "yellow": (0.88, 0.58, 0.03),
    }.items()
]


class Builder:
    """Collects simple shapes into one object with several materials."""

    def __init__(self, name):
        self.name, self.bm, self.materials = name, bmesh.new(), []

    def slot(self, m):
        if m not in self.materials:
            self.materials.append(m)
        return self.materials.index(m)

    def face(self, points, m, smooth=False):
        f = self.bm.faces.new([self.bm.verts.new(p) for p in points])
        f.material_index, f.smooth = self.slot(m), smooth

    def grid(self, rows, m, smooth=True, pick=None):
        """A surface through rows of points. pick(i, j) can choose another material."""
        vs = [[self.bm.verts.new(p) for p in row] for row in rows]
        for i in range(len(vs) - 1):
            for j in range(len(vs[0]) - 1):
                corners = [vs[i][j], vs[i][j + 1], vs[i + 1][j + 1], vs[i + 1][j]]
                f = self.bm.faces.new(corners)
                f.material_index, f.smooth = self.slot(pick(i, j) if pick else m), smooth

    def tube(self, points, radius, m, sides=5):
        points = [Vector(p) for p in points]
        rows = []
        for i, p in enumerate(points):
            along = (points[min(i + 1, len(points) - 1)] - points[max(i - 1, 0)]).normalized()
            side = along.cross(Vector((0, 0, 1)))
            side = side.normalized() if side.length > 1e-3 else Vector((1, 0, 0))
            up = side.cross(along)
            ring = [2 * math.pi * k / sides for k in range(sides + 1)]
            rows.append([p + (side * math.cos(a) + up * math.sin(a)) * radius for a in ring])
        self.grid(rows, m)

    def ball(self, centre, scale, m, segments=8):
        before = set(self.bm.faces)
        matrix = Matrix.Translation(centre) @ Matrix.Diagonal((*scale, 1))
        bmesh.ops.create_uvsphere(self.bm, u_segments=segments, v_segments=6, radius=1, matrix=matrix)
        for f in set(self.bm.faces) - before:
            f.material_index, f.smooth = self.slot(m), True

    def finish(self):
        bmesh.ops.remove_doubles(self.bm, verts=self.bm.verts, dist=1e-4)
        bmesh.ops.recalc_face_normals(self.bm, faces=self.bm.faces)
        mesh = bpy.data.meshes.new(self.name)
        self.bm.to_mesh(mesh)
        for m in self.materials:
            mesh.materials.append(m)
        bpy.context.collection.objects.link(bpy.data.objects.new(self.name, mesh))


def dome_tent():
    """A geodesic expedition tent, about 3 m across, with a tunnel entrance and snow skirt."""
    b = Builder("tent")
    panels, rings = 24, 9

    def shell(a, h, grow=0.0):
        # Fabric sags between the six poles.
        sag = 0.055 * (1 - abs(math.cos(3 * a))) * math.sin(math.pi * min(h * 1.1, 1))
        radius = (1.55 + grow - sag) * math.cos(h * math.pi / 2) ** 0.72
        return Vector((radius * math.cos(a), radius * math.sin(a) * 0.9, 1.42 * math.sin(h * math.pi / 2) + grow))

    angles = [2 * math.pi * i / panels for i in range(panels + 1)]
    rows = [[shell(a, j / rings) for a in angles] for j in range(rings)] + [[Vector((0, 0, 1.42))] * (panels + 1)]
    b.grid(rows[:-1], FABRIC, pick=lambda i, j: FABRIC_DARK if i < 2 else FABRIC)
    for j in range(panels):
        b.face([rows[-2][j], rows[-2][j + 1], Vector((0, 0, 1.40))], FABRIC, True)
    for k in range(3):
        a = k * math.pi / 3
        half = [shell(a, t / 10, 0.02) for t in range(10)]
        other = [shell(a + math.pi, t / 10, 0.02) for t in range(10)]
        b.tube(half + [Vector((0, 0, 1.44))] + other[::-1], 0.022, POLE, 4)
    skirt = [[Vector((r * math.cos(a), r * math.sin(a) * 0.9, z)) for a in angles] for r, z in ((1.55, 0.05), (1.95, 0.0))]
    b.grid(skirt, SKIRT)
    arch = [math.pi * i / 10 for i in range(11)]
    tunnel = [[Vector((x, 0.62 * s * math.cos(a), 0.95 * s * math.sin(a))) for a in arch] for x, s in ((1.0, 1.0), (1.7, 0.95), (2.25, 0.8))]
    b.grid(tunnel, FABRIC_DARK)
    b.face(tunnel[-1], DARK)
    for i in range(6):
        a = math.pi / 6 + i * math.pi / 3
        b.tube([shell(a, 0.45), Vector((2.7 * math.cos(a), 2.5 * math.sin(a), 0))], 0.012, ROPE, 3)
    b.finish()


def mess_tent():
    """A long shared tent, about 7 m by 3.6 m, used at the big camps."""
    b = Builder("mess-tent")
    arch = [math.pi * i / 14 for i in range(15)]
    sections = 13
    rows = []
    for s in range(sections):
        x = -3.5 + 7 * s / (sections - 1)
        k = 1.0 if s % 3 == 0 else 0.965
        rows.append([Vector((x, 1.8 * k * math.cos(a), 2.2 * k * math.sin(a) ** 0.8)) for a in arch])
    b.grid(rows, FABRIC, pick=lambda i, j: FABRIC_DARK if j in (0, 13) else FABRIC)
    for row, sign in ((rows[0], -1), (rows[-1], 1)):
        b.face(row, FABRIC_DARK)
        x = row[0].x + sign * 0.02
        b.face([Vector((x, -0.45, 0)), Vector((x, 0.45, 0)), Vector((x, 0.4, 1.6)), Vector((x, -0.4, 1.6))], DARK)
    for s in range(0, sections, 3):
        b.tube([p * 1.0 + Vector((0, 0, 0.03)) for p in rows[s]], 0.03, POLE, 4)
        for side in (0, -1):
            top = rows[s][3 if side == 0 else -4]
            b.tube([top, Vector((top.x, 3.1 * (1 if side == 0 else -1), 0))], 0.014, ROPE, 3)
    b.finish()


def prayer_flags():
    """A stone cairn and mast with strings of flags in the traditional colour order."""
    b = Builder("prayer-flags")
    for _ in range(46):
        height = random.random() ** 1.4
        a, r = random.random() * 2 * math.pi, 0.95 * (1 - height) * random.random() ** 0.5
        size = 0.16 + 0.16 * random.random()
        b.ball((r * math.cos(a), r * math.sin(a), 0.1 + height * 1.05), (size, size * 0.8, size * 0.55), STONE, 6)
    b.tube([(0, 0, 0), (0, 0, 4.6)], 0.04, POLE)
    for line in range(5):
        a = line * 2 * math.pi / 5 + 0.3
        end = Vector((7.5 * math.cos(a), 7.5 * math.sin(a), 0.15))
        start = Vector((0, 0, 4.5))
        point = lambda t: start.lerp(end, t) - Vector((0, 0, 1.0 * math.sin(math.pi * t) * (1 - 0.4 * t)))
        b.tube([point(t / 12) for t in range(13)], 0.012, ROPE, 3)
        along = (end - start).normalized()
        across = Vector((-along.y, along.x, 0)).normalized()
        for i in range(19):
            t = 0.04 + i * 0.05
            p, q = point(t), point(t + 0.036)
            blow = across * (0.10 + 0.16 * random.random())
            drop = Vector((0, 0, -0.42))
            b.grid([[p, q], [p + drop * 0.5 + blow * 0.7, q + drop * 0.5 + blow * 0.5], [p + drop + blow, q + drop + blow * 1.4]], FLAGS[i % 5])
    b.finish()


def climber():
    """A climber in a down suit with a pack and ice axe, 1.8 m tall, walking towards +X."""
    b = Builder("climber")
    for side, stride in ((0.13, 0.28), (-0.13, -0.22)):
        b.tube([(0, side, 0.92), (stride * 0.7 + 0.06, side, 0.5), (stride, side, 0.1)], 0.105, SUIT, 7)
        b.ball((stride + 0.06, side, 0.07), (0.17, 0.08, 0.08), DARK)
    b.ball((0.03, 0, 1.2), (0.21, 0.25, 0.37), SUIT, 10)
    b.ball((0.1, 0, 1.68), (0.155, 0.145, 0.17), SUIT, 10)
    b.ball((0.19, 0, 1.67), (0.09, 0.105, 0.08), DARK)
    b.ball((-0.25, 0, 1.22), (0.15, 0.2, 0.33), DARK, 8)
    b.tube([(0.05, 0.25, 1.4), (0.25, 0.35, 1.15), (0.48, 0.3, 1.1)], 0.075, SUIT, 6)
    b.tube([(0.05, -0.25, 1.4), (0.02, -0.38, 1.1), (0.25, -0.38, 0.95)], 0.075, SUIT, 6)
    b.tube([(0.5, 0.3, 1.2), (0.56, 0.3, 0.02)], 0.018, POLE, 4)
    b.tube([(0.38, 0.3, 1.18), (0.63, 0.3, 1.2)], 0.02, POLE, 4)
    b.finish()


def supplies():
    """Duffel bags and oxygen bottles."""
    b = Builder("supplies")
    for i, (x, y, m) in enumerate([(0, 0, FLAGS[0]), (0.5, 0.45, SUIT), (0.1, 0.8, FLAGS[4]), (0.3, 0.4, SUIT)]):
        b.ball((x, y, 0.2 + (0.36 if i == 3 else 0)), (0.46, 0.22, 0.2), m, 10)
    for i in range(5):
        b.tube([(1.1, i * 0.18, 0), (1.1, i * 0.18, 0.55)], 0.07, FLAGS[4], 8)
        b.ball((1.1, i * 0.18, 0.55), (0.07, 0.07, 0.09), POLE)
    b.finish()


for build in (dome_tent, mess_tent, prayer_flags, climber, supplies):
    build()

for o in bpy.data.objects:
    print("MODEL", o.name, "triangles", sum(len(p.vertices) - 2 for p in o.data.polygons), "size", [round(v, 2) for v in o.dimensions])

OUTPUT.parent.mkdir(parents=True, exist_ok=True)
bpy.ops.export_scene.gltf(filepath=str(OUTPUT), export_format="GLB", export_texcoords=False, export_yup=True)

# A preview for checking by eye, only when asked for.
import sys

if "--preview" in sys.argv:
    from mathutils import Euler

    spots = {"tent": (0, 0), "mess-tent": (-1, 6), "prayer-flags": (8, 7), "climber": (3.4, -1.5), "supplies": (3.5, 1)}
    for name, (x, y) in spots.items():
        bpy.data.objects[name].location = (x, y, 0)
    bpy.ops.mesh.primitive_plane_add(size=200)
    bpy.context.object.data.materials.append(material("snow", (0.85, 0.88, 0.93), 0.8))
    world = bpy.data.worlds.new("w")
    bpy.context.scene.world = world
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = (0.35, 0.55, 0.9, 1)
    sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
    sun.data.energy, sun.rotation_euler = 4, Euler((0.9, 0.2, 0.8))
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    cam.location = (9, -13, 6)
    cam.rotation_euler = (Vector((2.5, 3, 0.8)) - cam.location).to_track_quat("-Z", "Y").to_euler()
    for o in (sun, cam):
        bpy.context.collection.objects.link(o)
    scene = bpy.context.scene
    scene.camera, scene.render.filepath = cam, sys.argv[-1]
    scene.render.resolution_x, scene.render.resolution_y = 1200, 700
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 32
    bpy.ops.render.render(write_still=True)
