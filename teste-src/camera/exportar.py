"""
camera.blend → camera.glb + atlas.png

    python camera/exportar.py camera.blend pasta/ [lado do atlas] [amostras]

Junta as malhas por grupo e material (menos chamadas de desenho), abre as UVs
num atlas só e assa dois mapas nele:
    R  oclusão de cada grupo isolado (assim ela vale montada e aberta)
    G  quina: onde a mão gasta a pintura até aparecer o metal
Letreiros, vidros, sensor, tela e lâminas ficam soltos.
"""
import os
import sys

import bpy
import numpy as np
from mathutils import Matrix

src, out = sys.argv[1], sys.argv[2]
SIZE = int(sys.argv[3]) if len(sys.argv) > 3 else 2048
SAMPLES = int(sys.argv[4]) if len(sys.argv) > 4 else 96
os.makedirs(out, exist_ok=True)
bpy.ops.wm.open_mainfile(filepath=os.path.abspath(src))
sc = bpy.context.scene

# miudezas que não valem espaço no atlas: apontam para um texel branco
MIUDO = ("comp", "comp_t", "chip_perna", "sensor_fio", "bai_pino", "frente_pino", "mic", "sapata_pino", "blindagem_furo", "indutor_term", "cartao_contato", "estr_mola", "placa_ilhos", "frente_rosca")
VIDRO = "vidro"


def base(o):
    return o.name.split(".")[0]


groups = {}
for o in list(sc.objects):
    if o.type == "MESH":
        groups.setdefault(o["grupo"], []).append(o)


def join(objs, name):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1:
        bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active
    o.name = o.data.name = name
    return o


def uv_ponto(o, u=0.9985, v=0.9985):
    me = o.data
    lay = me.uv_layers.get("UVMap") or me.uv_layers.new(name="UVMap")
    lay.data.foreach_set("uv", np.tile(np.array([u, v], np.float32), len(me.loops)))


assar, tudo = [], []
for g, objs in groups.items():
    root = bpy.data.objects.new(g, None)
    sc.collection.objects.link(root)
    por = {}
    for o in objs:
        m = o.data.materials[0].name
        solto = o.get("decal") or o.get("solta") or m == VIDRO
        if solto:
            o.parent = root
            tudo.append(o)
            if base(o).startswith("iris_"):
                assar.append(o)
            elif m == VIDRO:
                uv_ponto(o)
            continue
        fino = base(o) in MIUDO
        if fino:
            uv_ponto(o)
        elif not o.data.uv_layers:
            o.data.uv_layers.new(name="UVMap")
        por.setdefault((m, fino), []).append(o)
    partes = {}
    for (m, fino), lst in por.items():
        o = join(lst, f"{g}__{m}" + ("__f" if fino else ""))
        partes.setdefault(m, []).append((o, fino))
    for m, lst in partes.items():
        for o, fino in lst:
            o.parent = root
            tudo.append(o)
            if not fino:
                assar.append(o)

# UV: as peças torneadas já nascem em tira; o resto passa pela projeção esperta
def uvs(o):
    d = o.data.uv_layers["UVMap"].data
    a = np.empty(len(d) * 2, np.float32)
    d.foreach_get("uv", a)
    return a.reshape(-1, 2)


def areas(o):
    """área de cada face (cm²), área de UV e a máscara das tiras"""
    me = o.data
    me.calc_loop_triangles()
    n = len(me.loop_triangles)
    t, p, ar = np.empty(n * 3, np.int32), np.empty(n, np.int32), np.empty(n, np.float32)
    me.loop_triangles.foreach_get("loops", t)
    me.loop_triangles.foreach_get("polygon_index", p)
    me.loop_triangles.foreach_get("area", ar)
    q = uvs(o)[t].reshape(-1, 3, 2)
    e, f = q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]
    return ar, np.abs(e[:, 0] * f[:, 1] - e[:, 1] * f[:, 0]) / 2, tiras(o)[p]


def tiras(o):
    m = np.zeros(len(o.data.polygons), bool)
    a = o.data.attributes.get("tira")
    if a:
        a.data.foreach_get("value", m)
    return m


