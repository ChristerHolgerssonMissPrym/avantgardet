"""Bygger en 3D-modell av plan 3, Norra Hamngatan 14 (Nordstaden 11:1), i Blender.

Körs så här (Blender 4.x):
    blender --background --python bygg_plan3.py -- plan3.json planritning.jpg ut_mapp/
eller i Blenders Scripting-flik (ändra sökvägarna längst ner).

plan3.json tas fram av extract.py + export.py ur planritningen (33,1 px per meter).
"""
import bpy, bmesh, json, math, os, sys
from mathutils import Vector

TAK = 3.2          # takhöjd (m)
BROSTNING = 0.8    # fönsterbröstning
FONSTER_OVERKANT = 2.5
DORR_OVERKANT = 2.2


def mat(name, rgb, rough=0.6, alpha=1.0, transmission=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*rgb, 1)
    b.inputs["Roughness"].default_value = rough
    if transmission:
        b.inputs["Transmission Weight"].default_value = transmission
        b.inputs["IOR"].default_value = 1.45
    if alpha < 1:
        b.inputs["Alpha"].default_value = alpha
    m.diffuse_color = (*rgb, alpha)
    return m


def prism(name, polys, z0, z1, materials, top_mat=None, collection=None):
    """Extruderar 2D-polygoner (ytterkonturer och hål) mellan z0 och z1."""
    if not polys:
        return None
    cu = bpy.data.curves.new(name, "CURVE")
    cu.dimensions = "2D"
    cu.fill_mode = "BOTH"
    cu.extrude = (z1 - z0) / 2
    for p in polys:
        sp = cu.splines.new("POLY")
        sp.points.add(len(p) - 1)
        for i, (x, y) in enumerate(p):
            sp.points[i].co = (x, y, 0, 1)
        sp.use_cyclic_u = True
    tmp = bpy.data.objects.new(name + "_kurva", cu)
    bpy.context.scene.collection.objects.link(tmp)
    tmp.location.z = (z0 + z1) / 2
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(tmp.evaluated_get(dg))
    bpy.data.objects.remove(tmp)
    bpy.data.curves.remove(cu)
    ob = bpy.data.objects.new(name, me)
    (collection or bpy.context.scene.collection).objects.link(ob)
    ob.location.z = (z0 + z1) / 2
    bm = bmesh.new(); bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.002)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    half = (z1 - z0) / 2
    for m in materials:
        me.materials.append(m)
    if top_mat:
        me.materials.append(top_mat)
        for f in bm.faces:
            if abs(f.normal.z) > 0.9 and f.calc_center_median().z > half * 0.9:
                f.material_index = len(materials)
    bm.to_mesh(me); bm.free()
    return ob


def text(name, body, pos, size, material, collection, z=0.03):
    cu = bpy.data.curves.new(name, "FONT")
    cu.body = body
    cu.size = size
    cu.align_x = "CENTER"
    cu.align_y = "CENTER"
    cu.extrude = 0.004
    ob = bpy.data.objects.new(name, cu)
    ob.location = (pos[0], pos[1], z)
    ob.data.materials.append(material)
    collection.objects.link(ob)
    return ob


def coll(name):
    c = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(c)
    return c


def look_at(ob, target):
    d = Vector(target) - ob.location
    ob.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()


