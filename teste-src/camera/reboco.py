"""Reboco de desempenadeira: passadas curtas em leque, areia fina, furinhos.
python3 reboco.py saida.webp   (R,G = normal  B = mancha/altura)"""
import sys, os
import numpy as np
from PIL import Image
N = 1024
rng = np.random.default_rng(11)

def ruido(c0, c1, s):
    r = np.random.default_rng(s); f = np.fft.fft2(r.standard_normal((N, N)))
    k = np.hypot(np.fft.fftfreq(N)[:, None], np.fft.fftfreq(N)[None, :]) * N
    e = lambda x: 1 / (1 + np.exp(np.clip(-x, -60, 60)))
    g = np.real(np.fft.ifft2(f * e((k - c0) / (c0 * .15 + .3)) * e((c1 - k) / (c1 * .15 + .3))))
    return (g - g.mean()) / g.std()

h = np.zeros((N, N)); idade = np.zeros((N, N))
yy, xx = np.mgrid[0:N, 0:N].astype(np.float32)
fio = ruido(40, 200, 3)
for i in range(420):
    cx, cy = rng.uniform(0, N, 2); a = rng.normal(0.5, 0.75) + (np.pi if rng.random() < .5 else 0)
    L, W = rng.uniform(90, 230), rng.uniform(34, 78); curva = rng.uniform(-1, 1) * .0016
    dx = (xx - cx + N / 2) % N - N / 2; dy = (yy - cy + N / 2) % N - N / 2
    u = dx * np.cos(a) + dy * np.sin(a); v = -dx * np.sin(a) + dy * np.cos(a) - curva * u * u
    m = np.clip((1 - (u / L) ** 2) * 6, 0, 1) * np.clip((1 - np.abs(v / W)) * 9, 0, 1)
    if m.max() == 0: continue
    risco = np.interp(v, np.linspace(-W, W, 64), rng.standard_normal(64) * .16)      # fios no sentido da passada
    plano = rng.normal(0, .5) + v / W * rng.normal(0, .55) + u / L * rng.normal(0, .3)
    beira = np.exp(-((np.abs(v) - W * .93) / 2.4) ** 2) * rng.uniform(.0, .55)        # rebarba da massa
    op = rng.uniform(.45, .9)
    h = h * (1 - m * op) + (plano + risco + beira) * m * op
    idade = idade * (1 - m * .5) + rng.uniform(-1, 1) * m * .5
furo = np.clip((ruido(60, 160, 9) - 3.0) * .9, 0, 1)
hh = h * 3.1 + .55 * ruido(3, 12, 1) + .12 * fio + .10 * ruido(140, 380, 4) - 2.4 * furo
gx = (np.roll(hh, -1, 1) - np.roll(hh, 1, 1)) * .5; gy = (np.roll(hh, -1, 0) - np.roll(hh, 1, 0)) * .5
k = 1.25; inv = 1 / np.sqrt((gx * k) ** 2 + (gy * k) ** 2 + 1)
hn = (h - h.mean()) / h.std()
man = np.clip(.5 + .13 * hn + .12 * idade + .10 * ruido(1.5, 6, 6) + .04 * ruido(140, 380, 4) - .3 * furo, 0, 1)
o = np.stack([-gx * k * inv * .5 + .5, gy * k * inv * .5 + .5, man], -1)
Image.fromarray((o.clip(0, 1) * 255 + .5).astype('uint8')).save(sys.argv[1], quality=80, method=6)
print(os.path.getsize(sys.argv[1]) // 1024, 'KB')