def por_canto(o, faces):
    n = np.empty(len(faces), np.int32)
    o.data.polygons.foreach_get("loop_total", n)
    return np.repeat(faces, n)


def editar(sel):
    bpy.ops.object.mode_set(mode="OBJECT")
    for o in assar:
        s = sel(o)
        me = o.data
        me.polygons.foreach_set("select", s)
        v = np.zeros(len(me.vertices), bool)
        li = np.empty(len(me.loops), np.int32)
        me.loops.foreach_get("vertex_index", li)
        v[li[por_canto(o, s)]] = True
        me.vertices.foreach_set("select", v)
        me.edges.foreach_set("select", np.zeros(len(me.edges), bool))
        me.update()
    bpy.ops.object.mode_set(mode="EDIT")


bpy.ops.object.select_all(action="DESELECT")
for o in assar:
    o.select_set(True)
bpy.context.view_layer.objects.active = assar[0]
sc.tool_settings.mesh_select_mode = (False, False, True)
editar(lambda o: ~tiras(o))
bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=0.0, area_weight=0.6, correct_aspect=False, scale_to_bounds=False)
bpy.ops.uv.average_islands_scale()
bpy.ops.object.mode_set(mode="OBJECT")
a3 = au = 0.0
for o in assar:
    x, y, m = areas(o)
    a3 += x[~m].sum()
    au += y[~m].sum()
k = 0.02 / (au / a3) ** 0.5  # 1 cm = 0,02 de UV antes de empacotar
# o que se vê de perto ganha texel; o que mora no escuro cede
DENSO = {"frente__corpo": 1.6, "tampa__corpo": 1.7, "chassi__corpo": 1.2, "frente__borracha": 1.4, "cartao__cartao": 1.4}
for o in assar:
    d = DENSO.get(o.name, 0.6 if o.name.endswith("__miolo") else 1.0)
    a = uvs(o)
    m = por_canto(o, tiras(o))
    a[~m] *= k * d
    a[m] *= np.array([0.35 * 0.02, 0.02 * 1.3], np.float32)  # tira: fininha na volta, folgada no perfil
    # cada objeto num canto próprio, para as tiras não se misturarem
    o.data.uv_layers["UVMap"].data.foreach_set("uv", a.ravel())
editar(lambda o: np.ones(len(o.data.polygons), bool))
bpy.ops.uv.select_all(action="SELECT")
bpy.ops.uv.pack_islands(rotate=True, rotate_method="AXIS_ALIGNED", scale=True, margin_method="FRACTION", margin=2.0 / SIZE, shape_method="CONCAVE")
bpy.ops.object.mode_set(mode="OBJECT")
print("atlas ocupado: %.0f%%" % (100 * sum(areas(o)[1].sum() for o in assar)), flush=True)
# deixa livre o canto branco das miudezas
for o in assar:
    d = o.data.uv_layers["UVMap"].data
    a = np.empty(len(d) * 2, np.float32)
    d.foreach_get("uv", a)
    d.foreach_set("uv", a * 0.992)
print("uv ok", len(assar), flush=True)
if SAMPLES == 0:
    sys.exit()

# oclusão, um grupo por vez, sem os vizinhos
img = bpy.data.images.new("ao", SIZE, SIZE, float_buffer=False, is_data=True)
img.generated_color = (1, 1, 1, 1)
for m in bpy.data.materials:
    if not m.use_nodes:
        continue
    n = m.node_tree.nodes.new("ShaderNodeTexImage")
    n.image = img
    m.node_tree.nodes.active = n
sc.render.engine = "CYCLES"
sc.cycles.device = "CPU"
sc.cycles.samples = SAMPLES
sc.world = sc.world or bpy.data.worlds.new("w")
sc.world.light_settings.distance = 3.2
sc.render.bake.margin = 3
sc.render.bake.use_clear = False
for g in groups:
    alvo = [o for o in assar if o.parent and o.parent.name == g]
    if not alvo:
        continue
    for o in tudo:
        dentro = o.parent.name == g and not o.get("decal") and o.data.materials[0].name != VIDRO
        o.hide_render = not dentro
    bpy.ops.object.select_all(action="DESELECT")
    for o in alvo:
        o.select_set(True)
    bpy.context.view_layer.objects.active = alvo[0]
    bpy.ops.object.bake(type="AO", use_clear=False, margin=3)
    print("ao", g, flush=True)


