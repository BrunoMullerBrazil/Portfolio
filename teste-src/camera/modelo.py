"""
A câmera do /teste, peça por peça. Roda com:

    python camera/modelo.py saida.blend

Corpo de cinema compacto (~126 × 73 mm) com uma 85 mm clara. As peças ficam em
grupos: cada grupo é um pedaço que se solta na vista explodida.
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(__file__))
import bpy
from mathutils import Matrix, Vector

from kit import *  # noqa: F401,F403

random.seed(7)
reset()

# corpo
X0, X1 = -7.7, 4.9
Z0, Z1 = -3.55, 3.7
ZT = 2.3  # onde a tampa encosta na carcaça
YF, YM, YB = 0.0, 1.95, 4.6


def decal(name, w, h, c, group, axis="y", sign=-1, roll=0.0):
    """plano com UV 0..1 para um letreiro; o site desenha o texto"""
    f = AXES[axis]
    bm = bmesh.new()
    cr, sr = math.cos(roll), math.sin(roll)
    vs = []
    # olhando para a face: u cresce para a direita de quem lê
    flip = {("y", -1): 1, ("y", 1): -1, ("z", 1): 1, ("z", -1): -1, ("x", 1): 1, ("x", -1): -1}[(axis, sign)]
    for u, v in ((0, 0), (1, 0), (1, 1), (0, 1)):
        x, y = (u - 0.5) * w, (v - 0.5) * h
        x, y = x * cr - y * sr, x * sr + y * cr
        vs.append((bm.verts.new(Vector(c) + Vector(f(x * flip, y, 0))), (u, v)))
    face = bm.faces.new([v for v, _ in vs])
    uv = bm.loops.layers.uv.new("UVMap")
    look = {v: t for v, t in vs}
    for l in face.loops:
        l[uv].uv = look[l.vert]
    bm.normal_update()
    want = Vector(f(0, 0, sign))
    if face.normal.dot(want) < 0:
        face.normal_flip()
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = finish(me, name, "grafismo", group, 180)
    o["decal"] = 1
    return o


def ring_decal(name, r, y0, y1, a0, a1, group, r1=None, seg=48, material="grafismo"):
    """faixa curva em volta da lente. a0→a1 em radianos, lida de fora"""
    r1 = r if r1 is None else r1
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new("UVMap")
    grid = []
    for i in range(seg + 1):
        t = i / seg
        a = a0 + (a1 - a0) * t
        ca, sa = math.cos(a), math.sin(a)
        grid.append((bm.verts.new((r * ca, y0, r * sa)), bm.verts.new((r1 * ca, y1, r1 * sa)), t))
    for (a, b, t0), (c, d, t1) in zip(grid, grid[1:]):
        f = bm.faces.new((a, c, d, b))
        look = {a: (t0, 0), c: (t1, 0), d: (t1, 1), b: (t0, 1)}
        for l in f.loops:
            l[uv].uv = look[l.vert]
    me = bpy.data.meshes.new(name)
    bm.normal_update()
    # normais para fora
    f0 = bm.faces[0] if hasattr(bm.faces, "ensure_lookup_table") and not bm.faces.ensure_lookup_table() else None
    c0 = f0.calc_center_median()
    out = Vector((c0.x, 0, c0.z)).normalized()
    if r1 != r:
        out = Vector((0, -1, 0))
    if f0.normal.dot(out) < 0:
        for f in bm.faces:
            f.normal_flip()
    bm.to_mesh(me)
    bm.free()
    o = finish(me, name, material, group, 180)
    o["decal"] = 1
    return o


# ───────────────────────── lente ─────────────────────────
def lente():
    g = "parasol"
    pts = [(4.24, -8.02), (4.40, -7.98), (4.46, -8.04), (4.50, -9.0), (4.80, -11.94), (4.80, -12.04), (4.74, -12.10), (4.66, -12.10)]
    # lado de dentro: degraus que matam reflexo
    y, r = -12.0, 4.60
    while y < -9.2:
        pts += [(r, y), (r - 0.045, y + 0.03), (r - 0.045, y + 0.15), (r, y + 0.18)]
        y += 0.18
        r -= 0.0185
    pts += [(4.30, -9.05), (4.24, -9.0)]
    lathe("parasol", pts, "lente", g, 128)
    lathe("parasol_filete", [(4.795, -11.62), (4.812, -11.60), (4.806, -11.54), (4.785, -11.54)], "miolo", g, 128)
    b = cyl("parasol_trava", (4.44, -8.62, 0), 0.24, 0.10, "miolo", g, "x", 28, 0.04)
    move(b, rot=Matrix.Rotation(math.radians(-90), 3, "Y"))
    ring_decal("d_parasol", 4.555, -9.30, -9.62, math.radians(90 + 4), math.radians(90 - 4), g, 4.587, 8)

    g = "frontal"
    pts = [(3.40, -7.30), (4.02, -7.30), (4.09, -7.33), (4.16, -7.43), (4.185, -8.30), (4.17, -8.36), (4.02, -8.40), (4.02, -8.72), (4.12, -8.77), (4.12, -8.98), (4.07, -9.05), (3.92, -9.05), (3.90, -9.03)]
    for k in range(7):  # rosca do filtro
        y = -8.97 + k * 0.052
        pts += [(3.84, y), (3.895, y + 0.026)]
    pts += [(3.83, -8.58), (3.47, -8.42), (3.45, -8.30), (3.42, -7.9)]
    lathe("frontal_tubo", pts, "lente", g, 128, smooth=24)
    ring_decal("d_nome", 3.80, -8.572, -8.434, math.radians(90 + 178), math.radians(90 - 178), g, 3.50, 128)
    dome("vidro_1", (0, -8.31, 0), 3.44, -0.60, "vidro", g, seg=72, rings=16)
    dome("vidro_1b", (0, -7.95, 0), 3.40, 0.22, "vidro", g, seg=64, rings=10)
    # tubo interno com nervuras
    pts, y, r = [(3.42, -7.92)], -7.9, 3.36
    while y < -7.32:
        pts += [(r, y), (r - 0.05, y + 0.02), (r - 0.05, y + 0.08), (r, y + 0.10)]
        y += 0.10
    pts += [(r, -7.30), (3.44, -7.30)]
    lathe("frontal_nervura", pts, "miolo", g, 96, close=False)

    g = "foco"
    lathe("foco_indice", [(3.54, -2.93), (3.86, -2.93), (3.885, -2.955), (3.885, -3.24), (3.865, -3.27), (3.54, -3.27)], "lente", g, 112)
    lathe("foco_acento", [(3.60, -3.275), (3.872, -3.280), (3.882, -3.29), (3.882, -3.375), (3.872, -3.385), (3.60, -3.39)], "acento", g, 112)
    lathe(
        "foco_tubo",
        [(3.42, -3.39), (3.88, -3.40), (3.93, -3.45), (4.03, -4.46), (4.03, -4.62), (3.98, -4.68), (3.92, -4.68), (3.92, -7.26), (3.88, -7.29), (3.44, -7.29)],
        "lente", g, 112)
    lathe("foco_borda_a", [(3.92, -4.72), (4.10, -4.73), (4.13, -4.76), (4.13, -4.98), (4.10, -5.0), (3.92, -5.0)], "lente", g, 112)
    gear("foco_nervuras", -5.02, -6.78, 4.185, 0.10, 108, "borracha", g, 3.94, duty=0.56, soft=0.16)
    lathe("foco_borda_b", [(3.92, -6.80), (4.12, -6.80), (4.15, -6.83), (4.15, -7.20), (4.12, -7.23), (3.92, -7.23)], "lente", g, 112)
    # chave AF/MF e botão de trava, um de cada lado
    base = box("chave_base", (4.0, -4.0, 0), (0.10, 0.86, 0.62), "miolo", g, 0.045, 3)
    box("chave_pino", (4.075, -3.82, 0), (0.12, 0.30, 0.40), "metal", g, 0.03, 2)
    b = cyl("trava_foco", (-3.95, -4.0, 0), 0.34, -0.13, "lente", g, "x", 36, 0.05)
    lathe("trava_aro", [(0.36, 0), (0.42, 0), (0.42, 0.06), (0.36, 0.06)], "miolo", g, 36)
    move(bpy.data.objects["trava_aro"], (-3.97, -4.0, 0), Matrix.Rotation(math.radians(90), 3, "Z"))
    ring_decal("d_distancia", 4.142, -4.765, -4.965, math.radians(90 + 62), math.radians(90 - 62), g, seg=64)
    ring_decal("d_indice", 3.892, -2.97, -3.23, math.radians(90 + 7), math.radians(90 - 7), g, seg=10)
    ring_decal("d_85", 3.985, -3.62, -4.30, math.radians(90 + 22), math.radians(90 - 22), g, 4.028, 24)
    # célula do segundo grupo
    lathe("foco_celula", [(3.50, -5.30), (3.50, -6.10), (3.05, -6.16), (2.90, -6.02), (2.72, -5.30)], "miolo", g, 96)
    dome("vidro_2", (0, -5.98, 0), 2.90, 0.34, "vidro", g, seg=64, rings=12)
    dome("vidro_2b", (0, -5.42, 0), 2.76, -0.12, "vidro", g, seg=64, rings=8)
    pts, y, r = [(3.44, -7.28)], -7.26, 3.38
    while y < -6.2:
        pts += [(r, y), (r - 0.06, y + 0.02), (r - 0.06, y + 0.09), (r - 0.012, y + 0.115)]
        y += 0.115
        r -= 0.030
    pts += [(3.05, -6.16)]
    lathe("foco_nervura", pts, "miolo", g, 96, close=False)

    g = "diafragma"
    gear("diaf_recartilha", -1.62, -2.18, 3.90, 0.075, 90, "lente", g, 3.54, duty=0.5, soft=0.2)
    lathe("diaf_anel", [(3.54, -2.185), (3.83, -2.185), (3.86, -2.21), (3.86, -2.86), (3.835, -2.895), (3.54, -2.895)], "lente", g, 112)
    ring_decal("d_diafragma", 3.868, -2.24, -2.84, math.radians(90 + 78), math.radians(90 - 78), g, seg=80)
    lathe("diaf_prato_a", [(3.40, -3.22), (3.40, -3.36), (2.16, -3.30), (2.14, -3.27), (2.16, -3.24)], "miolo", g, 96)
    lathe("diaf_prato_b", [(3.46, -2.98), (3.46, -3.06), (2.18, -3.06), (2.16, -3.03), (2.18, -3.0)], "miolo", g, 96)
    lathe("diaf_aro", [(3.48, -2.30), (3.48, -3.38), (3.38, -3.38), (3.38, -2.30)], "lente", g, 96)
    laminas(g)

    g = "baioneta"
    lathe("bai_metal", [(2.12, 0.42), (2.24, 0.42), (2.27, 0.39), (2.27, 0.02), (3.02, 0.02), (3.05, -0.01), (3.05, -0.25), (2.12, -0.26)], "metal", g, 112)
    for k in range(3):
        a = math.radians(90 + 120 * k)
        lathe("bai_unha", [(2.26, 0.14), (2.41, 0.14), (2.43, 0.16), (2.43, 0.25), (2.41, 0.27), (2.26, 0.27)], "metal", g, 20, arc=(a - 0.42, a + 0.42))
    lathe(
        "bai_tubo",
        [(2.36, -0.27), (3.09, -0.27), (3.15, -0.31), (3.30, -0.62), (3.60, -1.28), (3.66, -1.40), (3.66, -1.55), (3.62, -1.60), (3.50, -1.61), (3.50, -2.26), (2.46, -2.30)],
        "lente", g, 112)
    lathe("bai_filete", [(3.10, -0.265), (3.155, -0.275), (3.155, -0.305), (3.10, -0.315)], "acento", g, 96)
    for k in range(10):
        a = math.radians(-90 + (k - 4.5) * 9.2)
        o = box("bai_pino", (0, 0, 0), (0.16, 0.10, 0.05), "ouro", g, 0.015, 1)
        move(o, rot=Matrix.Rotation(-(a + math.pi / 2), 3, "Y"))
        move(o, (2.095 * math.cos(a), 0.36, 2.095 * math.sin(a)))
    lathe("bai_miolo", [(2.13, 0.40), (2.13, -0.24), (1.92, -0.20), (1.86, 0.10), (1.92, 0.30)], "miolo", g, 80)
    dome("vidro_3", (0, 0.08, 0), 1.88, 0.24, "vidro", g, seg=56, rings=10)
    dome("vidro_3b", (0, -1.80, 0), 2.30, -0.30, "vidro", g, seg=56, rings=10)
    lathe("bai_celula", [(2.48, -2.28), (2.48, -0.30), (1.96, -0.22), (2.10, -0.9), (2.28, -1.70), (2.34, -2.28)], "miolo", g, 80)
    ring_decal("d_ponto", 3.215, -0.44, -0.60, math.radians(90 + 2.4), math.radians(90 - 2.4), g, 3.29, 6)


def laminas(g, n=11):
    """íris: cada lâmina gira no próprio pino (o site anima a abertura)"""
    Rp, Ro = 2.74, 2.20
    for k in range(n):
        a = TAU * k / n
        # crescente com o pino em uma ponta, desenhado com o pino na origem
        inner, outer = [], []
        span = math.radians(118)
        for i in range(17):
            t = i / 16
            b = t * span
            ri = Ro + 0.02
            w = 0.82 * (math.sin(math.pi * min(1, 0.16 + t * 0.92)) ** 0.55)
            inner.append((ri * math.cos(b), ri * math.sin(b)))
            outer.append(((ri + max(0.10, w)) * math.cos(b), (ri + max(0.10, w)) * math.sin(b)))
        poly = inner + outer[::-1]
        poly = [(x - Rp, y) for x, y in poly]
        o = prism("iris_%02d" % k, poly, -0.006, 0.006, "iris", g, "y")
        pino = cyl("_p", (0, -0.03, 0), 0.07, 0.06, "metal", g, "y", 12, 0)
        o = join([o, pino], "iris_%02d" % k)
        o["grupo"] = g
        o["solta"] = 1
        # inclina um fio de grau: a última lâmina passa por baixo da primeira
        o.matrix_world = Matrix.Rotation(-a, 4, "Y") @ Matrix.Translation((Rp, -3.14, 0)) @ Matrix.Rotation(math.radians(1.1), 4, "X")


def join(objs, name):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active
    o.name = name
    o.data.name = name
    return o


# ───────────────────────── corpo ─────────────────────────
PUNHO = [(-7.7, 0.5, 0), (-7.7, -1.55, 1.05), (-6.55, -2.86, 1.10), (-4.72, -2.62, 0.72), (-4.28, -0.6, 0.6), (-4.05, 0.5, 0)]
# a borracha fica 0,3 mm para fora da carcaça (e acaba antes): nada no mesmo plano
BORRACHA = [(-7.735, 0.22, 0), (-7.735, -1.56, 1.06), (-6.55, -2.895, 1.12), (-4.70, -2.65, 0.74), (-4.25, -0.6, 0.6), (-4.02, 0.22, 0)]


def frontal_xz():
    """a carcaça de frente: arredondada embaixo, reta em cima, onde a tampa senta"""
    return round_poly([(X0, Z0, 0.8), (X1, Z0, 0.8), (X1, ZT - 0.02, 0.02), (X0, ZT - 0.02, 0.02)], 8)


def frente():
    g = "frente"
    shell = prism("frente_casca", frontal_xz(), YF, YM - 0.02, "corpo", g, "y", 0)
    cut(shell, prism("_xy", round_poly([(X1, YF, 0.30), (X1, YM + 1, 0), (X0, YM + 1, 0), (X0, YF, 0.10)], 9), Z0 - 1, ZT + 1, None, g, "z"), "INTERSECT")
    neck = cyl("_neck", (0, -0.16, 0), 3.47, 1.9, "corpo", g, "y", 112, 0)
    cut(shell, neck, "UNION")
    inner = prism("_in", rrect(X0 + 0.24, Z0 + 0.24, X1 - 0.24, ZT + 0.5, 0.6, 6), 0.28, 3, None, g, "y")
    neck_in = cyl("_nin", (0, -1, 0), 3.62, 1.62, None, g, "y", 96, 0)
    cut(inner, neck_in, "DIFFERENCE")
    cut(shell, inner)
    cut(shell, cyl("_g", (0, -1, 0), 2.44, 4, None, g, "y", 96, 0))
    # assento do botão de soltar a lente e das saídas
    cut(shell, cyl("_b", (4.12, -1, -1.75), 0.50, 1.10, None, g, "y", 40, 0))
    # sulcos da textura lateral
    for k in range(5):
        cut(shell, box("_v", (4.12, 0, 0.35 + k * 0.30), (0.92, 0.16, 0.10), None, g, 0.045, 2))
    bevel_mod(shell, 0.055, 3, 45)
    lathe("frente_aro", [(2.40, -0.30), (3.30, -0.30), (3.34, -0.27), (3.34, 0.10), (2.40, 0.10)], "metal", g, 112)
    for k in range(3):
        a = math.radians(30 + 120 * k)
        lathe("frente_unha", [(2.42, -0.28), (2.28, -0.27), (2.27, -0.10), (2.42, -0.08)], "metal", g, 20, arc=(a - 0.40, a + 0.40))
    for a in (38, 142, 218, 322):
        a = math.radians(a)
        screw("frente_paraf", (2.86 * math.cos(a), -0.30, 2.86 * math.sin(a)), 0.13, g, "y", -1, "metal", 0.025)
    lathe("frente_garganta", [(2.43, 0.08), (2.43, 1.55), (2.60, 1.60), (2.60, 1.75), (2.20, 1.75), (2.12, 1.5), (2.22, 0.9), (2.24, 0.12)], "miolo", g, 80)
    for k in range(10):
        a = math.radians(-90 + (k - 4.5) * 9.2)
        o = cyl("frente_pino", (0, 0, 0), 0.055, -0.10, "ouro", g, "y", 10, 0.02)
        move(o, (2.27 * math.cos(a), 0.16, 2.27 * math.sin(a)))
    b = cyl("frente_solta", (4.12, 0.06, -1.75), 0.43, -0.30, "metal", g, "y", 40, 0.09, bseg=3)
    # punho de borracha
    p = prism("punho", round_poly(BORRACHA, 9), Z0 - 0.02, ZT - 0.03, "borracha", g, "z", 0.0)
    # vão dos dedos
    v = cyl("_dedos", (-3.55, -2.35, -6), 0.98, 12, None, g, "z", 40, 0)
    cut(p, v)
    bevel_mod(p, 0.14, 4, 50)
    lathe("frente_led_aro", [(0.0, 0), (0.17, 0), (0.17, -0.03), (0.12, -0.05), (0.0, -0.05)], "metal", g, 28, close=False)
    move(bpy.data.objects["frente_led_aro"], (3.92, -0.0, 1.95))
    dome("frente_led", (3.92, -0.045, 1.95), 0.115, -0.05, "luz_rec", g, "y", 20, 4)
    # batentes e colunas de dentro
    for x, z in ((-7.05, -3.0), (-7.05, 1.6), (4.3, -3.0), (4.3, 1.6), (-4.4, -3.0), (-4.4, 1.6)):
        cyl("frente_coluna", (x, 0.26, z), 0.26, 1.55, "corpo", g, "y", 20, 0.03)
        cyl("frente_rosca", (x, 1.80, z), 0.12, 0.02, "metal", g, "y", 14, 0)


def tampa():
    g = "tampa"
    contorno = [(X1, YF, 0.30), (X1, YB, 0.62), (X0, YB, 0.62)] + PUNHO[1:5] + [(-4.10, YF, 0.10)]
    t = prism("tampa_casca", round_poly(contorno, 9), ZT, Z1, "corpo", g, "z", 0)
    inner = prism("_in", rrect(X0 + 0.26, YF + 0.30, X1 - 0.26, YB - 0.28, 0.4), ZT - 1, Z1 - 0.26, None, g, "z")
    cut(t, inner)
    cut(t, cyl("_n", (0, -4, 0), 3.50, 5.4, None, g, "y", 112, 0))
    # rebaixos: sapata, botões, roda do polegar, respiros
    cut(t, prism("_s", rrect(-1.62, 1.22, 0.62, 3.30, 0.12), Z1 - 0.12, Z1 + 1, None, g, "z"))
    for x, y, r in BOTOES:
        cut(t, cyl("_b", (x, y, Z1 - 0.10), r + 0.055, 1, None, g, "z", 40, 0))
    cut(t, cyl("_rec", (-5.45, 1.05, Z1 - 0.10), 0.66, 1, None, g, "z", 48, 0))
    cut(t, cyl("_disp", (-6.30, -1.42, Z1 - 0.12), 1.02, 1, None, g, "z", 56, 0))
    cut(t, box("_roda", (-6.15, 4.42, 3.42), (0.78, 1.5, 1.3), None, g, 0.04))
    for k in range(9):
        cut(t, box("_resp", (1.55 + k * 0.30, 4.6, 3.02), (0.13, 0.5, 0.78), None, g, 0.055, 2))
    for x, y in FUROS:
        cut(t, cyl("_f", (x, y, Z1 - 0.50), 0.36, 1, None, g, "z", 36, 0))
    bevel_mod(t, 0.085, 3, 45)

    # sapata
    prism("sapata_base", rrect(-1.56, 1.28, 0.56, 3.30, 0.08), Z1 - 0.12, Z1 - 0.05, "metal", g, "z", 0.015, 1)
    for s in (-1, 1):
        x = -0.5 + s * 0.98
        box("sapata_trilho", (x, 2.32, Z1 + 0.06), (0.13, 1.92, 0.24), "metal", g, 0.03, 2)
        box("sapata_aba", (x - s * 0.13, 2.32, Z1 + 0.155), (0.34, 1.92, 0.055), "metal", g, 0.02, 2)
    for i in range(5):
        cyl("sapata_pino", (-0.5 + (i - 2) * 0.23, 1.9 + (0.25 if i % 2 else 0), Z1 - 0.055), 0.055, 0.03, "ouro", g, "z", 12, 0.01)
    # disparador: base, alavanca de zoom, botão
    lathe_z("disp_base", [(0.0, Z1 - 0.13), (0.99, Z1 - 0.13), (0.99, Z1 + 0.10), (0.95, Z1 + 0.15), (0.0, Z1 + 0.15)], (-6.30, -1.42), "corpo", g, 64)
    o = gear("disp_alavanca", 0.0, 0.27, 0.90, 0.045, 48, "lente", g, 0.52, duty=0.5, soft=0.2, chamfer=0.035)
    move(o, (-6.30, -1.42, Z1 + 0.15), Matrix.Rotation(math.radians(90), 3, "X"))
    box("disp_aba", (-6.62, -2.28, Z1 + 0.27), (0.30, 0.42, 0.20), "lente", g, 0.07, 3, Matrix.Rotation(math.radians(-20), 3, "Z"))
    lathe_z("disp_botao", [(0.0, Z1 + 0.10), (0.49, Z1 + 0.10), (0.49, Z1 + 0.46), (0.45, Z1 + 0.505), (0.30, Z1 + 0.495), (0.0, Z1 + 0.475)], (-6.30, -1.42), "metal", g, 48)
    # REC: o único botão que importa
    lathe_z("rec_aro", [(0.52, Z1 - 0.10), (0.645, Z1 - 0.10), (0.645, Z1 + 0.07), (0.615, Z1 + 0.10), (0.55, Z1 + 0.10), (0.52, Z1 + 0.07)], (-5.45, 1.05), "metal", g, 48, close=True)
    lathe_z("rec_botao", [(0.0, Z1 - 0.10), (0.505, Z1 - 0.10), (0.505, Z1 + 0.12), (0.46, Z1 + 0.165), (0.26, Z1 + 0.150), (0.0, Z1 + 0.135)], (-5.45, 1.05), "rec", g, 48)
    for x, y, r in BOTOES:
        lathe_z("botao", [(0.0, Z1 - 0.10), (r, Z1 - 0.10), (r, Z1 + 0.06), (r - 0.05, Z1 + 0.105), (r * 0.5, Z1 + 0.09), (0.0, Z1 + 0.085)], (x, y), "lente", g, 32)
    o = gear("roda_polegar", -0.31, 0.31, 0.82, 0.055, 44, "lente", g, 0.2, duty=0.5, soft=0.2)
    move(o, (-6.15, 4.12, 3.20), Matrix.Rotation(math.radians(90), 3, "Z"))
    # furos de rosca 1/4
    for x, y in FUROS:
        pts = [(0.36, Z1 - 0.03), (0.35, Z1 + 0.0), (0.29, Z1 + 0.0), (0.27, Z1 - 0.03)]
        for k in range(6):
            z = Z1 - 0.06 - k * 0.07
            pts += [(0.235, z), (0.27, z - 0.035)]
        pts += [(0.27, Z1 - 0.49), (0.36, Z1 - 0.49)]
        lathe_z("furo_rosca", pts, (x, y), "metal", g, 36, close=True)
        lathe_z("furo_fundo", [(0.0, Z1 - 0.47), (0.27, Z1 - 0.47)], (x, y), "miolo", g, 24)
    # luz de gravação atrás
    prism("tally_aro", rrect(3.10, 3.78, 4.42, 4.10, 0.15, 6), Z1 - 0.01, Z1 + 0.035, "miolo", g, "z", 0.012, 1)
    prism("tally", rrect(3.17, 3.85, 4.35, 4.03, 0.085, 6), Z1 + 0.02, Z1 + 0.060, "luz_rec", g, "z", 0.015, 1)
    # microfone
    for i in range(5):
        for j in range(2):
            cyl("mic", (3.45 + i * 0.17, 0.78 + j * 0.17, Z1 - 0.004), 0.045, 0.006, "miolo", g, "z", 10, 0)
    # argolas da alça
    for s, x in ((1, X1), (-1, X0)):
        box("alca_base", (x + s * 0.03, 1.55, 3.05), (0.12, 0.62, 0.50), "metal", g, 0.05, 2)
        o = torus("alca_argola", 0.34, 0.055, "metal", g)
        move(o, (x + s * 0.30, 1.55, 3.02), Matrix.Rotation(math.radians(90), 3, "X"))
    # letreiros
    decal("d_logo", 2.30, 0.65, (3.36, -0.004, 3.02), g, "y", -1)
    decal("d_rec", 0.62, 0.17, (-5.45, 1.05 - 0.86, Z1 + 0.004), g, "z", 1)
    decal("d_botao_1", 0.62, 0.16, (BOTOES[0][0], BOTOES[0][1] - 0.50, Z1 + 0.004), g, "z", 1)
    decal("d_botao_2", 0.62, 0.16, (BOTOES[1][0], BOTOES[1][1] - 0.50, Z1 + 0.004), g, "z", 1)
    decal("d_botao_3", 0.62, 0.16, (BOTOES[2][0], BOTOES[2][1] - 0.50, Z1 + 0.004), g, "z", 1)
    decal("d_modelo", 2.0, 0.50, (2.45, 2.30, Z1 + 0.004), g, "z", 1)
    decal("d_plano", 0.36, 0.36, (-2.45, 2.12, Z1 + 0.004), g, "z", 1)


BOTOES = [(-7.0, 1.0, 0.30), (-6.95, 2.25, 0.30), (-5.70, 2.45, 0.30)]
FUROS = [(1.95, 3.55), (1.95, 0.98), (-2.75, 0.98), (-2.75, 3.55)]


def lathe_z(name, pts, c, material, group, seg=48, close=False):
    """torno em pé: pts = [(raio, z)...] em volta de (cx, cy)"""
    o = lathe(name, [(r, -z) for r, z in pts], material, group, seg, close)
    o.data.transform(Matrix.Rotation(math.radians(-90), 4, "X"))
    # a rotação troca o eixo óptico (−Y) pelo vertical (+Z)
    move(o, (c[0], c[1], 0))
    fix_normals(o)
    return o


def fix_normals(o):
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(o.data)
    bm.free()


def torus(name, R, r, material, group, a=36, b=10):
    bm = bmesh.new()
    rings = []
    for i in range(a):
        t = TAU * i / a
        rings.append([bm.verts.new(((R + r * math.cos(TAU * j / b)) * math.cos(t), (R + r * math.cos(TAU * j / b)) * math.sin(t), r * math.sin(TAU * j / b))) for j in range(b)])
    for i in range(a):
        for j in range(b):
            bm.faces.new((rings[i][j], rings[(i + 1) % a][j], rings[(i + 1) % a][(j + 1) % b], rings[i][(j + 1) % b]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    return finish(me, name, material, group, 180)


def estrutura():
    g = "estrutura"
    furos = [
        rrect(-2.62, -1.95, 2.62, 1.95, 0.18),
        rrect(3.05, -2.70, 4.02, -0.35, 0.16), rrect(3.05, 0.05, 4.02, 1.55, 0.16),
        rrect(-6.85, -2.72, -5.35, -1.55, 0.18), rrect(-6.85, -1.15, -5.35, 0.25, 0.18), rrect(-6.85, 0.65, -5.35, 1.65, 0.18),
        rrect(-4.95, -2.72, -3.05, -2.10, 0.14), rrect(-4.95, -1.70, -3.05, 0.55, 0.18), rrect(-4.95, 0.95, -3.05, 1.65, 0.14),
        rrect(-2.2, -2.88, 0.2, -2.35, 0.12), rrect(0.6, -2.88, 2.4, -2.35, 0.12),
    ]
    p = prism("estr_placa", rrect(-7.13, -3.03, 4.33, 1.96, 0.26), 2.02, 2.26, "magnesio", g, "y", 0.03, 2, furos)
    w = prism("estr_parede", rrect(-7.22, -3.12, 4.42, 2.05, 0.32), 1.55, 2.95, "magnesio", g, "y", 0, 2, [rrect(-7.04, -2.94, 4.24, 1.87, 0.18)])
    # recortes na parede para cabos e conectores
    for x, z, sx, sz in ((-6.1, 2.0, 1.2, 0.8), (-0.9, 2.0, 2.4, 0.8), (3.4, 2.0, 0.8, 0.8), (-3.9, -3.1, 1.4, 0.8), (1.6, -3.1, 1.8, 0.8)):
        cut(w, box("_c", (x, 1.45, z), (sx, 0.9, sz), None, g, 0.05))
    for z, sz in ((-1.2, 1.5), (0.9, 0.9)):
        cut(w, box("_c", (4.4, 2.9, z), (0.9, 0.9, sz), None, g, 0.05))
        cut(w, box("_c", (-7.2, 2.9, z), (0.9, 0.9, sz), None, g, 0.05))
    bevel_mod(w, 0.028, 2, 50)
    # moldura do sensor, em degrau
    prism("estr_moldura", rrect(-2.95, -2.28, 2.95, 2.28 - 0.35, 0.26), 1.78, 2.06, "magnesio", g, "y", 0.03, 2, [rrect(-2.62, -1.95, 2.62, 1.66, 0.18)])
    # nervuras em X nos vãos
    for (x0, z0), (x1, z1) in (((-6.85, -2.72), (-5.35, -1.55)), ((-6.85, 0.25), (-5.35, -1.15)), ((-4.95, 0.55), (-3.05, -1.70)), ((3.05, -2.70), (4.02, -0.35))):
        d = Vector((x1 - x0, 0, z1 - z0))
        o = box("estr_nervura", (0, 0, 0), (d.length, 0.14, 0.13), "magnesio", g, 0.025, 1)
        move(o, rot=Matrix.Rotation(-math.atan2(d.z, d.x), 3, "Y"))
        move(o, ((x0 + x1) / 2, 2.14, (z0 + z1) / 2))
    for x, z in ((-7.0, -2.9), (-7.0, 1.82), (4.2, -2.9), (4.2, 1.82), (-5.12, -2.9), (-5.12, 1.82), (-2.82, -2.88), (2.84, -2.88), (-2.82, 1.82), (2.84, 1.82)):
        cyl("estr_coluna", (x, 1.70, z), 0.20, 0.55, "magnesio", g, "y", 20, 0.03)
        screw("estr_paraf", (x, 1.70, z), 0.135, g, "y", -1, "metal", 0.045)
    # berço da bateria
    for z in (-2.35, 1.15):
        box("estr_berco", (-6.10, 3.45, z), (1.72, 1.05, 0.10), "magnesio", g, 0.03, 2)
    box("estr_berco_v", (-5.20, 3.45, -0.60), (0.10, 1.05, 3.50), "magnesio", g, 0.03, 2)
    for k in range(3):
        box("estr_mola", (-6.55 + k * 0.42, 2.92, -2.24), (0.20, 0.34, 0.06), "ouro", g, 0.015, 1)
    decal("d_estrutura", 1.9, 0.30, (-3.98, 2.016, -1.90), g, "y", -1)


def placa():
    g = "placa"
    contorno = round_poly([(-6.75, -2.55, 0.2), (-5.6, -2.55, 0.08), (-5.6, -2.86, 0.08), (4.05, -2.86, 0.2), (4.05, 0.62, 0.08), (3.72, 0.62, 0.08), (3.72, 1.80, 0.2), (-3.1, 1.80, 0.08), (-3.1, 1.52, 0.08), (-6.75, 1.52, 0.2)], 5)
    prism("placa_base", contorno, 3.02, 3.16, "placa", g, "y", 0.012, 1, [circle(-6.48, -2.28, 0.11, 18), circle(-6.48, 1.26, 0.11, 18), circle(3.80, -2.60, 0.11, 18), circle(3.46, 1.54, 0.11, 18)])
    for x, z in ((-6.48, -2.28), (-6.48, 1.26), (3.80, -2.60), (3.46, 1.54)):
        lathe("placa_ilhos", [(0.11, 3.012), (0.20, 3.012), (0.20, 3.02), (0.11, 3.02)], "ouro", g, 20)
        move(bpy.context.scene.collection.objects[-1], (x, 0, z))
    # conjunto do sensor: prato do estabilizador, bobinas, cerâmica, matriz
    prism("sensor_prato", round_poly([(-2.95, -2.35, 0.3), (2.95, -2.35, 0.3), (2.95, 1.55, 0.3), (2.35, 1.95, 0.1), (-2.35, 1.95, 0.1), (-2.95, 1.55, 0.3)], 5), 2.62, 2.78, "magnesio", g, "y", 0.03, 2)
    for x, z, w, h in ((-2.62, -0.2, 0.40, 1.9), (2.62, -0.2, 0.40, 1.9), (0, -2.12, 2.4, 0.34)):
        prism("sensor_bobina", rrect(x - w / 2, z - h / 2, x + w / 2, z + h / 2, 0.16, 5), 2.54, 2.63, "acento", g, "y", 0.02, 2, [rrect(x - w / 2 + 0.11, z - h / 2 + 0.11, x + w / 2 - 0.11, z + h / 2 - 0.11, 0.06, 3)])
    prism("sensor_ceramica", rrect(-2.34, -1.72, 2.34, 1.72, 0.12), 2.36, 2.63, "ceramica", g, "y", 0.03, 2)
    prism("sensor_moldura", rrect(-2.10, -1.50, 2.10, 1.50, 0.08), 2.31, 2.37, "miolo", g, "y", 0.015, 1, [rrect(-1.80, -1.20, 1.80, 1.20, 0.02, 2)])
    # matriz de 36 × 24 mm, com UV para a imagem que chega
    o = decal("sensor", 3.6, 2.4, (0, 2.345, 0), g, "y", -1)
    o.data.materials.clear()
    o.data.materials.append(mat("sensor"))
    del o["decal"]
    o["solta"] = 1
    for i in range(46):  # fios de ouro da matriz para a cerâmica
        x = -1.74 + i * (3.48 / 45)
        for z in (-1.36, 1.36):
            box("sensor_fio", (x, 2.302, z), (0.022, 0.02, 0.15), "ouro", g, 0)
    for x, z in ((-2.16, -1.55), (2.16, -1.55), (-2.16, 1.55), (2.16, 1.55)):
        screw("sensor_paraf", (x, 2.36, z), 0.10, g, "y", -1, "metal", 0.03)

    # processador, memórias, controladores
    def chip(x, z, w, h, t=0.13, pads=0):
        prism("chip_sub", rrect(x - w / 2 - 0.09, z - h / 2 - 0.09, x + w / 2 + 0.09, z + h / 2 + 0.09, 0.03, 2), 2.985, 3.02, "placa", g, "y", 0)
        box("chip", (x, 2.99 - t / 2, z), (w, t, h), "chip", g, 0.022, 1)
        n = pads
        for i in range(n):
            u = -w / 2 + w * (i + 0.5) / n
            for s in (-1, 1):
                box("chip_perna", (x + u, 3.008, z + s * (h / 2 + 0.11)), (w / n * 0.45, 0.02, 0.15), "solda", g, 0)
                box("chip_perna", (x + s * (w / 2 + 0.11), 3.008, z + u * h / w), (0.15, 0.02, h / n * 0.45), "solda", g, 0)

    chip(-4.95, -0.30, 1.95, 1.95, 0.17, 0)
    chip(-4.10, -2.10, 1.10, 0.62, 0.10, 8)
    chip(-5.60, -2.05, 1.00, 0.62, 0.10, 8)
    chip(3.42, -1.55, 0.78, 0.92, 0.10, 7)
    chip(-3.52, 1.28, 0.56, 0.30, 0.08, 5)
    decal("d_chip", 1.72, 1.72, (-4.95, 2.99 - 0.17 - 0.003, -0.30), g, "y", -1)
    decal("d_chip_2", 0.96, 0.50, (-4.10, 2.99 - 0.10 - 0.003, -2.10), g, "y", -1)
    decal("d_chip_3", 0.86, 0.50, (-5.60, 2.99 - 0.10 - 0.003, -2.05), g, "y", -1)
    # blindagem perfurada
    b = box("blindagem", (3.30, 2.94, 0.0), (0.92, 0.16, 0.95), "solda", g, 0.04, 2)
    for i in range(4):
        for j in range(4):
            cyl("blindagem_furo", (3.02 + i * 0.185, 2.858, -0.28 + j * 0.185), 0.05, 0.004, "miolo", g, "y", 8, 0)
    # indutores
    for x, z in ((-6.35, 0.72), (-5.85, 1.06), (-6.35, 1.0 - 0.72), (3.0, 0.92)):
        box("indutor", (x, 2.93, z), (0.34, 0.18, 0.30), "ceramica", g, 0.04, 2)
        for s in (-1, 1):
            box("indutor_term", (x + s * 0.18, 2.99, z), (0.06, 0.06, 0.24), "solda", g, 0)
    # capacitores e resistores espalhados, longe do que já está montado
    livre = lambda x, z: not (-3.02 < x < 3.02 and z < 2.0) and not (-6.10 < x < -3.80 and -1.45 < z < 0.85) and not (-6.35 < x < -3.32 and -2.56 < z < -1.62) and not (2.72 < x < 4.0 and -2.25 < z < 0.62) and not (x < -5.5 and 0.10 < z < 1.30) and not (-3.95 < x < -3.1 and 1.0 < z < 1.6)
    usados, tentativas = [], 0
    while len(usados) < 92 and tentativas < 6000:
        tentativas += 1
        x, z = random.uniform(-6.62, 3.92), random.uniform(-2.76, 1.70)
        if z > 1.42 and x < -3.2 or z < -2.48 and x < -5.7 or z > 0.55 and x > 3.60:
            continue
        x, z = round(x / 0.115) * 0.115, round(z / 0.155) * 0.155
        if not livre(x, z) or any(abs(x - a) < 0.20 and abs(z - b) < 0.15 for a, b in usados):
            continue
        usados.append((x, z))
        w, h, t = random.choice([(0.13, 0.065, 0.055), (0.13, 0.065, 0.055), (0.19, 0.10, 0.09), (0.10, 0.05, 0.04)])
        if random.random() < 0.4:
            w, h = h, w
        lado = w > h
        box("comp", (x, 3.02 - t / 2, z), (w * (0.56 if lado else 1), t, h * (1 if lado else 0.56)), random.choice(["ceramica", "ceramica", "chip"]), g, 0)
        for s in (-1, 1):
            c = (x + s * w * 0.39, 3.018 - t / 2, z) if lado else (x, 3.018 - t / 2, z + s * h * 0.39)
            box("comp_t", c, (w * 0.22 if lado else w, t * 1.02, h if lado else h * 0.22), "solda", g, 0)
    # conectores e fitas de kapton (sensor → placa)
    for x, w in ((-1.45, 1.5), (1.45, 1.5)):
        box("conector", (x, 2.92, -2.62), (w + 0.18, 0.16, 0.20), "chip", g, 0.02, 1)
        fita("fita", x, w, [(2.72, -2.18), (2.70, -2.42), (2.62, -2.78), (2.58, -3.02), (2.70, -3.16), (2.88, -3.10), (2.93, -2.90), (2.92, -2.70)], g)
    box("conector", (-3.52, 2.93, 0.55), (0.20, 0.14, 1.10), "chip", g, 0.02, 1)


def fita(name, x, w, path, g):
    """fita flexível: caminho em (y, z), largura em x"""
    pts = smooth_path([Vector((0, a, b)) for a, b in path], 5)
    bm = bmesh.new()
    th = 0.018
    rows = []
    for i, p in enumerate(pts):
        t = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        n = Vector((0, -t.z, t.y)) * th
        rows.append([bm.verts.new(p + n + Vector((x - w / 2, 0, 0))), bm.verts.new(p + n + Vector((x + w / 2, 0, 0))), bm.verts.new(p - n + Vector((x + w / 2, 0, 0))), bm.verts.new(p - n + Vector((x - w / 2, 0, 0)))])
    for a, b in zip(rows, rows[1:]):
        for i in range(4):
            j = (i + 1) % 4
            bm.faces.new((a[i], a[j], b[j], b[i]))
    bm.faces.new(rows[0])
    bm.faces.new(rows[-1][::-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    finish(me, name, "kapton", g, 50)


def smooth_path(p, k):
    out = []
    for i in range(len(p) - 1):
        a, b, c, d = p[max(i - 1, 0)], p[i], p[i + 1], p[min(i + 2, len(p) - 1)]
        for s in range(k):
            t = s / k
            out.append(0.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t**3))
    out.append(p[-1])
    return out


def chassi():
    g = "chassi"
    s = prism("chassi_casca", frontal_xz(), YM, YB, "corpo", g, "y", 0)
    cut(s, prism("_xy", round_poly([(X0, YM - 1, 0), (X1, YM - 1, 0), (X1, YB, 0.62), (X0, YB, 0.62)], 9), Z0 - 1, ZT + 1, None, g, "z"), "INTERSECT")
    cut(s, prism("_in", rrect(X0 + 0.24, Z0 + 0.24, X1 - 0.24, ZT + 0.6, 0.6, 6), YM - 1, YB - 0.42, None, g, "y"))
    cut(s, prism("_lcd", rrect(-3.0, -2.95, 4.35, 1.62, 0.22), YB - 0.20, YB + 1, None, g, "y"))
    # boca do cartão, do lado do punho
    cut(s, box("_card", (-6.9, 3.10, -0.70), (3.0, 0.29, 2.54), None, g, 0.02))
    cut(s, box("_porta", (-7.72, 3.10, -0.70), (0.22, 0.92, 3.10), None, g, 0.08, 2))
    # portas dos cabos no outro lado
    for z, h in ((-2.1, 1.35), (-0.2, 1.75)):
        cut(s, box("_pt", (4.92, 3.2, z), (0.12, 1.45, h), None, g, 0.05, 2))
    cut(s, cyl("_roda", (-5.35, YB - 0.10, -1.35), 1.20, 1, None, g, "y", 56, 0))
    cut(s, cyl("_joy", (-5.05, YB - 0.10, 0.95), 0.52, 1, None, g, "y", 40, 0))
    bevel_mod(s, 0.07, 3, 45)
    for z, h in ((-2.1, 1.25), (-0.2, 1.65)):
        box("porta_borracha", (4.90, 3.2, z), (0.10, 1.36, h), "borracha", g, 0.045, 3)
        box("porta_unha", (4.95, 2.66, z), (0.05, 0.10, 0.36), "miolo", g, 0.02, 1)
    # tela
    prism("lcd_moldura", rrect(-2.94, -2.89, 4.29, 1.56, 0.20), YB - 0.20, YB + 0.02, "corpo", g, "y", 0.035, 2)
    prism("lcd_vidro", rrect(-2.80, -2.75, 4.15, 1.42, 0.12), YB + 0.012, YB + 0.032, "tela", g, "y", 0.008, 1)
    o = decal("lcd", 6.40, 3.60, (0.675, YB + 0.0345, -0.665), g, "y", 1)
    o.data.materials.clear()
    o.data.materials.append(mat("tela"))
    del o["decal"]
    o["solta"] = 1
    # controles
    o = gear("roda", 0.0, 0.20, 1.13, 0.05, 60, "lente", g, 0.66, duty=0.5, soft=0.2)
    move(o, (-5.35, YB - 0.09, -1.35))
    o = lathe("roda_centro", [(0.0, 0.0), (0.62, 0.0), (0.62, 0.15), (0.57, 0.19), (0.30, 0.17), (0.0, 0.165)], "metal", g, 40, close=False)
    move(o, (-5.35, YB - 0.09, -1.35))
    fix_normals(o)
    o = lathe("joystick", [(0.0, 0.0), (0.46, 0.0), (0.46, 0.05), (0.26, 0.09), (0.24, 0.26), (0.30, 0.31), (0.29, 0.36), (0.0, 0.33)], "borracha", g, 36, close=False)
    move(o, (-5.05, YB - 0.10, 0.95))
    fix_normals(o)
    for x, z, r in ((-3.75, 1.15, 0.24), (-6.70, 1.35, 0.24), (-6.95, -2.95, 0.22), (-3.80, -2.95, 0.22), (-5.35, -2.98, 0.22)):
        cyl("botao_tras", (x, YB - 0.02, z), r, 0.11, "lente", g, "y", 28, 0.04)
    prism("polegar", round_poly([(-7.62, 0.15, 0.3), (-6.75, 0.15, 0.4), (-6.25, 1.0, 0.4), (-6.45, 2.1, 0.3), (-7.62, 2.1, 0.3)], 6), YB - 0.38, YB + 0.26, "borracha", g, "y", 0.12, 4)
    for x, z in ((-7.05, -3.0), (4.3, -3.0), (-4.4, -3.0), (4.3, 1.6), (-4.4, 1.6)):
        cyl("chassi_coluna", (x, 2.15, z), 0.24, 2.1, "corpo", g, "y", 18, 0.03)
        screw("chassi_paraf", (x, 2.15, z), 0.14, g, "y", -1, "metal", 0.04)
    for z in (-1.9, -0.6, 0.7):
        box("chassi_nervura", (1.2, 4.12, z), (6.4, 0.14, 0.12), "corpo", g, 0.03, 1)
    box("chassi_guia", (-5.9, 3.52, -0.70), (2.9, 0.10, 2.75), "magnesio", g, 0.03, 2)
    # rosca do tripé
    lathe_z("tripe", [(0.0, Z0 - 0.0), (0.42, Z0 - 0.0), (0.42, Z0 - 0.02), (0.30, Z0 - 0.02), (0.30, Z0 + 0.01)], (0, 3.0), "metal", g, 32)
    decal("d_cabo_1", 0.9, 0.18, (X1 + 0.004, 2.18, -2.1), g, "x", 1, math.radians(90))
    decal("d_cabo_2", 0.9, 0.18, (X1 + 0.004, 2.18, -0.2), g, "x", 1, math.radians(90))


def cartao():
    g = "cartao"
    # SD: 24 × 32 × 2,1 mm. Entra de lado: comprimento no eixo X
    x0, x1, z0, z1 = -7.86, -4.66, -1.90, 0.50
    c = round_poly([(x0, z0, 0.10), (x1, z0, 0.08), (x1, z1 - 0.42, 0.04), (x1 - 0.42, z1, 0.04), (x0, z1, 0.10)], 4)
    o = prism("cartao_corpo", c, 3.0, 3.21, "cartao", g, "y", 0)
    cut(o, box("_l", (-6.2, 3.1, z0), (0.62, 0.5, 0.20), None, g, 0.02))
    for k in range(9):
        cut(o, box("_pt", (x1 - 0.30, 3.21, z0 + 0.24 + k * 0.232), (0.66, 0.10, 0.16), None, g, 0))
    bevel_mod(o, 0.022, 2, 45)
    box("cartao_trava", (-6.32, 3.10, z0 + 0.06), (0.30, 0.20, 0.13), "metal", g, 0.02, 1)
    for k in range(9):
        box("cartao_contato", (x1 - 0.32, 3.166, z0 + 0.24 + k * 0.232), (0.54, 0.012, 0.13), "ouro", g, 0)
    decal("d_cartao", 2.18, 2.02, (-6.42, 2.997, -0.70 + 0.06), g, "y", -1)


for f in (lente, frente, tampa, estrutura, placa, chassi, cartao):
    f()
    print("ok", f.__name__, flush=True)

# normais ponderadas pela área: face plana grande fica plana de verdade e o
# brilho corre só no chanfro
for o in bpy.context.scene.objects:
    if o.get("decal") or o.data.materials[0].name in ("vidro", "sensor"):
        continue
    m = o.modifiers.new("wn", "WEIGHTED_NORMAL")
    m.mode = "FACE_AREA"
    m.weight = 100
    m.keep_sharp = True
    apply(o)

tri = 0
por = {}
for o in bpy.context.scene.objects:
    n = sum(len(p.vertices) - 2 for p in o.data.polygons)
    tri += n
    por[o["grupo"]] = por.get(o["grupo"], 0) + n
print("triângulos", tri, por)

out = sys.argv[1] if len(sys.argv) > 1 else "camera.blend"
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(out))
