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


# ---------- material ----------
def hexlin(h):
    h = h.lstrip("#")
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


def mat_hex(name, hx, rough=0.6, **kw):
    return mat(name, hexlin(hx), rough, **kw)


def mat_emit(name, hx, strength=6):
    m = mat_hex(name, hx, 0.5)
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Emission Color"].default_value = (*hexlin(hx), 1)
    b.inputs["Emission Strength"].default_value = strength
    return m


def mat_parkett(name, a, b, scale=4.0):
    m = mat_hex(name, a, 0.35)
    nt = m.node_tree
    tc = nt.nodes.new("ShaderNodeTexCoord")
    br = nt.nodes.new("ShaderNodeTexBrick")
    br.offset = 0.5
    br.inputs["Color1"].default_value = (*hexlin(a), 1)
    br.inputs["Color2"].default_value = (*hexlin(b), 1)
    br.inputs["Mortar"].default_value = (*hexlin("3a2414"), 1)
    br.inputs["Scale"].default_value = scale
    br.inputs["Mortar Size"].default_value = 0.004
    br.inputs["Brick Width"].default_value = 1.2
    br.inputs["Row Height"].default_value = 0.18
    nt.links.new(tc.outputs["Object"], br.inputs["Vector"])
    nt.links.new(br.outputs["Color"], nt.nodes["Principled BSDF"].inputs["Base Color"])
    return m


def mat_schack(name):
    m = mat_hex(name, "ffffff", 0.2)
    nt = m.node_tree
    tc = nt.nodes.new("ShaderNodeTexCoord")
    ch = nt.nodes.new("ShaderNodeTexChecker")
    ch.inputs["Color1"].default_value = (0.85, 0.85, 0.83, 1)
    ch.inputs["Color2"].default_value = (0.02, 0.02, 0.02, 1)
    ch.inputs["Scale"].default_value = 3.3
    nt.links.new(tc.outputs["Object"], ch.inputs["Vector"])
    nt.links.new(ch.outputs["Color"], nt.nodes["Principled BSDF"].inputs["Base Color"])
    return m


def mat_matta(name, a, b, scale=9):
    m = mat_hex(name, a, 0.95)
    nt = m.node_tree
    tc = nt.nodes.new("ShaderNodeTexCoord")
    wv = nt.nodes.new("ShaderNodeTexWave"); wv.wave_type = "RINGS"
    wv.inputs["Scale"].default_value = scale
    wv.inputs["Distortion"].default_value = 6
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].color = (*hexlin(a), 1)
    ramp.color_ramp.elements[1].color = (*hexlin(b), 1)
    nt.links.new(tc.outputs["Generated"], wv.inputs["Vector"])
    nt.links.new(wv.outputs["Fac"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], nt.nodes["Principled BSDF"].inputs["Base Color"])
    return m


def mat_marmor(name):
    m = mat_hex(name, "e6e1d8", 0.25)
    nt = m.node_tree
    tc = nt.nodes.new("ShaderNodeTexCoord")
    wv = nt.nodes.new("ShaderNodeTexWave")
    wv.inputs["Scale"].default_value = 3; wv.inputs["Distortion"].default_value = 14
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].color = (*hexlin("8e8478"), 1)
    ramp.color_ramp.elements[0].position = 0.0
    ramp.color_ramp.elements[1].color = (*hexlin("ece7de"), 1)
    ramp.color_ramp.elements[1].position = 0.25
    nt.links.new(tc.outputs["Object"], wv.inputs["Vector"])
    nt.links.new(wv.outputs["Fac"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], nt.nodes["Principled BSDF"].inputs["Base Color"])
    return m


# ---------- enkla möbler ----------
C_MOB = None


def box(name, cx, cy, z0, sx, sy, sz, m, rot=0.0, coll=None):
    bpy.ops.mesh.primitive_cube_add(size=1)
    o = bpy.context.active_object
    o.name = name
    o.scale = (sx, sy, sz)
    o.rotation_euler.z = rot
    o.location = (cx, cy, z0 + sz / 2)
    o.data.materials.append(m)
    _move(o, coll)
    return o


