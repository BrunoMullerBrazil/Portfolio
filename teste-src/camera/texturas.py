"""
Texturas da câmera, desenhadas em numpy (nada de banco de imagem).

    python camera/texturas.py pasta/

pintura.webp   grão da pintura do magnésio   RG = normal, B = rugosidade   1,6 cm
borracha.webp  granulado do punho            RG = normal, B = rugosidade   2,4 cm
uso.webp       marcas de uso                 R = manchas, G = riscos, B = poeira   8 cm
placa.webp     circuito                      R = trilhas, G = ouro, B = serigrafia
"""
import os
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

out = sys.argv[1]
os.makedirs(out, exist_ok=True)
rng = np.random.default_rng(23)


def ruido(n, corte0, corte1, seed):
    """ruído que emenda nas bordas, só com as frequências entre os dois cortes"""
    r = np.random.default_rng(seed)
    f = np.fft.fft2(r.standard_normal((n, n)))
    fx = np.fft.fftfreq(n)[:, None] * n
    fy = np.fft.fftfreq(n)[None, :] * n
    k = np.hypot(fx, fy)
    w = 1 / (1 + np.exp(-(k - corte0) / (corte0 * 0.12 + 0.3))) * (1 / (1 + np.exp((k - corte1) / (corte1 * 0.12 + 0.3))))
    g = np.real(np.fft.ifft2(f * w))
    return (g - g.mean()) / g.std()


def normal(h, forca):
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * 0.5 * forca
    dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * 0.5 * forca
    inv = 1 / np.sqrt(dx * dx + dy * dy + 1)
    return -dx * inv, dy * inv


