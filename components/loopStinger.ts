/*
 * Stinger do loop — a passagem do fim do site para o começo.
 *
 * Cada quadro é desenhado a partir do seu número, com sorteios fixos por
 * quadro: arrastar o scroll é arrastar a agulha de um vídeo, e voltar mostra
 * os mesmos quadros na ordem inversa. A sequência segue a referência
 * (pincelada azul → vazamento de luz → flash branco → pixel-sort →
 * datamosh → barras de cor → barrinha branca → preto), sem logo. O último quadro é preto: é nele que o site volta
 * ao topo, sem salto visível.
 */

/*
 * Quadros usados, na ordem. Os números são os da primeira montagem; ficaram
 * de fora as faíscas e os riscos verticais (6–8), a chapa de grão com
 * arranhões em X (22–27) e os quadros que só existiam para mostrar o logo.
 */
const MAP = [0, 2, 4, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 46, 47, 48, 49, 50, 51, 52];
export const STINGER_FRAMES = MAP.length;

const C = {
  blue: "#1f63f2",
  yellow: "#f5f03a",
  peach: "#f2c394",
  orange: "#f29a2e",
  lilac: "#f2a8f2",
  peri: "#94a8f2",
  sky: "#66aaf2",
  coral: "#f24a64",
  magenta: "#e2457a",
  cyan: "#7cf2f2",
  violet: "#5b46d6",
  white: "#f6f6f2",
  black: "#000000",
};

type Rnd = () => number;