def cyl(name, cx, cy, z0, r, h, m, coll=None, verts=24):
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=h, vertices=verts, location=(cx, cy, z0 + h / 2))
    o = bpy.context.active_object; o.name = name
    o.data.materials.append(m)
    _move(o, coll)
    return o


def sphere(name, cx, cy, cz, r, m, coll=None, scale=(1, 1, 1)):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=(cx, cy, cz), segments=24, ring_count=12)
    o = bpy.context.active_object; o.name = name; o.scale = scale
    o.data.materials.append(m)
    bpy.ops.object.shade_smooth()
    _move(o, coll)
    return o


def _move(o, coll):
    coll = coll or C_MOB
    for c in o.users_collection:
        c.objects.unlink(o)
    coll.objects.link(o)


def local(cx, cy, rot, dx, dy):
    c, s = math.cos(rot), math.sin(rot)
    return cx + dx * c - dy * s, cy + dx * s + dy * c


def skrivbord(cx, cy, rot, M, w=1.6, d=0.8, top="vit", lampa=False, stol=True):
    box("Skrivbord", cx, cy, 0.72, w, d, 0.03, M[top], rot)
    for sx in (-1, 1):
        x, y = local(cx, cy, rot, sx * (w / 2 - 0.05), 0)
        box("Skrivbordsben", x, y, 0, 0.05, d * 0.8, 0.72, M["stal"], rot)
    x, y = local(cx, cy, rot, 0, d * 0.25)
    box("Skärm", x, y, 0.78, 0.6, 0.03, 0.36, M["svart"], rot)
    if lampa:
        x, y = local(cx, cy, rot, -w / 2 + 0.25, d * 0.2)
        cyl("Bankirlampa fot", x, y, 0.75, 0.07, 0.02, M["massing"])
        cyl("Bankirlampa arm", x, y, 0.77, 0.012, 0.3, M["massing"], verts=8)
        o = cyl("Bankirlampa skärm", x, y, 1.03, 0.07, 0.28, M["gron_lampa"])
        o.rotation_euler = (0, math.pi / 2, rot)
        o.location.z = 1.07
    if stol:
        x, y = local(cx, cy, rot, 0, -d / 2 - 0.4)
        kontorsstol(x, y, rot, M)


def kontorsstol(cx, cy, rot, M):
    cyl("Stolsfot", cx, cy, 0, 0.3, 0.06, M["svart"])
    cyl("Stolspelare", cx, cy, 0.06, 0.03, 0.38, M["stal"])
    box("Stolssits", cx, cy, 0.44, 0.5, 0.5, 0.08, M["svart"], rot)
    x, y = local(cx, cy, rot, 0, -0.24)
    box("Stolsrygg", x, y, 0.58, 0.44, 0.04, 0.45, M["svart"], rot)


def stol(cx, cy, rot, M, m):
    box("Stol sits", cx, cy, 0.44, 0.44, 0.44, 0.05, m, rot)
    x, y = local(cx, cy, rot, 0, -0.2)
    box("Stol rygg", x, y, 0.49, 0.42, 0.05, 0.42, m, rot)
    for dx in (-0.18, 0.18):
        for dy in (-0.18, 0.18):
            x, y = local(cx, cy, rot, dx, dy)
            box("Stolsben", x, y, 0, 0.03, 0.03, 0.44, M["svart"], rot)


def soffa(cx, cy, rot, M, L=2.2, m=None):
    m = m or M["vit_tyg"]
    box("Soffa", cx, cy, 0.1, L, 0.9, 0.35, m, rot)
    x, y = local(cx, cy, rot, 0, -0.38)
    box("Soffrygg", x, y, 0.1, L, 0.2, 0.75, m, rot)
    for sx in (-1, 1):
        x, y = local(cx, cy, rot, sx * (L / 2 - 0.1), 0)
        box("Soffarm", x, y, 0.1, 0.2, 0.9, 0.55, m, rot)
    for i in range(3):
        x, y = local(cx, cy, rot, (i - 1) * L / 3.3, -0.2)
        sphere("Kudde", x, y, 0.62, 0.22, m, scale=(1, 0.45, 0.9))