def pixels(i):
    a = np.empty(SIZE * SIZE * 4, np.float32)
    i.pixels.foreach_get(a)
    return a.reshape(SIZE, SIZE, 4)


ao = pixels(img)[:, :, 0].copy()

# quina: a normal com o canto arredondado contra a normal de verdade
img2 = bpy.data.images.new("quina", SIZE, SIZE, float_buffer=False, is_data=True)
img2.generated_color = (0, 0, 0, 1)
mt = bpy.data.materials.new("_quina")
mt.use_nodes = True
nt = mt.node_tree
nt.nodes.clear()
bv = nt.nodes.new("ShaderNodeBevel")
bv.samples = 8
bv.inputs["Radius"].default_value = 0.075
ge = nt.nodes.new("ShaderNodeNewGeometry")
dt = nt.nodes.new("ShaderNodeVectorMath")
dt.operation = "DOT_PRODUCT"
nt.links.new(bv.outputs[0], dt.inputs[0])
nt.links.new(ge.outputs["True Normal"], dt.inputs[1])
mr = nt.nodes.new("ShaderNodeMapRange")
mr.inputs["From Min"].default_value = 0.985
mr.inputs["From Max"].default_value = 0.72
nt.links.new(dt.outputs["Value"], mr.inputs["Value"])
em = nt.nodes.new("ShaderNodeEmission")
nt.links.new(mr.outputs["Result"], em.inputs["Color"])
ot = nt.nodes.new("ShaderNodeOutputMaterial")
nt.links.new(em.outputs[0], ot.inputs["Surface"])
tx = nt.nodes.new("ShaderNodeTexImage")
tx.image = img2
nt.nodes.active = tx
sc.cycles.samples = max(8, SAMPLES // 4)
guarda = {}
for o in tudo:
    if o.data.materials:
        guarda[o.name] = o.data.materials[0]
        o.data.materials[0] = mt
for g in groups:
    alvo = [o for o in assar if o.parent and o.parent.name == g]
    if not alvo:
        continue
    for o in tudo:
        o.hide_render = not (o.parent.name == g and not o.get("decal") and guarda[o.name].name != VIDRO)
    bpy.ops.object.select_all(action="DESELECT")
    for o in alvo:
        o.select_set(True)
    bpy.context.view_layer.objects.active = alvo[0]
    bpy.ops.object.bake(type="EMIT", use_clear=False, margin=3)
    print("quina", g, flush=True)
for o in tudo:
    if o.name in guarda:
        o.data.materials[0] = guarda[o.name]
qu = pixels(img2)[:, :, 0].copy()

px = np.ones((SIZE, SIZE, 4), np.float32)
px[:, :, 0] = ao
px[:, :, 1] = qu
px[:, :, 2] = 0
c = int(SIZE * 0.994)
px[c:, c:, 0] = 1
px[c:, c:, 1:3] = 0
fim = bpy.data.images.new("atlas", SIZE, SIZE, float_buffer=False, is_data=True)
fim.pixels.foreach_set(px.ravel())
fim.filepath_raw = os.path.join(os.path.abspath(out), "atlas.png")
fim.file_format = "PNG"
fim.save()

# exporta sem texturas: os materiais do site nascem pelo nome
for o in tudo:
    o.hide_render = False
for m in bpy.data.materials:
    if m.use_nodes:
        for n in [n for n in m.node_tree.nodes if n.type == "TEX_IMAGE"]:
            m.node_tree.nodes.remove(n)
bpy.ops.object.select_all(action="SELECT")
bpy.ops.export_scene.gltf(
    filepath=os.path.join(os.path.abspath(out), "camera.glb"),
    export_format="GLB", export_yup=True, export_apply=False, export_normals=True, export_tangents=False,
    export_texcoords=True, export_materials="EXPORT", export_animations=False, export_extras=False,
    export_cameras=False, export_lights=False, export_skins=False, export_morph=False,
)
print("glb", os.path.getsize(os.path.join(out, "camera.glb")) // 1024, "KB")
