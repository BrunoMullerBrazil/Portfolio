"""
Ferramentas de modelagem da câmera (Blender como módulo Python, `pip install bpy`).

Unidade: 1 = 1 cm. A frente da câmera olha para -Y e o eixo óptico é a reta
x = 0, z = 0. No glTF isso vira +Z para a frente e +Y para cima.
"""
import math

import bmesh
import bpy
from mathutils import Matrix, Vector

TAU = math.tau

# nome → (cor, rugosidade, metal): só para conferir aqui no Blender. No site cada
# nome vira um material próprio (src/materiais.js).
LOOK = {
    "corpo": ((0.028, 0.029, 0.031), 0.52, 0.35),
    "lente": ((0.018, 0.018, 0.020), 0.38, 0.45),
    "borracha": ((0.012, 0.012, 0.013), 0.86, 0.0),
    "miolo": ((0.006, 0.006, 0.007), 0.78, 0.0),
    "metal": ((0.62, 0.62, 0.64), 0.26, 1.0),
    "magnesio": ((0.30, 0.31, 0.33), 0.48, 0.9),
    "ouro": ((0.86, 0.62, 0.26), 0.28, 1.0),
    "placa": ((0.012, 0.045, 0.034), 0.46, 0.1),
    "chip": ((0.016, 0.016, 0.018), 0.42, 0.0),
    "solda": ((0.55, 0.56, 0.58), 0.34, 1.0),
    "kapton": ((0.70, 0.24, 0.03), 0.34, 0.0),
    "acento": ((0.95, 0.28, 0.03), 0.36, 0.2),
    "rec": ((0.62, 0.018, 0.012), 0.36, 0.0),
    "luz_rec": ((1.0, 0.05, 0.02), 0.3, 0.0),
    "tela": ((0.004, 0.004, 0.005), 0.09, 0.0),
    "sensor": ((0.05, 0.03, 0.08), 0.1, 0.6),
    "vidro": ((0.02, 0.02, 0.03), 0.02, 0.0),
    "iris": ((0.030, 0.030, 0.033), 0.36, 0.75),
    "cartao": ((0.020, 0.020, 0.022), 0.5, 0.0),
    "grafismo": ((0.85, 0.85, 0.83), 0.6, 0.0),
    "ceramica": ((0.32, 0.29, 0.27), 0.5, 0.0),
}


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def mat(name):
    m = bpy.data.materials.get(name)
    if m:
        return m
    c, r, mt = LOOK[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*c, 1)
    b.inputs["Roughness"].default_value = r
    b.inputs["Metallic"].default_value = mt
    return m


def finish(me, name, material, group, smooth=32):
    """malha → objeto com normais suaves, quebradas nos cantos vivos"""
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    if material:
        me.materials.clear()
        me.materials.append(mat(material))
    o["grupo"] = group
    sharpen(me, smooth)
    return o


def sharpen(me, angle=32):
    bm = bmesh.new()
    bm.from_mesh(me)
    lim = math.radians(angle)
    for f in bm.faces:
        f.smooth = True
    for e in bm.edges:
        e.smooth = not (len(e.link_faces) == 2 and e.calc_face_angle(0) > lim)
    bm.to_mesh(me)
    bm.free()


def lathe(name, pts, material, group, seg=96, close=True, smooth=32, arc=None):
    """torno em volta do eixo óptico. pts = [(raio, y)...]; close fecha o perfil"""
    bm = bmesh.new()
    a0, a1 = arc or (0, TAU)
    full = arc is None
    n = seg if full else seg + 1
    rings = []
    for r, y in pts:
        if r < 1e-5:
            rings.append([bm.verts.new((0, y, 0))])
            continue
        rings.append(
            [bm.verts.new((r * math.cos(a0 + (a1 - a0) * i / seg), y, r * math.sin(a0 + (a1 - a0) * i / seg))) for i in range(n)]
        )
    uv = bm.loops.layers.uv.new("UVMap")
    s = [0.0]
    for (r0, y0), (r1, y1) in zip(pts, pts[1:] + pts[:1]):
        s.append(s[-1] + math.hypot(r1 - r0, y1 - y0))
    pairs = [(rings[k], rings[k + 1], s[k], s[k + 1]) for k in range(len(rings) - 1)]
    if close:
        pairs.append((rings[-1], rings[0], s[-2], s[-1]))

    def face(vs, cs):
        f = bm.faces.new(vs)
        for l, c in zip(f.loops, cs):
            l[uv].uv = c

    for a, b, sa, sb in pairs:
        for i in range(seg):
            j = (i + 1) % n
            u0, u1 = i / seg, (i + 1) / seg
            if len(a) == 1 and len(b) == 1:
                continue
            if len(a) == 1:
                face((a[0], b[i], b[j]), (((u0 + u1) / 2, sa), (u0, sb), (u1, sb)))
            elif len(b) == 1:
                face((a[i], b[0], a[j]), ((u0, sa), ((u0 + u1) / 2, sb), (u1, sa)))
            else:
                face((a[i], b[i], b[j], a[j]), ((u0, sa), (u0, sb), (u1, sb), (u1, sa)))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    tira(me)
    return finish(me, name, material, group, smooth)