def fatolj(cx, cy, rot, M, m):
    box("Fåtölj", cx, cy, 0.12, 0.8, 0.8, 0.3, m, rot)
    x, y = local(cx, cy, rot, 0, -0.33)
    box("Fåtöljrygg", x, y, 0.12, 0.8, 0.15, 0.7, m, rot)
    for sx in (-1, 1):
        x, y = local(cx, cy, rot, sx * 0.35, 0)
        box("Fåtöljarm", x, y, 0.12, 0.12, 0.8, 0.5, m, rot)


def vaxt(cx, cy, M, h=1.4):
    cyl("Kruka", cx, cy, 0, 0.2, 0.35, M["terrakotta"])
    cyl("Stam", cx, cy, 0.35, 0.025, h * 0.6, M["stam"], verts=8)
    sphere("Blad", cx, cy, 0.35 + h * 0.65, h * 0.3, M["blad"], scale=(1, 1, 1.2))


def matta(cx, cy, w, d, m, rot=0.0):
    box("Matta", cx, cy, 0.013, w, d, 0.012, m, rot)


def klotlampa(cx, cy, M, z=2.45, r=0.22):
    cyl("Lampsladd", cx, cy, z + r, 0.006, TAK - z - r, M["svart"], verts=6)
    sphere("Klotlampa", cx, cy, z, r, M["ljus"])


def langbord(cx, cy, rot, M, L, w, top, stolmat, n_per_sida):
    box("Bordsskiva", cx, cy, 0.72, L, w, 0.05, top, rot)
    for sx in (-1, 1):
        for sy in (-1, 1):
            x, y = local(cx, cy, rot, sx * (L / 2 - 0.15), sy * (w / 2 - 0.1))
            box("Bordsben", x, y, 0, 0.05, 0.05, 0.72, M["svart"], rot)
    for i in range(n_per_sida):
        dx = -L / 2 + (i + 0.5) * L / n_per_sida
        for side in (-1, 1):
            x, y = local(cx, cy, rot, dx, side * (w / 2 + 0.3))
            stol(x, y, rot + (0 if side < 0 else math.pi), M, stolmat)


def zone_xy(z, u, v):
    x0, y0, x1, y1 = z
    return x0 + (x1 - x0) * u, y0 + (y1 - y0) * v


def point_in_rect(p, z, pad=0.0):
    return z[0] - pad <= p[0] <= z[2] + pad and z[1] - pad <= p[1] <= z[3] + pad


def paint_walls(ob, zones, wall_mats, M):
    """Ger väggytor som vetter in mot ett zonrum det rummets väggfärg."""
    me = ob.data
    idx = {}
    for k, m in wall_mats.items():
        me.materials.append(m)
        idx[k] = len(me.materials) - 1
    for p in me.polygons:
        if abs(p.normal.z) > 0.2:
            continue
        c = ob.matrix_world @ p.center
        probe = (c.x + p.normal.x * 0.2, c.y + p.normal.y * 0.2)
        for k in wall_mats:
            if point_in_rect(probe, zones[k]):
                p.material_index = idx[k]
                break