def salva(nome, r, g, b, q=90):
    a = np.stack([r, g, b], -1)
    Image.fromarray(np.clip(a * 255 + 0.5, 0, 255).astype(np.uint8)).save(os.path.join(out, nome), quality=q, method=6)
    print(nome, os.path.getsize(os.path.join(out, nome)) // 1024, "KB")


def borra(h, s):
    n = h.shape[0]
    fx = np.fft.fftfreq(n)[:, None]
    fy = np.fft.fftfreq(n)[None, :]
    return np.real(np.fft.ifft2(np.fft.fft2(h) * np.exp(-2 * (np.pi * s) ** 2 * (fx**2 + fy**2))))


# pintura eletrostática: calombos miúdos e irregulares, com poros
n = 512
h = 0.70 * ruido(n, 34, 66, 1) + 0.42 * ruido(n, 60, 130, 2) + 0.05 * ruido(n, 6, 16, 3)
h = np.tanh(h * 0.9)
poro = np.clip(ruido(n, 50, 100, 4) - 2.3, 0, 1)
h -= poro * 1.4
nx, ny = normal(borra(h, 0.9), 1.35)
rug = np.clip(0.5 + 0.05 * ruido(n, 4, 14, 5) + 0.12 * h + poro * 0.5, 0, 1)
salva("pintura.webp", nx * 0.5 + 0.5, ny * 0.5 + 0.5, rug, 88)

# borracha: granulado de couro, células de ~1 mm com vale entre elas
cells = 21
pts = []
for i in range(cells):
    for j in range(cells):
        ox = 0.5 if j % 2 else 0.0
        pts.append(((i + 0.5 + ox + rng.uniform(-0.30, 0.30)) / cells % 1, (j + 0.5 + rng.uniform(-0.30, 0.30)) / cells))
pts = np.array(pts)
yy, xx = np.mgrid[0:n, 0:n] / n
f1 = np.full((n, n), 9.0)
f2 = np.full((n, n), 9.0)
alt = np.zeros((n, n))
for k, (px, py) in enumerate(pts):
    dx = np.abs(xx - px)
    dx = np.minimum(dx, 1 - dx)
    dy = np.abs(yy - py)
    dy = np.minimum(dy, 1 - dy)
    d = np.hypot(dx, dy)
    novo = d < f1
    f2 = np.where(novo, f1, np.minimum(f2, d))
    alt = np.where(novo, 0.82 + 0.36 * ((k * 0.61803) % 1), alt)
    f1 = np.where(novo, d, f1)
borda = (f2 - f1) * cells
cupula = np.clip(1 - (f1 * cells / 0.78) ** 2, 0, 1)
hb = np.clip(borda / 0.34, 0, 1) ** 0.7 * (0.55 + 0.45 * cupula) * alt
hb = borra(hb, 1.5) + 0.035 * ruido(n, 40, 110, 8)
nx, ny = normal(hb, 7.5)
rug = np.clip(0.80 - 0.26 * borra(np.clip(borda / 0.34, 0, 1) * cupula, 1.2) + 0.05 * ruido(n, 20, 60, 9), 0, 1)
salva("borracha.webp", nx * 0.5 + 0.5, ny * 0.5 + 0.5, rug, 88)

# uso: manchas de dedo, riscos finos, poeira
m = 1024
mancha = np.clip(0.5 + 0.22 * ruido(m, 2, 7, 11) + 0.10 * ruido(m, 10, 26, 12), 0, 1)
S = 2
im = Image.new("L", (m * S, m * S), 0)
d = ImageDraw.Draw(im)
for _ in range(210):
    x, y = rng.uniform(0, m * S, 2)
    a = rng.normal(0.5, 0.5) if rng.random() < 0.7 else rng.uniform(0, np.pi)
    L = min(rng.exponential(150) + 24, 760)
    giro = rng.normal(0, 0.16)  # quanto o risco inteiro entorta, em radianos
    p = [(x, y)]
    for _s in range(12):
        x += np.cos(a) * L / 12
        y += np.sin(a) * L / 12
        a += giro / 12
        p.append((x, y))
    v = int(rng.uniform(50, 235))
    for ox in (-m * S, 0, m * S):
        for oy in (-m * S, 0, m * S):
            if -L < p[0][0] + ox < m * S + L and -L < p[0][1] + oy < m * S + L:
                d.line([(a_ + ox, b_ + oy) for a_, b_ in p], fill=v, width=int(rng.choice([1, 1, 2, 2, 3])))
risco = np.asarray(im.resize((m, m), Image.LANCZOS), np.float32) / 255
im = Image.new("L", (m, m), 0)
d = ImageDraw.Draw(im)
for _ in range(900):
    x, y = rng.uniform(0, m, 2)
    r = rng.choice([0.4, 0.5, 0.7, 1.1], p=[0.5, 0.3, 0.16, 0.04])
    d.ellipse([x - r, y - r, x + r, y + r], fill=int(rng.uniform(80, 255)))
for _ in range(46):  # fiapos
    x, y = rng.uniform(20, m - 20, 2)
    a = rng.uniform(0, 6.28)
    p = [(x, y)]
    for _s in range(7):
        a += rng.normal(0, 0.45)
        x += np.cos(a) * 2.6
        y += np.sin(a) * 2.6
        p.append((x, y))
    d.line(p, fill=150, width=1)
poeira = np.asarray(im, np.float32) / 255
salva("uso.webp", mancha, risco, poeira, 80)

# placa: x de −6,75 a 4,05 cm, z de −2,86 a 1,80 cm (mesmo sistema do modelo)
X0, X1, Z0, Z1 = -6.75, 4.05, -2.86, 1.80
W = 1536
K = W / (X1 - X0)
H = int(round((Z1 - Z0) * K))
SS = 2
tr = Image.new("L", (W * SS, H * SS), 0)
au = Image.new("L", (W * SS, H * SS), 0)
se = Image.new("L", (W * SS, H * SS), 0)
dt, da, ds = ImageDraw.Draw(tr), ImageDraw.Draw(au), ImageDraw.Draw(se)
P = lambda x, z: ((x - X0) * K * SS, (Z1 - z) * K * SS)
cm = K * SS


def via(x, z, r=0.038):
    a, b = P(x, z)
    r *= cm
    da.ellipse([a - r, b - r, a + r, b + r], fill=255)
    dt.ellipse([a - r * 1.5, b - r * 1.5, a + r * 1.5, b + r * 1.5], fill=150)
    r *= 0.45
    da.ellipse([a - r, b - r, a + r, b + r], fill=0)


def trilha(p, w=0.028):
    dt.line([P(*q) for q in p], fill=255, width=max(1, int(w * cm)), joint="curve")


def rota(x, z, passos, dx, dz, w=0.028, fim=True):
    p = [(x, z)]
    for tipo, L in passos:
        if tipo == "r":
            x, z = x + dx * L, z + dz * L
        elif tipo == "+":
            x, z = x + (dx or 1) * L * 0.7071, z + (dz or 1) * L * 0.7071
        elif tipo == "-":
            x, z = x + (dx or -1) * L * 0.7071, z + (dz or -1) * L * 0.7071
        p.append((x, z))
    trilha(p, w)
    if fim:
        via(x, z)


# leque do processador (centro −4,95, −0,30): barramentos que saem juntos
cx, cz, hw = -4.95, -0.30, 1.08
for lado in range(4):
    for i in range(22):
        t = (i - 10.5) * 0.088
        d0 = 0.10 + 0.035 * (i % 3)
        L1 = 0.16 + abs(i - 10.5) * 0.030
        L2 = rng.uniform(0.35, 1.2)
        s = 1 if i > 10 else -1
        if lado == 0:
            p = [(cx + hw, cz + t), (cx + hw + L1, cz + t), (cx + hw + L1 + 0.22, cz + t + s * 0.22), (cx + hw + L1 + 0.22 + L2, cz + t + s * 0.22)]
        elif lado == 1:
            p = [(cx - hw, cz + t), (cx - hw - L1 * 0.7, cz + t), (cx - hw - L1 * 0.7 - 0.14, cz + t + s * 0.14), (cx - hw - L1 * 0.7 - 0.14 - L2 * 0.32, cz + t + s * 0.14)]
        elif lado == 2:
            p = [(cx + t, cz + hw), (cx + t, cz + hw + L1), (cx + t + s * 0.2, cz + hw + L1 + 0.2), (cx + t + s * 0.2, cz + hw + L1 + 0.2 + L2 * 0.45)]
        else:
            p = [(cx + t, cz - hw), (cx + t, cz - hw - L1 * 0.8), (cx + t + s * 0.12, cz - hw - L1 * 0.8 - 0.12), (cx + t + s * 0.12, cz - hw - L1 * 0.8 - 0.12 - L2 * 0.4)]
        trilha(p)
        via(*p[-1])
# barramentos longos atrás do sensor e na aba direita
for i in range(18):
    z = 1.62 - i * 0.055
    trilha([(-3.0, z), (2.9 - i * 0.03, z), (3.25 - i * 0.03, z - 0.35), (3.25 - i * 0.03, z - 0.6)], 0.024)
for i in range(20):
    z = -2.70 + i * 0.05
    trilha([(-3.6 + i * 0.05, z), (2.6 + i * 0.02, z), (2.95 + i * 0.02, z + 0.35), (3.9 - i * 0.01, z + 0.35)], 0.024)
for i in range(110):
    via(rng.uniform(X0 + 0.15, X1 - 0.15), rng.uniform(Z0 + 0.12, Z1 - 0.15), rng.choice([0.026, 0.032, 0.040]))
for i in range(70):
    x, z = rng.uniform(X0 + 0.3, X1 - 0.6), rng.uniform(Z0 + 0.2, Z1 - 0.3)
    dx, dz = rng.choice([(1, 0), (-1, 0), (0, 1), (0, -1)])
    rota(x, z, [("r", rng.uniform(0.15, 0.6)), (rng.choice(["+", "-"]), rng.uniform(0.1, 0.3)), ("r", rng.uniform(0.1, 0.7))], dx, dz)
# contorno de serigrafia dos componentes
for x, z, w, h in ((-4.95, -0.30, 2.36, 2.36), (-4.10, -2.10, 1.42, 0.94), (-5.60, -2.05, 1.32, 0.94), (3.42, -1.55, 1.10, 1.24), (3.30, 0.0, 1.06, 1.10)):
    a, b = P(x - w / 2, z + h / 2)
    c, e = P(x + w / 2, z - h / 2)
    ds.rectangle([a, b, c, e], outline=255, width=max(1, int(0.016 * cm)))
try:
    fo = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf", int(0.125 * cm))
    fg = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf", int(0.20 * cm))
except Exception:
    fo = fg = ImageFont.load_default()
for t, x, z, f in (("U1", -6.14, 0.98, fo), ("U2", -3.36, -1.66, fo), ("U3", -4.90, -1.56, fo), ("C14", -6.62, -1.16, fo), ("R23", -6.62, -0.86, fo), ("L4", -6.60, 1.24, fo), ("J1", -3.38, 0.86, fo), ("TP7", 3.62, 0.50, fo), ("Q3", 2.98, 1.44, fo), ("MULLER 13-23", -6.62, -2.36, fg)):
    ds.text(P(x, z), t, fill=235, font=f)
for i in range(46):
    x, z = rng.uniform(X0 + 0.2, X1 - 0.4), rng.uniform(Z0 + 0.2, Z1 - 0.2)
    ds.text(P(x, z), rng.choice(list("CRLQD")) + str(rng.integers(1, 99)), fill=190, font=fo)
red = lambda i: np.asarray(i.resize((W, H), Image.LANCZOS), np.float32) / 255
salva("placa.webp", red(tr), red(au), red(se), 82)