function rng(seed: number): Rnd {
  let a = (seed * 2654435761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class LoopStinger {
  private ctx: CanvasRenderingContext2D;
  private W = 0;
  private H = 0;
  private tmp: HTMLCanvasElement; // rascunho para distorções
  private layer: HTMLCanvasElement; // camada da pincelada
  private grain: HTMLCanvasElement[] = [];

  constructor(private canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext("2d")!;
    this.tmp = document.createElement("canvas");
    this.layer = document.createElement("canvas");
    for (let k = 0; k < 3; k++) {
      const g = document.createElement("canvas");
      g.width = g.height = 192;
      const gx = g.getContext("2d")!;
      const id = gx.createImageData(192, 192);
      const r = rng(900 + k);
      for (let i = 0; i < id.data.length; i += 4) {
        const v = r() * 255;
        id.data[i] = id.data[i + 1] = id.data[i + 2] = v;
        id.data[i + 3] = 255;
      }
      gx.putImageData(id, 0, 0);
      this.grain.push(g);
    }
  }

  /** Ajusta a resolução interna: metade da tela, no máximo 960 de largura. */
  resize(vw: number, vh: number) {
    const W = Math.round(Math.min(960, Math.max(360, vw * 0.6)));
    const H = Math.round((W * vh) / vw);
    if (W === this.W && H === this.H) return;
    this.W = this.canvas.width = this.tmp.width = W;
    this.H = this.canvas.height = this.tmp.height = H;
    this.layer.width = W;
    this.layer.height = H;
  }

  // ── peças ───────────────────────────────────────────────────────────

  private bg(color: string, a = 1) {
    const x = this.ctx;
    x.globalAlpha = a;
    x.fillStyle = color;
    x.fillRect(0, 0, this.W, this.H);
    x.globalAlpha = 1;
  }

  private grad(stops: [number, string][], x0: number, y0: number, x1: number, y1: number) {
    const x = this.ctx;
    const g = x.createLinearGradient(x0 * this.W, y0 * this.H, x1 * this.W, y1 * this.H);
    stops.forEach(([o, c]) => g.addColorStop(o, c));
    x.fillStyle = g;
    x.fillRect(0, 0, this.W, this.H);
  }

  private glow(cx: number, cy: number, r: number, color: string, a = 1) {
    const x = this.ctx;
    const g = x.createRadialGradient(cx * this.W, cy * this.H, 0, cx * this.W, cy * this.H, r * this.W);
    g.addColorStop(0, color);
    g.addColorStop(1, "rgba(0,0,0,0)");
    x.globalAlpha = a;
    x.fillStyle = g;
    x.fillRect(0, 0, this.W, this.H);
    x.globalAlpha = 1;
  }

  private noise(a: number, f: number, mode: GlobalCompositeOperation = "overlay") {
    const x = this.ctx;
    const g = this.grain[f % 3];
    x.save();
    x.globalAlpha = a;
    x.globalCompositeOperation = mode;
    const pat = x.createPattern(g, "repeat")!;
    x.translate((f * 37) % 192, (f * 91) % 192);
    x.fillStyle = pat;
    x.fillRect(-192, -192, this.W + 384, this.H + 384);
    x.restore();
  }

  /** Pincelada: massa macia, borda esfiapada, textura de tinta e rastro de movimento. */
  private brush(r: Rnd, pts: [number, number][], width: number, color: string, blur = 0) {
    const L = this.layer.getContext("2d")!;
    const P = pts.map(([a, b]) => [a * this.W, b * this.H] as [number, number]);
    const w = width * this.W;
    const path = (o: number, j: number) => {
      L.beginPath();
      P.forEach(([a, b], i) => {
        const jx = a + o * 0.6 + (r() - 0.5) * j;
        const jy = b + o + (r() - 0.5) * j;
        if (i) L.lineTo(jx, jy);
        else L.moveTo(jx, jy);
      });
    };
    L.setTransform(1, 0, 0, 1, 0, 0);
    L.globalCompositeOperation = "source-over";
    L.globalAlpha = 1;
    L.filter = "none";
    L.clearRect(0, 0, this.W, this.H);
    L.lineCap = "round";
    L.lineJoin = "round";
    L.strokeStyle = color;
    // borda macia, sem brilho: um contorno levemente desfocado e opaco
    L.filter = `blur(${Math.max(1, w * 0.015)}px)`;
    L.lineWidth = w * 0.98;
    path(0, w * 0.06);
    L.stroke();
    L.filter = "none";
    // corpo
    L.globalAlpha = 1;
    for (let k = 0; k < 3; k++) {
      L.lineWidth = w * (0.82 + r() * 0.12);
      path((r() - 0.5) * w * 0.12, w * 0.05);
      L.stroke();
    }
    // fios de cerda escapando pelas bordas
    for (let k = 0; k < 10; k++) {
      L.lineWidth = 0.6 + r() * 1.2;
      L.globalAlpha = 0.2 + r() * 0.35;
      path((r() < 0.5 ? -1 : 1) * w * (0.34 + r() * 0.1), 2);
      L.stroke();
    }
    // textura de tinta: grão escurece e clareia por dentro do traço
    L.globalAlpha = 0.22;
    L.globalCompositeOperation = "source-atop";
    L.fillStyle = L.createPattern(this.grain[0], "repeat")!;
    L.fillRect(0, 0, this.W, this.H);
    // poucas falhas curtas de pincel seco
    L.globalCompositeOperation = "destination-out";
    for (let k = 0; k < 7; k++) {
      L.lineWidth = 1 + r() * w * 0.03;
      L.globalAlpha = 0.25 + r() * 0.4;
      const a = Math.floor(r() * (P.length - 1));
      const o = (r() - 0.5) * w * 0.8;
      L.beginPath();
      L.moveTo(P[a][0] + o * 0.6, P[a][1] + o);
      const t = 0.3 + r() * 0.5;
      L.lineTo(P[a][0] + (P[a + 1][0] - P[a][0]) * t + o * 0.6, P[a][1] + (P[a + 1][1] - P[a][1]) * t + o);
      L.stroke();
    }
    L.globalCompositeOperation = "source-over";
    L.globalAlpha = 1;
    const x = this.ctx;
    x.save();
    if (blur) {
      // rastro de movimento: cópias deslocadas no sentido do traço
      const [a, b] = P[0];
      const [c, d] = P[P.length - 1];
      const len = Math.hypot(c - a, d - b) || 1;
      x.filter = `blur(${blur * 0.5}px)`;
      for (let k = 1; k <= 4; k++) {
        x.globalAlpha = 0.22;
        x.drawImage(this.layer, ((c - a) / len) * blur * k * 2, ((d - b) / len) * blur * k * 2);
      }
      x.globalAlpha = 1;
      x.filter = `blur(${blur * 0.35}px)`;
    }
    x.drawImage(this.layer, 0, 0);
    x.restore();
  }

  /** Pixel-sort: massa que "derrete" em degraus, arrastada em fileiras horizontais. */
  private pixelSort(r: Rnd, o: { x0: number; x1: number; base: number; top: number; cols: string[]; step?: number; stairs?: number }) {
    const L = this.layer.getContext("2d")!;
    L.setTransform(1, 0, 0, 1, 0, 0);
    L.globalCompositeOperation = "source-over";
    L.globalAlpha = 1;
    L.filter = "none";
    L.clearRect(0, 0, this.W, this.H);
    const step = Math.max(2, Math.round(this.W * (o.step ?? 0.003)));
    const X0 = o.x0 * this.W;
    const X1 = o.x1 * this.W;
    const jump = (o.stairs ?? 9) / Math.max(1, (X1 - X0) / step);
    let lvl = o.top + (o.base - o.top) * (0.2 + r() * 0.4);
    for (let px = X0; px < X1; px += step) {
      lvl += (r() - 0.5) * 0.006;
      if (r() < jump) lvl += (r() - 0.55) * (o.base - o.top) * 0.35; // degrau
      lvl = Math.min(o.base - 0.03, Math.max(o.top, lvl));
      const top = lvl * this.H;
      const bot = o.base * this.H;
      const g = L.createLinearGradient(0, top, 0, bot);
      const k = (r() - 0.5) * 0.08;
      o.cols.forEach((c, j) => g.addColorStop(Math.min(1, Math.max(0, j / (o.cols.length - 1) + k)), c));
      L.fillStyle = g;
      L.fillRect(px, top, step + 0.5, bot - top);
    }
    // grão por dentro da massa
    L.globalCompositeOperation = "source-atop";
    L.globalAlpha = 0.3;
    L.fillStyle = L.createPattern(this.grain[1], "repeat")!;
    L.fillRect(0, 0, this.W, this.H);
    L.globalCompositeOperation = "source-over";
    L.globalAlpha = 1;
    // cola no quadro em fileiras, cada uma arrastada para o lado
    const x = this.ctx;
    let y = Math.floor(o.top * this.H) - 4;
    const Y1 = Math.ceil(o.base * this.H);
    while (y < Y1) {
      const h = 2 + Math.floor(r() * 7);
      const sh = r() < 0.35 ? (r() - 0.5) * this.W * 0.1 : (r() - 0.5) * 4;
      x.drawImage(this.layer, 0, y, this.W, h, sh, y, this.W, h);
      y += h;
    }
  }

  /** Datamosh: copia faixas do próprio quadro e estica na horizontal. */
  private mosh(r: Rnd, n: number, amt: number) {
    const t = this.tmp.getContext("2d")!;
    t.clearRect(0, 0, this.W, this.H);
    t.drawImage(this.canvas, 0, 0);
    const x = this.ctx;
    for (let i = 0; i < n; i++) {
      const y = r() * this.H;
      const h = 2 + r() * this.H * 0.08;
      const sx = r() * this.W * 0.6;
      const sw = this.W * (0.05 + r() * 0.3);
      x.drawImage(this.tmp, sx, y, sw, h, sx + (r() - 0.5) * amt * this.W, y, sw * (1 + r() * 3 * amt), h);
    }
  }

  private bwBlocks(r: Rnd, y0: number, y1: number) {
    const x = this.ctx;
    for (let i = 0; i < 90; i++) {
      const w = this.W * (0.004 + r() * 0.05);
      const h = this.H * (0.01 + r() * 0.12);
      x.fillStyle = r() < 0.6 ? C.white : C.black;
      x.fillRect(r() * this.W, this.H * (y0 + r() * (y1 - y0)), w, h);
    }
  }

  private scribble(r: Rnd, cx: number, cy: number, s: number, color: string, loops = 3) {
    const x = this.ctx;
    x.save();
    x.strokeStyle = color;
    x.lineWidth = 1.2;
    x.globalAlpha = 0.9;
    x.beginPath();
    let px = cx * this.W;
    let py = cy * this.H;
    x.moveTo(px, py);
    for (let i = 0; i < loops * 2; i++) {
      const up = i % 2 === 0;
      const nx = px + (r() * 0.4 + 0.2) * s * this.W * (up ? 1 : 0.3);
      const ny = py + (up ? -1 : 1) * s * this.H * (0.8 + r() * 0.8);
      x.quadraticCurveTo(px + (nx - px) * 0.2, ny, nx, ny);
      px = nx;
      py = ny;
    }
    x.stroke();
    x.restore();
  }

  private bar(y: number, h: number, color: string, x0 = 0, x1 = 1, torn = 0, r?: Rnd) {
    const x = this.ctx;
    x.fillStyle = color;
    x.fillRect(x0 * this.W, y * this.H, (x1 - x0) * this.W, h * this.H);
    if (torn && r) {
      // borda de cima rasgada
      for (let px = x0 * this.W; px < x1 * this.W; px += 3) {
        const d = r() * torn * this.H;
        x.fillRect(px, y * this.H - d, 3, d);
      }
    }
  }

  // ── a sequência ─────────────────────────────────────────────────────

  /**
   * Desenha o quadro f (0 … STINGER_FRAMES-1). `jolt` (0–1) vem da
   * velocidade do scroll e soma um tranco de glitch por cima.
   */
  draw(n: number, jolt = 0) {
    const f = MAP[Math.max(0, Math.min(MAP.length - 1, n))];
    const x = this.ctx;
    const W = this.W;
    const H = this.H;
    const r = rng(f * 7919 + 13);
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.globalAlpha = 1;
    x.globalCompositeOperation = "source-over";
    x.filter = "none";
    x.clearRect(0, 0, W, H);

    // 0–5: o site escurece
    if (f <= 5) {
      this.bg(C.black, Math.min(1, 0.25 + f * 0.25));
    }
    // 9–13: pincelada azul entra na diagonal; pêssego embaixo; motion blur
    else if (f <= 13) {
      this.bg(C.black);
      const k = (f - 9) / 4;
      const blur = f >= 12 ? (f - 11) * 4 : 0;
      this.brush(r, [[1.05, -0.1], [0.55 - k * 0.3, 0.25 + k * 0.1], [0.75, 0.32], [0.2 - k * 0.15, 0.62]], 0.12 + k * 0.1, C.blue, blur);
      if (f >= 10) this.brush(r, [[-0.05, 0.95], [0.25 + k * 0.1, 0.9], [0.45, 0.97]], 0.04, C.peach, blur * 0.5);
      if (f >= 12) this.bar(0.88, 0.14, C.white, 0, 0.6 + k * 0.2, 0.02, r);
    }
    // 14: cinza, zigue-zague azul, base branca
    else if (f === 14) {
      this.grad([[0, "#8a8a88"], [0.5, "#2a2a2a"], [1, "#050505"]], 0, 0, 1, 0.3);
      this.brush(r, [[0.15, 0.62], [0.3, 0.25], [0.38, 0.65], [0.55, 0.22], [0.62, 0.6], [0.78, 0.3]], 0.07, C.blue);
      this.bar(0.86, 0.16, C.white, 0, 1, 0.03, r);
    }
    // 15–17: vazamento de luz laranja → amarelo → flash branco
    else if (f <= 17) {
      if (f === 15) {
        this.grad([[0, "#2a1a0a"], [0.45, C.orange], [1, "#6b3d1a"]], 0, 0, 1, 0.2);
        this.brush(r, [[-0.05, 0.85], [0.3, 0.7], [0.45, 0.95]], 0.18, "#fff4e6", 6);
        this.glow(0.7, 0.3, 0.6, "#ffd9a0", 0.7);
      } else if (f === 16) {
        this.grad([[0, "#fffdf6"], [0.45, "#fbe9a8"], [0.8, C.yellow], [1, "#e0a020"]], 0, 0.6, 1, 0.1);
        this.glow(0.25, 0.75, 0.5, "#ffffff", 0.8);
      } else this.bg("#fffefa");
    }
    // 18–19: lilás → periwinkle, com uma pincelada branca de luz
    else if (f <= 19) {
      if (f === 18) {
        this.grad([[0, "#fbe4fb"], [0.5, C.lilac], [1, "#c9b6f5"]], 0, 0, 1, 1);
        this.glow(0.4, 0.8, 0.5, "#ffffff", 0.7);
      } else {
        this.grad([[0, C.peri], [0.6, "#b7c4f7"], [1, C.sky]], 0, 0, 1, 1);
        this.brush(r, [[-0.1, 0.75], [0.35, 0.45], [0.7, 0.6], [1.1, 0.25]], 0.22, "#ffffff", 10);
      }
    }
    // 20: azul/violeta escuro, a luz se apagando
    else if (f <= 29) {
      this.grad([[0, "#1a1d6a"], [0.5, "#0a0a20"], [1, "#000"]], 0.2, 0, 0.5, 1);
      this.glow(0.1, 0.8, 0.5, C.violet, 0.8);
      this.glow(0.9, 0.1, 0.4, "#3a5bd8", 0.7);
      this.noise(0.12, f);
    }
    // 30–33: pixel-sort rosa/azul sobe de baixo
    else if (f <= 33) {
      this.bg(C.black);
      const k = (f - 30) / 3;
      this.pixelSort(r, { x0: 0.38 - k * 0.38, x1: 0.68, base: 1, top: 0.75 - k * 0.45, cols: [C.sky, C.blue, C.magenta, C.lilac] });
      if (f === 33) this.mosh(r, 14, 0.25);
    }
    // 34–35: o pixel-sort toma a esquerda
    else if (f <= 35) {
      this.bg(C.black);
      this.pixelSort(r, { x0: 0, x1: 0.45, base: 1, top: 0.05, cols: [C.cyan, C.blue, C.magenta, C.coral], stairs: 14 });
      this.noise(0.15, f);
    }
    // 36–37: risco magenta na lateral, rabisco amarelo embaixo
    else if (f <= 37) {
      this.bg(C.black);
      x.save();
      x.fillStyle = C.magenta;
      x.globalAlpha = 0.85;
      x.beginPath();
      x.moveTo(W * 0.74, 0);
      x.lineTo(W * 0.76, 0);
      x.lineTo(W * (0.79 + (f - 36) * 0.02), H);
      x.lineTo(W * (0.75 + (f - 36) * 0.02), H);
      x.closePath();
      x.fill();
      x.restore();
      this.scribble(r, 0.44, 0.92, 0.06, C.yellow, 3);
      if (f === 36) this.pixelSort(r, { x0: 0, x1: 0.2, base: 1, top: 0.6, cols: [C.yellow, C.magenta, C.blue] });
    }
    // 38–40: datamosh — faixas de cor arrastadas, blocos P&B, borrão branco
    else if (f <= 40) {
      this.bg(C.black);
      if (f === 39) {
        this.glow(0.2, 0.75, 0.35, "#ffffff", 0.55);
        this.glow(0.55, 0.45, 0.18, "#ffffff", 0.5);
      } else {
        this.pixelSort(r, { x0: 0.1, x1: 0.9, base: 0.55, top: 0.42, cols: [C.white, C.sky, C.blue], stairs: 20 });
        this.bwBlocks(r, 0.72, 1);
        if (f === 40) this.pixelSort(r, { x0: 0.25, x1: 0.55, base: 0.45, top: 0.3, cols: [C.cyan, C.blue, C.magenta] });
      }
      this.mosh(r, 16, 0.3);
    }
    // 41–42: faixa de "fita" branca arrastada
    else if (f <= 42) {
      this.bg(C.black);
      x.save();
      x.filter = "blur(2px)";
      this.grad([[0, "rgba(0,0,0,0)"], [0.25, "#dfe6ff"], [0.75, "#ffffff"], [1, "rgba(0,0,0,0)"]], 0, 0.15, 0, 0.85);
      x.restore();
      this.noise(0.35, f);
      this.mosh(r, 24, 0.5);
    }
    // 43: linha no topo, barras de pixel-sort verticais
    else if (f === 43) {
      this.bg(C.black);
      this.grad([[0, "#2a3270"], [0.25, "#000"]], 0, 0, 0, 1);
      this.bar(0.06, 0.003, "#cfd6ff");
      for (let i = 0; i < 26; i++) {
        x.fillStyle = r() < 0.5 ? "#e8e8e8" : "#7a7a7a";
        x.fillRect(W * (0.2 + r() * 0.6), H * (0.55 + r() * 0.1), 2 + r() * 8, H * (0.2 + r() * 0.3));
      }
    }
    // 44: rabiscos de luz no escuro
    else if (f <= 45) {
      this.bg(C.black);
      this.scribble(r, 0.47, 0.75, 0.18, C.yellow, 2);
      this.scribble(r, 0.5, 0.72, 0.16, C.sky, 2);
      this.scribble(r, 0.52, 0.78, 0.15, C.lilac, 2);
    }
    // 46–49: barras de cor varrendo de baixo (azul, coral, amarelo, ciano)
    else if (f <= 49) {
      this.bg(C.black);
      const col = [C.blue, C.coral, C.yellow, C.cyan][f - 46];
      this.bar(0.68 - (f - 46) * 0.03, 0.06, col);
      this.bar(0.76 - (f - 46) * 0.03, 0.24, col, 0, 1, 0.025, r);
      if (f <= 47) this.scribble(r, 0.42, 0.68, 0.1, C.orange, 2);
    }
    // 50–51: bloco coral encolhe; barrinha branca
    else if (f <= 51) {
      this.bg(C.black);
      if (f === 50) this.bar(0.6, 0.06, C.coral, 0.32, 0.68, 0.02, r);
      else this.bar(0.62, 0.012, C.white, 0.46, 0.54);
    }
    // 52: preto — o corte acontece aqui
    else this.bg(C.black);

    // tranco extra quando o scroll corre: faixas do quadro deslocadas
    if (jolt > 0.05 && f > 4 && f < 52) this.mosh(rng(f * 31 + Math.floor(performance.now() / 42)), Math.round(4 + jolt * 14), 0.15 + jolt * 0.4);
  }
}