def tira(me):
    """marca as faces que já nascem com UV em tira (a sombra é a mesma na volta toda)"""
    a = me.attributes.new("tira", "BOOLEAN", "FACE")
    a.data.foreach_set("value", [True] * len(me.polygons))


def gear(name, y0, y1, r, depth, teeth, material, group, inner, duty=0.5, soft=0.18, smooth=24, chamfer=0.05):
    """anel com nervuras: o recartilhado da lente e dos botões giratórios"""
    bm = bmesh.new()
    prof = []  # (fração do dente, altura)
    s = soft
    prof = [(0.0, 0.0), (0.5 * (1 - duty) , 0.0), (0.5 * (1 - duty) + s * 0.5, 1.0), (1 - 0.5 * (1 - duty) - s * 0.5, 1.0), (1 - 0.5 * (1 - duty), 0.0)]
    ys = [(y0, -chamfer), (y0 + (chamfer if y1 > y0 else -chamfer), 0), (y1 - (chamfer if y1 > y0 else -chamfer), 0), (y1, -chamfer)]
    rings = []
    N = teeth * len(prof)
    for y, dr in ys:
        ring = []
        for t in range(teeth):
            for f, h in prof:
                a = TAU * (t + f) / teeth
                rr = r - depth + depth * h + dr
                ring.append(bm.verts.new((rr * math.cos(a), y, rr * math.sin(a))))
        rings.append(ring)
    uv = bm.loops.layers.uv.new("UVMap")
    P = len(prof)
    larg = TAU * r / teeth / 0.35  # a tira tem 0,35 cm: aqui um dente ocupa o que mede

    def face(vs, i, va, vb, volta=False):
        k = i % P
        u0, u1 = prof[k][0] * larg, (prof[k + 1][0] if k + 1 < P else 1.0) * larg
        f = bm.faces.new(vs)
        cs = ((u0, va), (u1, va), (u1, vb), (u0, vb)) if volta else ((u0, va), (u0, vb), (u1, vb), (u1, va))
        for l, c in zip(f.loops, cs):
            l[uv].uv = c

    cam = abs(r - depth - inner) + 0.05
    s = [cam]
    for (y_a, d_a), (y_b, d_b) in zip(ys, ys[1:]):
        s.append(s[-1] + math.hypot(y_b - y_a, d_b - d_a))
    for k, (a, b) in enumerate(zip(rings, rings[1:])):
        for i in range(N):
            j = (i + 1) % N
            face((a[i], b[i], b[j], a[j]), i, s[k], s[k + 1])
    # tampas até o raio interno
    for ring, y, v0, v1 in ((rings[0], ys[0][0], cam - 0.01, 0.0), (rings[-1], ys[-1][0], s[-1] + 0.05, s[-1] + 0.05 + cam)):
        inn = [bm.verts.new((inner * math.cos(math.atan2(v.co.z, v.co.x)), y, inner * math.sin(math.atan2(v.co.z, v.co.x)))) for v in ring]
        for i in range(N):
            j = (i + 1) % N
            face((ring[i], ring[j], inn[j], inn[i]), i, v0, v1, True)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    tira(me)
    return finish(me, name, material, group, smooth)