def dorrblad(data, M, zones):
    """Halvöppna spegeldörrar i dörröppningar av rimlig bredd."""
    c = coll("Dörrar")
    n = 0
    for poly in data["doors"]:
        xs = [q[0] for q in poly]; ys = [q[1] for q in poly]
        w, h = max(xs) - min(xs), max(ys) - min(ys)
        L, T = max(w, h), min(w, h)
        if not (0.7 <= L <= 1.5 and 0.06 <= T <= 0.8):
            continue
        cx, cy = (max(xs) + min(xs)) / 2, (max(ys) + min(ys)) / 2
        horizontal = w >= h
        hinge = (min(xs), cy) if horizontal else (cx, min(ys))
        base = 0.0 if horizontal else math.pi / 2
        rot = base + math.radians(65)
        grey = point_in_rect((cx, cy), zones["309"], 0.6)
        m = M["dorr_gragron"] if grey else M["dorr_vit"]
        lx, ly = local(hinge[0], hinge[1], rot, L / 2, 0)
        box("Dörrblad", lx, ly, 0, L, 0.045, 2.1, m, rot, c)
        for k, (zz, hh) in enumerate(((0.25, 0.75), (1.15, 0.8))):
            px, py = local(hinge[0], hinge[1], rot, L / 2, 0.026)
            box("Dörrspegel", px, py, zz, L * 0.7, 0.01, hh, M["dorr_spegel_gragron"] if grey else M["dorr_spegel"], rot, c)
        n += 1
    return n


