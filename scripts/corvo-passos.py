"""Monta public/corvo/passos.webp: oito quadros do corvo andando, a partir do
idle.webp. O corpo é o desenho original; as pernas são recortadas dele e
recolocadas em cada fase do passo. Uso: python3 scripts/corvo-passos.py"""
from pathlib import Path
import numpy as np
from PIL import Image

D = Path(__file__).resolve().parent.parent / "public" / "corvo"
a = np.asarray(Image.open(D / "idle.webp").convert("RGBA"))
H, W = a.shape[:2]
CUT = 364  # daqui para baixo só há pernas
Q = 6      # passo da grade de pixels
MID = 178  # centro entre as duas pernas

body = a.copy()
body[CUT:] = 0


def leg(x0, x1, shade):
    l = np.zeros_like(a)
    l[CUT:, x0:x1] = a[CUT:, x0:x1]
    l[CUT - 36:CUT] = l[CUT + 4]  # a canela sobe por trás do corpo
    l[..., :3] = (l[..., :3] * shade).astype(np.uint8)
    return l, (x0 + x1) // 2


near, far = leg(190, 266, 1.0), leg(94, 172, 0.62)
# oito fases: apoio (o pé recua com o chão) e balanço (o pé volta por cima)
FOOT = [(42, 0), (14, 0), (-14, 0), (-42, 0), (-42, 12), (-12, 24), (18, 24), (42, 12)]
BOB = [0, -4, -9, -4]  # o desenho só tem 9 px livres acima do topete


def put(dst, src):
    m = src[..., 3] > 127
    dst[m] = src[m]


def pose(l, cx, off, lift):
    out = np.zeros_like(a)
    base = MID - cx + 8
    for y in range(CUT - 36, H):
        k = min(1.0, max(0.0, (y - (CUT - 36)) / 66))  # inclina da coxa ao pé
        dx = base + round(off * (0.35 + 0.65 * k) / Q) * Q
        if 0 <= y - lift < H:
            out[y - lift] = np.roll(l[y], dx, axis=0)
    return out


sheet = np.zeros((H, W * 8, 4), np.uint8)
for i in range(8):
    f = np.zeros_like(a)
    put(f, pose(*far, *FOOT[(i + 4) % 8]))
    put(f, pose(*near, *FOOT[i]))
    b = np.roll(body, BOB[i % 4], axis=0)
    # topete e fumaça ficam para trás quando o corpo sobe
    if BOB[i % 4] < 0:
        top = 44 + BOB[i % 4]
        b[:top, :200] = np.roll(b[:top, :200], -Q, axis=1)
        b[:96, 340:] = np.roll(b[:96, 340:], -Q, axis=1)
    put(f, b)
    sheet[:, i * W:(i + 1) * W] = f
sheet[..., 3] = np.where(sheet[..., 3] > 127, 255, 0)
im = Image.fromarray(sheet).quantize(96, method=Image.Quantize.FASTOCTREE).convert("RGBA")
im.save(D / "passos.webp", lossless=True, method=6)