def round_poly(pts, n=6):
    """polígono com cantos arredondados. pts = [(x, y, raio)...] em ordem"""
    out = []
    m = len(pts)
    for i in range(m):
        p = Vector(pts[i][:2])
        r = pts[i][2]
        a = Vector(pts[i - 1][:2])
        b = Vector(pts[(i + 1) % m][:2])
        if r <= 0:
            out.append(tuple(p))
            continue
        u, v = (a - p).normalized(), (b - p).normalized()
        ang = math.acos(max(-1, min(1, u.dot(v))))
        d = r / math.tan(ang / 2)
        d = min(d, (a - p).length * 0.499, (b - p).length * 0.499)
        r = d * math.tan(ang / 2)
        c = p + (u + v).normalized() * (r / math.sin(ang / 2))
        s, e = p + u * d, p + v * d
        a0 = math.atan2(s.y - c.y, s.x - c.x)
        a1 = math.atan2(e.y - c.y, e.x - c.x)
        da = (a1 - a0 + math.pi) % TAU - math.pi
        k = max(2, int(n * abs(da) / (math.pi / 2) + 0.5))
        out += [(c.x + r * math.cos(a0 + da * t / k), c.y + r * math.sin(a0 + da * t / k)) for t in range(k + 1)]
    return out


def rrect(x0, y0, x1, y1, r, n=6):
    return round_poly([(x0, y0, r), (x1, y0, r), (x1, y1, r), (x0, y1, r)], n)


def circle(cx, cy, r, n=48):
    return [(cx + r * math.cos(TAU * i / n), cy + r * math.sin(TAU * i / n)) for i in range(n)]


AXES = {
    # contorno (u, v) + altura h → posição no mundo
    "y": lambda u, v, h: (u, h, v),  # contorno em XZ, extrusão na profundidade
    "z": lambda u, v, h: (u, v, h),  # contorno em XY, extrusão para cima
    "x": lambda u, v, h: (h, u, v),  # contorno em YZ, extrusão lateral
}


def prism(name, outline, h0, h1, material, group, axis="y", bevel=0.0, seg=2, holes=(), smooth=32):
    """extrusão de um contorno, com chanfro nas bordas e furos opcionais"""
    f = AXES[axis]
    bm = bmesh.new()

    def add(loop):
        vs = [bm.verts.new(f(u, v, h0)) for u, v in loop]
        return [bm.edges.new((vs[i], vs[(i + 1) % len(vs)])) for i in range(len(vs))]

    es = add(outline)
    for hole in holes:
        es += add(hole)
    if holes:
        r = bmesh.ops.triangle_fill(bm, use_beauty=True, use_dissolve=True, edges=es)
        faces = [g for g in r["geom"] if isinstance(g, bmesh.types.BMFace)]
    else:
        faces = [bm.faces.new([e.verts[0] for e in es])] if False else [bm.faces.new(_loop(es))]
    r = bmesh.ops.extrude_face_region(bm, geom=faces)
    vs = [g for g in r["geom"] if isinstance(g, bmesh.types.BMVert)]
    d = Vector(f(0, 0, h1)) - Vector(f(0, 0, h0))
    bmesh.ops.translate(bm, verts=vs, vec=d)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if bevel:
        ax = {"y": 1, "z": 2, "x": 0}[axis]
        rim = [e for e in bm.edges if abs(e.verts[0].co[ax] - e.verts[1].co[ax]) < 1e-6 and len(e.link_faces) == 2 and e.calc_face_angle(0) > 0.6]
        bmesh.ops.bevel(bm, geom=rim, offset=bevel, segments=seg, profile=0.5, affect="EDGES", clamp_overlap=True)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    return finish(me, name, material, group, smooth)


def _loop(edges):
    vs = [edges[0].verts[0]]
    cur = edges[0].verts[1]
    vs.append(cur)
    for e in edges[1:-1]:
        cur = e.other_vert(cur)
        vs.append(cur)
    return vs


def box(name, c, s, material, group, bevel=0.04, seg=2, rot=None):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, verts=bm.verts, vec=s)
    if bevel:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=seg, profile=0.5, affect="EDGES", clamp_overlap=True)
    if rot:
        bmesh.ops.rotate(bm, verts=bm.verts, matrix=rot)
    bmesh.ops.translate(bm, verts=bm.verts, vec=c)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    return finish(me, name, material, group)