def build(json_path, plan_img=None):
    global C_MOB
    data = json.load(open(json_path))
    Z = data["zones"]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.unit_settings.system = "METRIC"

    M = dict(
        vagg=mat_hex("Vägg ljus", "ece8df", 0.85),
        snitt=mat("Väggsnitt", (0.3, 0.3, 0.31), 0.9),
        golv=mat_parkett("Golv ekparkett", "8a5a35", "a06c40"),
        golv309=mat_parkett("Golv ekparkett 309", "6e3f22", "8a5230"),
        lino=mat_hex("Golv linoleum", "b7ae98", 0.5),
        schack=mat_schack("Golv schackrutigt"),
        glas=mat("Fönsterglas", (0.75, 0.88, 0.95), 0.05, alpha=0.2),
        text=mat("Text", (0.08, 0.08, 0.09), 0.7),
        text_uthyrt=mat_hex("Text uthyrt", "b8862b", 0.4),
        mark=mat("Mark", (0.55, 0.56, 0.55), 0.95),
        vit=mat_hex("Vit laminat", "f1f1ee", 0.4),
        ek=mat_hex("Ek bordsskiva", "6b4b33", 0.45),
        marmorbord=mat_marmor("Marmor bord"),
        marmor=mat_marmor("Marmor eldstad"),
        svart=mat_hex("Svart", "1b1b1d", 0.5),
        stal=mat_hex("Stål", "9a9a9a", 0.3),
        massing=mat_hex("Mässing", "b08d48", 0.25),
        gron_lampa=mat_emit("Grön bankirlampa", "1f7a3a", 2.5),
        ljus=mat_emit("Lampljus", "fff1d6", 8),
        neon=mat_emit("Neon Matic Tribe", "ffcc55", 25),
        tv=mat_emit("Skärm blå", "3b6bff", 3),
        vit_tyg=mat_hex("Vitt tyg", "eeeae2", 0.9),
        rod_sammet=mat_hex("Röd sammet", "9c3b33", 0.8),
        beige_stol=mat_hex("Beige stol", "cdb79a", 0.8),
        terrakotta=mat_hex("Terrakotta", "a65a3a", 0.8),
        stam=mat_hex("Stam", "4a3626", 0.9),
        blad=mat_hex("Blad", "3d6b35", 0.8),
        oliv=mat_hex("Olivblad", "7d8f5a", 0.8),
        matta309=mat_matta("Matta 309", "8a3e2e", "d9c3a0"),
        matta318=mat_matta("Matta 318", "b98d76", "e9dccb", 12),
        matta315=mat_hex("Matta 315", "d2bf9f", 0.95),
        spegel=mat_hex("Spegel", "e8eef0", 0.02),
        guld=mat_hex("Förgylld ram", "b8923e", 0.3),
        dorr_gragron=mat_hex("Dörr grågrön", "8d988a", 0.5),
        dorr_spegel_gragron=mat_hex("Dörrspegel grågrön", "7f8a7c", 0.5),
        dorr_vit=mat_hex("Dörr vit", "eeece6", 0.5),
        dorr_spegel=mat_hex("Dörrspegel vit", "e2dfd7", 0.5),
        flipper=mat_hex("Flipper skåp", "1e2c6b", 0.4),
        flipperljus=mat_emit("Flipper ljus", "ff5a3c", 6),
        forstarkare=mat_hex("Marshall", "151515", 0.6),
    )
    M["spegel"].node_tree.nodes["Principled BSDF"].inputs["Metallic"].default_value = 1.0
    W = dict(  # väggfärger per rum, från Christers foton
        r313=mat_hex("Vägg kök", "e7e0d0", 0.8),
        r315=mat_hex("Vägg köket beige", "d9cdb5", 0.85),
        r312=mat_hex("Vägg grågrön hall", "7f8a7d", 0.85),
        r309=mat_hex("Vägg 309 grågrön ljus", "aeb4a6", 0.85),
        r318=mat_hex("Vägg 318 ljusgrå", "d6d3cb", 0.85),
        r324=mat_hex("Vägg ljusgul 324", "ead9a2", 0.85),
        r325=mat_hex("Vägg ljusgul 325", "ead9a2", 0.85),
        r317=mat_hex("Vägg badrum", "f2efe8", 0.5),
    )

    c_bygg = coll("Byggnad")
    c_golv = coll("Golv per rum")
    c_txt = coll("Rumsnummer")
    C_MOB = coll("Möbler och detaljer")

    walls = prism("Väggar", data["walls"], 0, TAK, [M["vagg"]], M["snitt"], c_bygg)
    paint_walls(walls, Z, {k[1:]: v for k, v in W.items()}, M)
    prism("Fönsterbröstning", data["windows"], 0, BROSTNING, [M["vagg"]], None, c_bygg)
    prism("Fönsteröverstycke", data["windows"], FONSTER_OVERKANT, TAK, [M["vagg"]], M["snitt"], c_bygg)
    prism("Fönsterglas", data["windows"], BROSTNING, FONSTER_OVERKANT, [M["glas"]], None, c_bygg)
    prism("Dörröverstycke", data["doors"], DORR_OVERKANT, TAK, [M["vagg"]], M["snitt"], c_bygg)
    prism("Golv", data["footprint"], -0.15, 0, [M["golv"]], None, c_bygg)
    prism("Mark", [[[-60, -40], [60, -40], [60, 40], [-60, 40]]], -0.4, -0.16, [M["mark"]], None, c_bygg)

    floors = {"309": M["golv309"], "324": M["lino"], "325": M["lino"]}
    for r in data["rooms"]:
        if r["num"] in floors and r["floor"]:
            prism(f"Golv {r['num']}", r["floor"], 0, 0.008, [floors[r["num"]]], None, c_golv)
    x0, y0, x1, y1 = Z["317"]
    prism("Golv 317 badrum", [[[x0, y0], [x1, y0], [x1, y1], [x0, y1]]], 0, 0.008, [M["schack"]], None, c_golv)

    for r in data["rooms"]:
        pos = r["pos"]
        if r["num"] in Z:
            zz = Z[r["num"]]
            pos = ((zz[0] + zz[2]) / 2, (zz[1] + zz[3]) / 2)
        if r["num"] == "—":
            body, nm = r["name"], f"Text {r['name']}"
        else:
            body = r["num"] + ("\n" + r["name"] if r["name"] else "")
            nm = f"Text {r['num']}"
        size = 0.42 if r["rented"] else 0.3
        text(nm, body, pos, size, M["text_uthyrt"] if r["rented"] else M["text"], c_txt, z=0.04)

    dorrblad(data, M, Z)

    # --- 309 Salong / Grevinnans kammare: ekparkett, matta, bankirlampor, röda fåtöljer
    z = Z["309"]
    matta(*zone_xy(z, 0.45, 0.5), 3.4, 2.6, M["matta309"])
    skrivbord(*zone_xy(z, 0.35, 0.52), 0, M, top="ek", lampa=True)
    skrivbord(*zone_xy(z, 0.35, 0.52 + 0.17), math.pi, M, top="ek", lampa=True)
    skrivbord(*zone_xy(z, 0.68, 0.6), math.pi / 2, M, top="ek", lampa=True)
    fatolj(*zone_xy(z, 0.82, 0.16), math.radians(200), M, M["rod_sammet"])
    fatolj(*zone_xy(z, 0.6, 0.12), math.radians(160), M, M["rod_sammet"])
    cyl("Rökbord", *zone_xy(z, 0.71, 0.17), 0, 0.3, 0.55, M["massing"])
    vaxt(*zone_xy(z, 0.1, 0.12), M, 1.7)
    vaxt(*zone_xy(z, 0.93, 0.85), M, 1.3)

    # --- 318: öppen spis med marmoromfattning, stor spegel, matta, skrivbord
    fx, fy = data["points"]["eldstad318"]
    box("Eldstad marmor", fx + 0.2, fy, 0, 0.4, 1.6, 1.2, M["marmor"])
    box("Eldstad öppning", fx + 0.41, fy, 0.1, 0.02, 0.8, 0.7, M["svart"])
    box("Eldstad hylla", fx + 0.25, fy, 1.2, 0.5, 1.8, 0.06, M["marmor"])
    box("Spegel ram", fx + 0.03, fy, 1.3, 0.06, 1.4, 1.75, M["guld"])
    box("Spegel", fx + 0.065, fy, 1.38, 0.02, 1.25, 1.6, M["spegel"])
    z = Z["318"]
    matta(*zone_xy(z, 0.5, 0.5), 5.0, 3.6, M["matta318"])
    for u, v, r_ in ((0.45, 0.72, math.pi), (0.68, 0.72, math.pi), (0.45, 0.28, 0), (0.68, 0.28, 0), (0.88, 0.5, math.pi / 2)):
        skrivbord(*zone_xy(z, u, v), r_, M, top="vit")
    vaxt(*zone_xy(z, 0.95, 0.08), M, 1.5)

    # --- 324 och 325 (Matic Tribe och Pixpax): linoleum, ljusgula väggar
    z = Z["324"]
    skrivbord(*zone_xy(z, 0.6, 0.25), 0, M, w=1.4)
    soffa(*zone_xy(z, 0.2, 0.6), -math.pi / 2, M, L=1.8, m=M["beige_stol"])
    z = Z["325"]
    skrivbord(*zone_xy(z, 0.4, 0.25), 0, M, w=1.4)
    soffa(*zone_xy(z, 0.8, 0.6), math.pi / 2, M, L=1.8, m=M["vit_tyg"])
    cyl("Runt bord", *zone_xy(z, 0.5, 0.62), 0, 0.3, 0.5, M["vit"])

    # --- 312 hallen vid första entrén: grågröna väggar, vita soffor, äggstol, klotlampor, olivträd
    z = Z["312"]
    soffa(*zone_xy(z, 0.55, 0.7), math.pi, M, L=2.4)
    soffa(*zone_xy(z, 0.55, 0.3), 0, M, L=2.4)
    box("Soffbord", *zone_xy(z, 0.55, 0.5), 0, 1.2, 0.6, 0.4, M["ek"])
    sphere("Äggstol", *zone_xy(z, 0.86, 0.5), 0.75, 0.55, M["vit_tyg"], scale=(1, 1, 1.25))
    cyl("Äggstol fot", *zone_xy(z, 0.86, 0.5), 0, 0.3, 0.08, M["stal"])
    for u in (0.4, 0.55, 0.7):
        klotlampa(*zone_xy(z, u, 0.5), M)
    vaxt(*zone_xy(z, 0.3, 0.8), {**M, "blad": M["oliv"]}, 1.8)
    box("Byrå", *zone_xy(z, 0.15, 0.2), 0, 1.2, 0.45, 0.8, M["ek"])

    # --- 315 "köket" (konferensrummet): långt marmorbord, beige stolar, Marshall-förstärkare
    z = Z["315"]
    matta(*zone_xy(z, 0.5, 0.6), 2.6, 4.2, M["matta315"])
    langbord(*zone_xy(z, 0.5, 0.6), math.pi / 2, M, 3.2, 1.0, M["marmorbord"], M["beige_stol"], 4)
    box("Marshall", *zone_xy(z, 0.12, 0.93), 0, 0.7, 0.35, 1.2, M["forstarkare"])
    for v in (0.45, 0.75):
        klotlampa(*zone_xy(z, 0.5, v), M, z=2.2, r=0.25)
    vaxt(*zone_xy(z, 0.85, 0.94), M, 1.6)

    # --- 313 pentry/köket med den lysande Matic Tribe-skylten
    z = Z["313"]
    x0, y0, x1, y1 = z
    box("Köksbänk", x0 + 0.35, (y0 + y1) / 2, 0, 0.62, (y1 - y0) * 0.8, 0.9, M["vit"])
    box("Bänkskiva", x0 + 0.35, (y0 + y1) / 2, 0.9, 0.64, (y1 - y0) * 0.8, 0.04, M["ek"])
    box("Överskåp", x0 + 0.2, (y0 + y1) / 2, 1.5, 0.35, (y1 - y0) * 0.8, 0.7, M["vit"])
    box("Kylskåp", x0 + 0.35, y0 + 0.4, 0, 0.62, 0.62, 1.85, M["stal"])
    t = text("Neon Matic Tribe", "matic tribe", (x1 - 0.06, (y0 + y1) / 2), 0.35, M["neon"], C_MOB, z=1.7)
    t.rotation_euler = (math.pi / 2, 0, math.pi / 2)
    box("Bord kök", *zone_xy(z, 0.62, 0.5), 0.72, 1.4, 0.8, 0.04, M["ek"])

    # --- 302 andra entrén: flipperspelet
    z = Z["302"]
    fx, fy = zone_xy(z, 0.35, 0.85)
    box("Flipper bord", fx, fy, 0.75, 0.7, 1.3, 0.25, M["flipper"], math.pi)
    box("Flipper ben", fx, fy, 0, 0.6, 1.1, 0.75, M["svart"])
    box("Flipper huvud", fx, fy + 0.6, 1.0, 0.7, 0.2, 0.8, M["flipper"])
    box("Flipper skärm", fx, fy + 0.49, 1.2, 0.6, 0.02, 0.5, M["flipperljus"])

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
        p.location = (data["img_offset"][0], data["img_offset"][1], -0.17)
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
    def inne(name, z, u0, v0, u1, v1, lens=16):
        x0, y0 = zone_xy(Z[z], u0, v0); x1, y1 = zone_xy(Z[z], u1, v1)
        cam(name, (x0, y0, 1.6), (x1, y1, 1.15), lens)
    cam("Kamera översikt", (24, -36, 30), (0, -1, 0), 28)
    cam("Kamera ovanifrån", (0, 0, 80), (0, 0, 0), ortho=62)
    cam("Kamera uthyrda rum", (7, -24, 24), (7, -7, 0), 26)
    cam("Kamera mitten", (9, -20, 16), (8, -3, 0), 24)
    inne("Kamera rum 309", "309", 0.1, 0.92, 0.9, 0.15)
    inne("Kamera rum 318", "318", 0.95, 0.85, 0.0, 0.45)
    inne("Kamera hallen 312", "312", 0.05, 0.5, 1.0, 0.5, 18)
    inne("Kamera köket 315", "315", 0.5, 0.05, 0.5, 1.0, 16)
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
            if os.environ["RENDER"] != "all" and name.replace("Kamera ", "") not in os.environ["RENDER"].split(","):
                continue
            bpy.context.scene.camera = c
            bpy.context.scene.render.filepath = os.path.join(out, name.replace("Kamera ", "").replace(" ", "_") + ".png")
            bpy.ops.render.render(write_still=True)
        bpy.context.scene.camera = cams["Kamera översikt"]
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out, "plan3_nh14.blend"))