def build(json_path, plan_img=None):
    data = json.load(open(json_path))
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.unit_settings.system = "METRIC"

    M = dict(
        vagg=mat("Vägg", (0.93, 0.92, 0.89), 0.8),
        snitt=mat("Väggsnitt", (0.16, 0.16, 0.17), 0.9),
        golv=mat("Golv ek", (0.62, 0.48, 0.34), 0.5),
        uthyrt=mat("Uthyrt rum", (0.85, 0.62, 0.22), 0.45),
        glas=mat("Fönsterglas", (0.75, 0.88, 0.95), 0.05, alpha=0.2),
        karm=mat("Fönsterkarm", (0.97, 0.97, 0.97), 0.4),
        text=mat("Text", (0.08, 0.08, 0.09), 0.7),
        text_uthyrt=mat("Text uthyrt", (0.35, 0.18, 0.02), 0.7),
        mark=mat("Mark", (0.55, 0.56, 0.55), 0.95),
    )

    c_bygg = coll("Byggnad")
    c_rum = coll("Rum uthyrda")
    c_txt = coll("Rumsnummer")

    prism("Väggar", data["walls"], 0, TAK, [M["vagg"]], M["snitt"], c_bygg)
    prism("Fönsterbröstning", data["windows"], 0, BROSTNING, [M["vagg"]], None, c_bygg)
    prism("Fönsteröverstycke", data["windows"], FONSTER_OVERKANT, TAK, [M["vagg"]], M["snitt"], c_bygg)
    g = prism("Fönsterglas", data["windows"], BROSTNING, FONSTER_OVERKANT, [M["glas"]], None, c_bygg)
    g.scale = (1, 1, 1)
    prism("Dörröverstycke", data["doors"], DORR_OVERKANT, TAK, [M["vagg"]], M["snitt"], c_bygg)
    prism("Golv", data["footprint"], -0.15, 0, [M["golv"]], None, c_bygg)
    prism("Mark", [[[-60, -40], [60, -40], [60, 40], [-60, 40]]], -0.4, -0.16, [M["mark"]], None, c_bygg)

    for r in data["rooms"]:
        if r["rented"] and r["floor"]:
            prism(f"Rum {r['num']}", r["floor"], 0, 0.012, [M["uthyrt"]], None, c_rum)
        if r["num"] == "—":
            body, nm = r["name"], f"Text {r['name']}"
        else:
            body = r["num"] + ("\n" + r["name"] if r["name"] else "")
            nm = f"Text {r['num']}"
        pos = r["pos"]
        if r["rented"] and r["floor"]:  # mitt i rummet
            xs = [p[0] for poly in r["floor"] for p in poly]
            ys = [p[1] for poly in r["floor"] for p in poly]
            pos = ((min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2)
        size = 0.42 if r["rented"] else 0.3
        text(nm, body, pos, size, M["text_uthyrt"] if r["rented"] else M["text"], c_txt)

    # Planritningen som referens under modellen (syns inte i rendering)
    if plan_img and os.path.exists(plan_img):
        img = bpy.data.images.load(plan_img)
        img.pack()
        S = data["px_per_m"]
        w, h = img.size[0] / S, img.size[1] / S
        bpy.ops.mesh.primitive_plane_add(size=1)
        p = bpy.context.active_object
        p.name = "Planritning (referens)"
        p.scale = (w, h, 1)
        p.location = (data.get("img_offset", [0, 0])[0], data.get("img_offset", [0, 0])[1], -0.17)
        pm = bpy.data.materials.new("Planritning")
        pm.use_nodes = True
        tex = pm.node_tree.nodes.new("ShaderNodeTexImage"); tex.image = img
        pm.node_tree.links.new(tex.outputs["Color"], pm.node_tree.nodes["Principled BSDF"].inputs["Base Color"])
        p.data.materials.append(pm)
        p.hide_render = True
        p.hide_set(True)

    # Ljus och värld
    sun = bpy.data.objects.new("Sol", bpy.data.lights.new("Sol", "SUN"))
    sun.data.energy = 3.0
    sun.data.angle = math.radians(3)
    sun.rotation_euler = (math.radians(38), math.radians(8), math.radians(-35))
    sc.collection.objects.link(sun)
    w = bpy.data.worlds.new("Himmel"); sc.world = w
    w.use_nodes = True
    w.node_tree.nodes["Background"].inputs["Color"].default_value = (0.78, 0.84, 0.92, 1)
    w.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.9

    # Kameror
    cams = {}
    def cam(name, loc, target, lens=35, ortho=None):
        c = bpy.data.objects.new(name, bpy.data.cameras.new(name))
        c.location = loc
        look_at(c, target)
        c.data.lens = lens
        c.data.clip_end = 500
        if ortho:
            c.data.type = "ORTHO"; c.data.ortho_scale = ortho
        sc.collection.objects.link(c)
        cams[name] = c
        return c
    cam("Kamera översikt", (24, -36, 30), (0, -1, 0), 28)
    cam("Kamera ovanifrån", (0, 0, 80), (0, 0, 0), ortho=62)
    cam("Kamera uthyrda rum", (7, -24, 24), (7, -7, 0), 26)
    cam("Kamera rum 309", (16.1, -7.9, 1.65), (20.5, -12.3, 1.1), 16)
    sc.camera = cams["Kamera översikt"]

    sc.render.engine = "CYCLES"
    sc.cycles.samples = 48
    sc.cycles.use_denoising = True
    sc.render.resolution_x, sc.render.resolution_y = 1600, 900
    sc.render.resolution_percentage = int(os.environ.get("PCT", "100"))
    sc.cycles.samples = int(os.environ.get("SAMPLES", "48"))
    sc.view_settings.view_transform = "AgX"
    return cams


if __name__ == "__main__":
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    here = os.path.dirname(os.path.abspath(__file__))
    js = argv[0] if len(argv) > 0 else os.path.join(here, "plan3.json")
    img = argv[1] if len(argv) > 1 else os.path.join(here, "planritning.jpg")
    out = argv[2] if len(argv) > 2 else here
    cams = build(js, img)
    os.makedirs(out, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out, "plan3_nh14.blend"))
    if os.environ.get("RENDER"):
        for name, c in cams.items():
            if os.environ["RENDER"] != "all" and name not in os.environ["RENDER"]:
                continue
            bpy.context.scene.camera = c
            bpy.context.scene.render.filepath = os.path.join(out, name.replace("Kamera ", "").replace(" ", "_") + ".png")
            bpy.ops.render.render(write_still=True)
        bpy.context.scene.camera = cams["Kamera översikt"]
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out, "plan3_nh14.blend"))