def cyl(name, c, r, h, material, group, axis="z", seg=32, bevel=0.03, r2=None, bseg=2):
    """cilindro com base em c, subindo h no eixo (h pode ser negativo)"""
    f = AXES[axis]
    bm = bmesh.new()
    r2 = r if r2 is None else r2
    a = [bm.verts.new(f(r * math.cos(TAU * i / seg), r * math.sin(TAU * i / seg), 0)) for i in range(seg)]
    b = [bm.verts.new(f(r2 * math.cos(TAU * i / seg), r2 * math.sin(TAU * i / seg), h)) for i in range(seg)]
    bm.faces.new(a)
    top = bm.faces.new(b)
    for i in range(seg):
        j = (i + 1) % seg
        bm.faces.new((a[i], a[j], b[j], b[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if bevel:
        bmesh.ops.bevel(bm, geom=list(top.edges), offset=bevel, segments=bseg, profile=0.5, affect="EDGES", clamp_overlap=True)
    bmesh.ops.translate(bm, verts=bm.verts, vec=c)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    return finish(me, name, material, group)


def dome(name, c, r, sag, material, group, axis="y", seg=64, rings=14):
    """calota (superfície de vidro). sag > 0 estufa no sentido + do eixo"""
    f = AXES[axis]
    R = (r * r + sag * sag) / (2 * abs(sag))
    bm = bmesh.new()
    prev = None
    tip = bm.verts.new(f(0, 0, sag))
    for k in range(1, rings + 1):
        rr = r * k / rings
        h = math.copysign(math.sqrt(R * R - rr * rr) - (R - abs(sag)), sag)
        ring = [bm.verts.new(f(rr * math.cos(TAU * i / seg), rr * math.sin(TAU * i / seg), h)) for i in range(seg)]
        for i in range(seg):
            j = (i + 1) % seg
            if prev is None:
                bm.faces.new((tip, ring[i], ring[j]))
            else:
                bm.faces.new((prev[i], ring[i], ring[j], prev[j]))
        prev = ring
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh.ops.translate(bm, verts=bm.verts, vec=c)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    return finish(me, name, material, group, 180)


def cut(o, cutters, op="DIFFERENCE", keep=False, smooth=32, mat_from_cutter=False):
    """booleana exata, aplicada na hora"""
    if not isinstance(cutters, (list, tuple)):
        cutters = [cutters]
    for c in cutters:
        m = o.modifiers.new("b", "BOOLEAN")
        m.operation = op
        m.solver = "EXACT"
        m.object = c
        if mat_from_cutter:
            m.material_mode = "TRANSFER"
        apply(o)
        if not keep:
            bpy.data.objects.remove(c, do_unlink=True)
    # a peça cortada continua com um material só, o dela
    if not mat_from_cutter and len(o.data.materials):
        o.data.polygons.foreach_set("material_index", [0] * len(o.data.polygons))
        while len(o.data.materials) > 1:
            o.data.materials.pop(index=len(o.data.materials) - 1)
    clean(o, smooth)
    return o


def apply(o):
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
    o.modifiers.clear()
    old = o.data
    o.data = me
    if old.users == 0:
        bpy.data.meshes.remove(old)


def clean(o, smooth=32):
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0006)
    bmesh.ops.dissolve_degenerate(bm, dist=0.0006, edges=bm.edges)
    bm.to_mesh(o.data)
    bm.free()
    sharpen(o.data, smooth)


def bevel_mod(o, width=0.03, seg=2, angle=40, smooth=32):
    """chanfro por ângulo depois das booleanas: é o que pega luz na quina"""
    m = o.modifiers.new("bv", "BEVEL")
    m.width = width
    m.segments = seg
    m.limit_method = "ANGLE"
    m.angle_limit = math.radians(angle)
    m.use_clamp_overlap = True
    m.harden_normals = False
    apply(o)
    clean(o, smooth)
    return o


def move(o, v=(0, 0, 0), rot=None, pivot=(0, 0, 0)):
    M = Matrix.Translation(Vector(v))
    if rot is not None:
        P = Matrix.Translation(Vector(pivot))
        M = M @ P @ rot.to_4x4() @ P.inverted()
    o.data.transform(M)
    return o


def screw(name, c, r, group, axis="y", sign=-1, material="metal", depth=0.05):
    """parafuso com fenda em cruz, cabeça levemente estufada"""
    head = cyl(name, c, r, sign * depth, material, group, axis, seg=20, bevel=r * 0.25)
    f = AXES[axis]
    h = sign * depth
    for k in range(2):
        a = (r * 1.15, r * 0.24) if k == 0 else (r * 0.24, r * 1.15)
        w = f(a[0], a[1], depth * 0.9)
        q = Vector(c) + Vector(f(0, 0, h))
        c1 = box("_x", q, [abs(t) if abs(t) > 1e-6 else 0.01 for t in w], None, group, bevel=0)
        cut(head, c1)
    return head
