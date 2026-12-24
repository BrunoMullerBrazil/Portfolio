// O palco: a rolagem vira ponto de vista e luz. Textos entram e saem em corte seco.
// O 3D chega depois; até lá a página já funciona com a frase chapada na cor da parede.
import { CAPS, CORES } from "./roteiro.js";
import { estadoBase, junta, copia, mistura } from "./estado.js";

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const html = document.documentElement;
const G = Math.PI / 180;
const prende = (x, a, b) => Math.min(b, Math.max(a, x));
const volta = (a) => ((((a + 180) % 360) + 360) % 360) - 180;
const macio = (t) => t * t * t * (t * (t * 6 - 15) + 10);

// peças da câmera desmontada: grupo e ponto (em cm) onde a linha encosta; pr, cr: no celular a câmera está em pé e o que aparece é a outra ponta
const PECAS = [
  { g: "foco", p: [0, -3.3, 7.2], c: [0, 0, 6.4], r: 0.21 },
  { g: "tampa", p: [-5.4, 3.7, -2.2], c: [-1.4, 3.4, -2.2], pr: [3.6, 3.7, -3], cr: [2, 3.4, -2.2], r: 0.2, sobe: 1 },
  { g: "estrutura", p: [-1, -2.6, -2.6], c: [-1, 0, -2.6], r: 0.16 },
  { g: "placa", p: [-1, -2.5, -3.2], c: [-1, 0, -3.2], r: 0.16 },
  { g: "chassi", p: [-3.4, -2.9, -4.6], c: [-1.4, 0, -4], r: 0.18 },
];
const FILMES = {
  retencao: { poster: "v/retencao.webp" },
  cienp: { poster: "v/cienp.webp", src: "v/cienp.mp4" },
  natal: { poster: "v/natal.webp", src: "v/natal.mp4" },
};

export function criarPalco({ lingua }) {
  const calmo = matchMedia("(prefers-reduced-motion:reduce)");
  const caps = CAPS.map((c) => ({ ...c, el: $(`[data-cap=${c.id}]`) }));
  for (const c of caps) {
    c.itens = $$("[data-p]", c.el).map((el) => { const [a, b] = el.dataset.p.split(",").map(Number); return { el, a, b }; });
    c.frase = $(".pintada", c.frase ? $(`[data-cap=${c.frase}]`) : c.el);
  }
  const trilhos = [1, 2].map((n) => ({ el: $("#trilho" + n), palco: $("#trilho" + n + " .palco"), caps: caps.filter((c) => c.trilho === n) }));
  const arquivo = $("#arquivo");
  let vw = 1, vh = 1, vl = 1, retrato = false, y1 = 0, y2 = 0;
  let C = null, yDes = -1, morto = false; // a cena e a altura do último quadro; morto: a página virou a versão sem 3D
  let atual = null, ys = scrollY, vivo = false, tAnt = 0, parado = 0, sujo = true, montada = null, versao = 0;
  const e = copia(estadoBase());
  const luz = { d: 0, v: 0, alvo: 0 }, olhar = { x: 0, y: 0, sx: 0, sy: 0 }, extra = { az: 0, el: 0, tinta: 1, noite: 0, cor: 0 };
  const mira = { x: 0, y: 8, z: 0 };
  const anims = new Set();

  // ── medidas ──────────────────────────────────────────────
  let aoMedir = null, tam = "";
  function medir() {
    if (morto) return;
    const p = trilhos[0].palco;
    aoMedir?.();
    vw = html.clientWidth;
    retrato = vw / innerHeight < 1;
    vh = p.clientHeight || innerHeight;
    vl = $("#cena").clientHeight || innerHeight;
    for (const t of trilhos) {
      let h = 0;
      for (const c of t.caps) { c.y = h; c.alt = (c.h[retrato ? 1 : 0] * vh) / 100; h += c.alt; }
      t.el.style.height = Math.round(h + vh) + "px";
    }
    // frase longa demais para a tela (língua, celular estreito): encolhe até caber
    for (const c of caps) {
      const f = $(".pintada", c.el);
      if (!f || c.id === "nome") continue;
      f.style.fontSize = "";
      const g = document.createRange(); g.selectNodeContents(f);
      const q = [...g.getClientRects()].filter((x) => x.width > 1), l = Math.min(...q.map((x) => x.left)), r = Math.max(...q.map((x) => x.right));
      if (r > vw * 0.965) f.style.fontSize = (parseFloat(getComputedStyle(f).fontSize) * (vw * 0.965 - l)) / (r - l) + "px";
    }
    const topo = (x) => x.getBoundingClientRect().top + scrollY;
    for (const t of trilhos) { const y = topo(t.el); for (const c of t.caps) { c.de = y + c.y; c.el.dataset.de = Math.round(c.de); c.el.dataset.alt = Math.round(c.alt); } }
    y1 = topo(arquivo); y2 = topo(trilhos[1].el);
    // só refaz a tinta das frases quando a tela muda; filtrar a grade não conta
    const t2 = [vw, vh, vl].join();
    if (t2 !== tam) { tam = t2; preparar(); versao++; }
    sujo = true;
    acordar();
  }

  // ── quadros-chave ────────────────────────────────────────
  function preparar() {
    const topo = $(".topo").lastElementChild.getBoundingClientRect().bottom + 6;
    for (const c of caps) {
      // o quadro é composto na parte da tela que aparece com as barras do navegador (vh); o que passa disso (vl) é sobra embaixo.
      // no telefone a etiqueta come o pé: em tela baixa o quadro encolhe para a cena caber acima dela
      const pe = vh - 14 - Math.max(0, ...$$(".placa", c.el).map((x) => x.offsetHeight));
      const hc = retrato && c.ret.pe ? vh * Math.min(1, pe / vh / c.ret.pe) : vh, asp = vw / hc, sobra = vl / hc;
      let s = junta(estadoBase(), c.base);
      if (retrato) s = junta(s, c.ret);
      else if (vh <= 460 && c.bai) s = junta(s, c.bai);
      c.q = c.k.map(([p, d, r]) => {
        s = junta(s, d);
        if (retrato) s = junta(s, r);
        const o = copia(s);
        // tela mais estreita que a referência: abre a lente e mantém a largura do quadro
        const ref = retrato ? 0.52 : 1.6;
        o.olho.fov = (2 * Math.atan(Math.tan((o.olho.fov * G) / 2) * sobra * Math.max(1, ref / asp))) / G;
        o.olho.dy = (1 - 1 / sobra) / 2;
        const F = o.filme;
        if (retrato && F.f) { // o filme fica entre o menu e a etiqueta
          const h = Math.min((F.w * vw) / F.prop, pe - topo - 4);
          F.w = (h * F.prop) / vw;
          F.y = Math.max(F.y * hc, topo + h / 2) / vl;
        } else F.y /= sobra;
        return { p, e: o };
      });
      c.pose = c.q[c.certo || 0].e.olho;
    }
  }
  function estadoEm(c, p, o) {
    const q = c.q;
    let i = 0;
    while (i < q.length - 2 && p > q[i + 1].p) i++;
    const a = q[i], b = q[i + 1];
    let t = prende((p - a.p) / (b.p - a.p || 1), 0, 1);
    t = calmo.matches ? (t > 0.5 ? 1 : 0) : macio(t);
    mistura(o, a.e, b.e, t);
  }

  function onde(y) {
    const t = trilhos[y < y1 - 1 ? 0 : 1];
    let c = t.caps[0];
    for (const k of t.caps) if (y >= k.de - 0.5) c = k;
    return [c, prende((y - c.de) / c.alt, 0, 1)];
  }

  // ── troca de set: corte seco ─────────────────────────────
  function montar(c) {
    if (!C) return;
    const chave = c.id + versao;
    if (montada === chave) return;
    montada = chave;
    C.set.montar(c.set.b, { canto: c.set.canto });
    C.projetor(c.pose);
    if (c.frase) {
      if (c.tinta !== versao + lingua()) { c.pintura?.tex.dispose(); c.pintura = medirFrase(c); c.tinta = versao + lingua(); }
      C.fixar(c.pintura, c.pose);
    } else C.set.u.tLetra.value = null;
    filme(c.filme);
  }
  function medirFrase(c) {
    const p = C.pintar(c.frase, Math.min(3, Math.max(1.6, devicePixelRatio)), retrato ? 2048 : 3072);
    const r = c.el.getBoundingClientRect();
    p.x -= r.left; p.y -= r.top;
    return p;
  }
  /** redesenha a frase de um capítulo (nome novo, língua nova) */
  function repintar(id) {
    for (const c of caps) if (!id || c.id === id) c.tinta = null;
    montada = null; sujo = true; acordar();
  }

  // ── projetor ─────────────────────────────────────────────
  let tocando = null;
  function filme(n) {
    if (tocando && tocando !== n) FILMES[tocando].v?.pause();
    tocando = n || null;
    if (!n) return;
    const f = carregar(n);
    C.gobo.u.tFilme.value = f.pronto ? f.tv : f.ti;
    C.gobo.sujar();
    if (f.v && !calmo.matches) f.v.play().catch(() => {});
  }
  function carregar(n) {
    const f = FILMES[n];
    if (f.ti) return f;
    f.ti = C.quadro(f.poster, () => { if (tocando === n) { C.gobo.sujar(); sujo = true; acordar(); } });
    if (f.src && !calmo.matches) {
      const v = (f.v = document.createElement("video"));
      v.muted = v.loop = v.playsInline = true;
      v.setAttribute("playsinline", ""); v.setAttribute("muted", "");
      v.preload = "auto"; v.src = f.src;
      f.tv = C.video(v);
      v.addEventListener("playing", () => {
        f.pronto = true;
        if (tocando === n) { C.gobo.u.tFilme.value = f.tv; C.gobo.sujar(); acordar(); } else v.pause();
      });
    }
    return f;
  }

  // ── o que está escrito agora ─────────────────────────────
  // a etiqueta pode crescer (segundo passo do formulário): quem se apoia nela acompanha
  function alturaPlaca() { const pl = atual && $(".placa.on", atual.el); html.style.setProperty("--placa", (pl ? pl.offsetHeight : 0) + "px"); }
  const cresce = new ResizeObserver(alturaPlaca);
  for (const x of $$(".palco .placa")) cresce.observe(x);
  let marca = "";
  function textos(c, p, coberto) {
    const on = c.itens.map((i) => p >= i.a && (p < i.b || i.b >= 1));
    const grade = ys + innerHeight > y1 + 8 && ys < y2 - 8; // a grade de trabalhos já entrou na tela
    const m = c.id + on.join() + coberto + grade + lingua();
    if (m === marca) return;
    marca = m;
    for (const k of caps) k.el.classList.toggle("on", k === c && !coberto);
    c.itens.forEach((i, k) => i.el.classList.toggle("on", on[k]));
    alturaPlaca();
    $("#cores").classList.toggle("on", c.id === "nome");
    $("#luz").classList.toggle("on", !!c.luz && !grade && c.id !== "contato" && !(c.id === "ia" && p > 0.315) && !(retrato && (c.id === "nome" || c.id === "lados" || c.id === "paris")));
    const nav = (c.filme || c.id === "paris") && !coberto ? "filmes" : coberto ? "arquivo" : c.id === "servicos" ? "servicos" : c.id === "contato" ? "contato" : "";
    for (const a of $$(".topo nav a")) a.hash === "#" + nav ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current");
  }

  // ── um quadro ────────────────────────────────────────────
  function quadro(t) {
    if (morto) return;
    const bruto = Math.max(0, (t - tAnt) / 1000) || 0.016, dt = Math.min(0.1, bruto);
    tAnt = t;
    const y = prende(scrollY, 0, 1e9), falta = y - ys;
    if (calmo.matches || Math.abs(falta) > vh * 1.7) ys = y;
    else ys += falta * (1 - Math.exp(-dt * 11));
    if (Math.abs(y - ys) < 0.4) ys = y;
    const andou = Math.abs(falta) > 0.4;

    const [c, p] = onde(ys);
    const coberto = ys >= y1 - 1 && ys + innerHeight <= y2 + 1;
    if (c !== atual) { atual = c; dLuz.dataset.cap = c.id; luz.d = luz.alvo = 0; montar(c); sujo = true; aoTrocar(c); }
    textos(c, p, coberto);

    for (const a of anims) { a.t += Math.min(0.25, bruto) * 1000; const k = Math.min(1, a.t / a.ms); a.f(k); sujo = true; if (k >= 1) { anims.delete(a); a.fim?.(); } }

    // a vista responde ao mouse e volta sozinha para o lugar certo
    olhar.x *= Math.exp(-dt / 0.8); olhar.y *= Math.exp(-dt / 0.8);
    const ox = olhar.sx, oy = olhar.sy;
    olhar.sx += (olhar.x - olhar.sx) * (1 - Math.exp(-dt * 7)); olhar.sy += (olhar.y - olhar.sy) * (1 - Math.exp(-dt * 7));
    if (Math.abs(olhar.sx) + Math.abs(olhar.sy) < 0.004) olhar.sx = olhar.sy = 0;
    const la = luz.d;
    if (andou && !arrasta) luz.alvo *= Math.exp(-Math.abs(falta) / (vh * 0.9));
    luz.d += (luz.alvo - luz.d) * (1 - Math.exp(-dt * 12));
    if (Math.abs(luz.alvo - luz.d) < 0.03) luz.d = luz.alvo;
    if (ys !== yDes || ox !== olhar.sx || oy !== olhar.sy || la !== luz.d) sujo = true;

    if (C && !coberto) {
      const f = tocando && FILMES[tocando];
      const novo = f && f.pronto && !f.v.paused && C.novoQuadro(f);
      if (novo) { C.gobo.sujar(); sujo = true; }
      if (sujo) {
        montar(c);
        estadoEm(c, p, e);
        ajustes(c, p, dt);
        C.render(t / 1000);
        yDes = ys;
        depois(c, p);
        ritmo(bruto);
        sujo = false; parado = 0;
      } else parado++;
    } else parado++;
    const q = ys === y && !anims.size && parado > 1 ? "1" : "";
    if (html.dataset.quieto !== q) html.dataset.quieto = q;
    const filmando = tocando && FILMES[tocando].pronto && !FILMES[tocando].v.paused && !coberto;
    if (parado > 20 && !filmando && ys === y) { vivo = false; return; }
    requestAnimationFrame(quadro);
  }
  function acordar() { parado = 0; if (!vivo && !morto) { vivo = true; tAnt = performance.now(); requestAnimationFrame(quadro); } }

  function ajustes(c, p, dt) {
    const x = c.id === "abertura" ? prende(1 - p * 9, 0, 1) : c.id === "nome" ? 1 : 0, m = c.id === "gravado" ? 0.6 : 1;
    e.olho.az += olhar.sx * m + extra.az * x; e.olho.el = Math.max(1, e.olho.el + olhar.sy * m + extra.el * x);
    e.sol.az += luz.d;
    if (c.id === "nome") e.parede.tinta *= extra.tinta;
    if (c.id === "nome" && cor) for (let i = 0; i < 3; i++) { e.parede.a[i] = cor.a[i]; e.parede.b[i] = cor.b[i]; e.chao[i] = cor.a[i] * 0.88; } // copia número a número: o estado é reescrito a cada quadro
    if (c.id === "contato" && extra.noite) { e.sol.int *= 1 - extra.noite; e.ceu.int *= 1 - 0.7 * extra.noite; }
    if (c.id === "lados") C.tela.desenhar(aprovado ? "aprovado" : "aprovar", TELA[lingua()]);
    if (c.id === "servicos") {
      const i = peca(p), P = PECAS[Math.max(0, i)], f = prende((p - 0.13) / 0.05, 0, 1);
      C.posicionar(e); // a peça já no lugar deste quadro
      const m = C.noMundo(...((retrato && P.cr) || P.c), P.g), k = calmo.matches || !mira.ok ? 1 : 1 - Math.exp(-dt * 7);
      // mira no meio do caminho entre a peça e a parede atrás dela: o círculo de luz fica em volta das duas
      const o = e.olho, vx = o.x + Math.sin(o.az * G) * Math.cos(o.el * G) * o.d, vy = o.y + Math.sin(o.el * G) * o.d, vz = o.z + Math.cos(o.az * G) * Math.cos(o.el * G) * o.d;
      const w = (c.set.canto[1] - vz) / (m.z - vz);
      m.set((m.x + vx + (m.x - vx) * w) / 2, (m.y + Math.max(1, vy + (m.y - vy) * w)) / 2, (m.z + c.set.canto[1]) / 2);
      for (const x of "xyz") mira[x] += (m[x] - mira[x]) * k;
      if (Math.abs(mira.x - m.x) + Math.abs(mira.y - m.y) > 0.02) proximo = true;
      mira.ok = true;
      Object.assign(e.mira, { x: mira.x, y: mira.y, z: mira.z, r: P.r, f });
    } else mira.ok = false;
  }
  let proximo = false;
  const peca = (p) => (p < 0.15 ? -1 : Math.min(4, Math.floor((p - 0.15) / 0.17)));

  // ── depois do desenho: o HTML acompanha a cena ───────────
  const fio = $("#fio"), linha = $("polyline", fio), bola = $("circle", fio), bAprovar = $("#aprovar");
  function depois(c, p) {
    const s = e.sol, rel = (s.az - e.olho.az) * G, k = c.filme ? 0 : 1;
    const sx = (-Math.sin(rel) * 11 * k).toFixed(1), sy = (3 + Math.tan(prende(s.el, 5, 55) * G) * 7 * k).toFixed(1);
    for (const x of [c.el, dLuz]) { x.style.setProperty("--sx", sx); x.style.setProperty("--sy", sy); }
    if (c.luz) dial(s.az - e.olho.az);
    if (c.id === "servicos") {
      const i = peca(p), pl = $(".placa.on", c.el);
      fio.style.opacity = i >= 0 && pl ? 1 : 0;
      if (i >= 0 && pl) {
        const P = PECAS[i], a = C.naTela(...((retrato && P.pr) || P.p), P.g), r = pl.getBoundingClientRect(), o = c.el.getBoundingClientRect();
        const L = r.left - o.left, T = r.top - o.top;
        // sai da etiqueta e encosta na peça; se a peça está no alto, sobe por fora
        const fora = L + r.width * (retrato ? 0.95 : 0.82);
        const pts = P.sobe ? [[fora, T], [fora, a.y]] : [[prende(a.x, L + 30, L + r.width - 30), T]];
        const u = pts.at(-1), d = Math.hypot(a.x - u[0], a.y - u[1]) || 1;
        pts.push([a.x - ((a.x - u[0]) / d) * 5.5, a.y - ((a.y - u[1]) / d) * 5.5]);
        linha.setAttribute("points", pts.map((q) => q.map((n) => n.toFixed(1)).join()).join(" "));
        bola.setAttribute("cx", a.x); bola.setAttribute("cy", a.y);
      }
      if (proximo) { proximo = false; sujoDepois(); }
    }
    if (c.id === "lados") {
      const vis = p > 0.69;
      bAprovar.style.pointerEvents = vis ? "" : "none";
      if (vis) {
        const cs = C.tela.botao.map((q) => C.naTela(...q, "chassi")), xs = cs.map((q) => q.x), ys2 = cs.map((q) => q.y);
        const x = Math.min(...xs), y = Math.min(...ys2);
        bAprovar.style.transform = `translate(${x - 6}px,${y - 6}px)`;
        bAprovar.style.width = Math.max(...xs) - x + 12 + "px"; bAprovar.style.height = Math.max(...ys2) - y + 12 + "px";
      }
    }
  }
  const sujoDepois = () => queueMicrotask(() => { sujo = true; acordar(); });

  // ── ritmo: se a máquina não acompanha, desce um degrau; se descer não ajudou, volta ──
  const DEGRAUS = [[1, 0], [0.84, 0], [0.7, 0], [0.7, 1], [0.55, 1]]; // [quanto da nitidez, sem desfoque nem halo]
  const fixo = /[?&]q=/.test(location.search); // qualidade escolhida à mão não se mexe
  let dpr = 1, dprMax = 1, degrau = 0, piso = 0, folga = 0, subiu = false, tempos = [], soma = 0, antes = 0, limite = 27;
  function ritmo(bruto) {
    if (fixo || bruto > 1) return; // acima de um segundo a aba estava dormindo
    tempos.push(bruto * 1000); soma += bruto * 1000;
    if (tempos.length < 14 && (soma < 700 || tempos.length < 4)) return;
    const meio = tempos.sort((a, b) => a - b)[tempos.length >> 1];
    tempos = []; soma = 0;
    if (antes && meio > antes * 0.92 && meio < 42) { limite = 42; degrau--; antes = 0; } // quem limita é a tela (economia de bateria), não o desenho
    else if (meio > limite && degrau < DEGRAUS.length - 1) {
      antes = meio; degrau++; folga = 0;
      if (subiu) piso = degrau; // já tentou melhorar e não aguentou: fica aqui
    } else {
      // sobrou tempo por um bom trecho: o engasgo era do carregamento, sobe de volta
      antes = 0;
      folga = meio < 18 ? folga + 1 : 0;
      if (folga < 4 || degrau <= piso) { subiu = false; return; }
      degrau--; folga = 0; subiu = true;
    }
    nitido();
  }
  function nitido() {
    dpr = Math.max(0.6, dprMax * DEGRAUS[degrau][0]);
    C.leve(DEGRAUS[degrau][1]);
    C.medida(vw, vl, dpr);
    sujo = true;
  }

  // ── planta de luz ────────────────────────────────────────
  const dLuz = $("#luz"), fala = $("span", dLuz), gSol = $("#luz-sol"), gRaio = $("#luz-raio"), gCam = $("#luz-cam");
  let arrasta = null, mexeu = false;
  function dial(rel) {
    // visto de cima, com quem olha embaixo
    const x = Math.sin(rel * G) * 37, y = Math.cos(rel * G) * 37;
    gSol.setAttribute("cx", x.toFixed(1)); gSol.setAttribute("cy", y.toFixed(1));
    gRaio.setAttribute("x2", x.toFixed(1)); gRaio.setAttribute("y2", y.toFixed(1));
    gCam.setAttribute("transform", `rotate(${(-(e.obj.yaw - e.olho.az)).toFixed(1)})`);
    const v = Math.round(volta(rel));
    dLuz.setAttribute("aria-valuenow", v);
    if (mexeu) {
      const a = Math.abs(v), f = FALAS[lingua()];
      const txt = a < 24 ? f[0] : a < 112 ? f[1] : f[2];
      if (fala.textContent !== txt) fala.textContent = txt;
      dLuz.setAttribute("aria-valuetext", txt);
    }
  }
  const girar = (g) => { luz.alvo = prende(luz.alvo + g, -400, 400); if (!mexeu) mexeu = true; sujo = true; acordar(); };
  dLuz.addEventListener("pointerdown", (ev) => {
    dLuz.setPointerCapture(ev.pointerId);
    arrasta = { dial: 1, id: ev.pointerId };
    mover(ev);
  });
  function mover(ev) {
    const r = $("svg", dLuz).getBoundingClientRect(), a = Math.atan2(ev.clientX - r.left - r.width / 2, ev.clientY - r.top - r.height / 2) / G;
    girar(volta(a - (e.sol.az - luz.d + luz.alvo - e.olho.az)));
  }
  dLuz.addEventListener("pointermove", (ev) => arrasta?.dial && mover(ev));
  for (const n of ["pointerup", "pointercancel"]) addEventListener(n, () => (arrasta = null));
  dLuz.addEventListener("keydown", (ev) => {
    const g = { ArrowLeft: -8, ArrowDown: -8, ArrowRight: 8, ArrowUp: 8, PageUp: 40, PageDown: -40 }[ev.key];
    if (g) { ev.preventDefault(); girar(g); }
  });
  // arrastar a cena de lado também mexe na lâmpada
  for (const t of trilhos) {
    t.palco.style.touchAction = "pan-y";
    t.palco.addEventListener("pointerdown", (ev) => {
      if (ev.button || ev.target.closest("a,button,input,form,.placa,.par") || !atual?.luz) return;
      arrasta = { x: ev.clientX, id: ev.pointerId };
    });
  }
  addEventListener("pointermove", (ev) => {
    if (arrasta && !arrasta.dial && ev.pointerId === arrasta.id) {
      const d = ev.clientX - arrasta.x; arrasta.x = ev.clientX;
      if (d) girar(d * (retrato ? 0.42 : 0.24));
    } else if (ev.pointerType === "mouse" && !calmo.matches && !arrasta) {
      olhar.x = prende(olhar.x + (ev.movementX / vw) * 15, -5, 5);
      olhar.y = prende(olhar.y + (ev.movementY / vh) * 6, -2.4, 2.4);
      if (C) acordar();
    }
  }, { passive: true });
  addEventListener("dragstart", (ev) => ev.target.closest?.(".palco") && ev.preventDefault());

  // ── capítulo do nome, tela da câmera, interruptor ────────
  let cor = null, aprovado = false;
  bAprovar.addEventListener("click", () => {
    aprovado = !aprovado;
    const f = TELA[lingua()];
    bAprovar.textContent = aprovado ? f.aprovado : f.aprovar;
    $("#leg-mesa").textContent = aprovado ? f.fala : f.legenda;
    $("#aviso").textContent = aprovado ? f.fala : "";
    sujo = true; acordar();
  });
  const inter = $("#interruptor");
  inter.addEventListener("click", () => {
    const liga = inter.getAttribute("aria-pressed") === "true", de = extra.noite, ate = liga ? 0 : 1;
    inter.setAttribute("aria-pressed", String(!liga));
    inter.textContent = INTER[lingua()][liga ? 0 : 1];
    anima(calmo.matches ? 1 : 160, (k) => (extra.noite = de + (ate - de) * k));
  });
  function anima(ms, f, fim) { anims.add({ ms, f, fim, t: 0 }); acordar(); }

  const trocas = [];
  const aoTrocar = (c) => trocas.forEach((f) => f(c));

  // ── navegação ────────────────────────────────────────────
  function irPara(id, p, foco) {
    const c = caps.find((x) => x.el.id === id || x.id === id);
    let y = 0;
    if (id === "arquivo") y = y1 + 2;
    else if (c && id !== "inicio" && c.id !== "abertura") y = c.de + c.alt * (p ?? c.ancora ?? (c.certo ? c.q[c.certo].p : 0.02)) + 1;
    else if (c && p) y = c.de + c.alt * p;
    scrollTo({ top: y, behavior: "instant" });
    ys = y;
    if (foco) { const h = $("#" + id + " h1, #" + id + " h2") || $("#t-abertura"); h.tabIndex = -1; h.focus({ preventScroll: true }); }
    acordar();
  }
  document.addEventListener("click", (ev) => {
    const a = ev.target.closest?.('a[href^="#"]');
    if (morto || !a || a.hash.length < 2) return;
    ev.preventDefault();
    const id = a.hash.slice(1);
    history.pushState(null, "", id === "inicio" ? location.pathname + location.search : a.hash);
    irPara(id, null, true);
  });
  addEventListener("popstate", () => morto || irPara(location.hash.slice(1) || "inicio"));
  // quem navega por teclado é levado até a cena do elemento em foco
  document.addEventListener("focusin", (ev) => {
    const it = ev.target.closest?.("[data-p]"), c = caps.find((x) => x.el.contains(ev.target));
    if (morto || !c || (it ? it.classList.contains("on") : c.el.classList.contains("on"))) return;
    if (ev.target.matches("h1,h2,h3")) return;
    const i = it && c.itens.find((x) => x.el === it);
    irPara(c.id, i ? i.a + (i.b - i.a) * 0.5 : c.id === "lados" ? 0.78 : 0.6);
  });

  addEventListener("scroll", acordar, { passive: true });
  let tm = 0, wAnt = 0, hAnt = 0;
  addEventListener("resize", () => {
    clearTimeout(tm);
    tm = setTimeout(() => {
      // barra do navegador do celular aparecendo não é mudança de tela
      if (html.clientWidth === wAnt && Math.abs(innerHeight - hAnt) < 130 && matchMedia("(pointer:coarse)").matches) return;
      refazer();
    }, 120);
  });
  function refazer() {
    if (morto) return;
    wAnt = html.clientWidth; hAnt = innerHeight;
    const [c, p] = atual ? onde(ys) : [null, 0], naGrade = scrollY >= y1 - 1 && scrollY + innerHeight <= y2;
    medir();
    if (C) { dprMax = nitidez(); nitido(); }
    if (c && !naGrade && scrollY > 0) { const y = c.de + c.alt * p; scrollTo({ top: y, behavior: "instant" }); ys = y; }
    montada = null;
  }
  const nitidez = () => Math.min(devicePixelRatio || 1, Math.max(0.8, Math.sqrt([0.75, 1.35, 2.7][C.qualidade] * 1e6 / (vw * vl))));

  medir();
  wAnt = html.clientWidth; hAnt = innerHeight;
  if (location.hash.length > 1) irPara(location.hash.slice(1));

  return {
    caps, extra, anima, irPara, repintar, medir: refazer, acordar, trocas,
    get cena() { return morto ? null : C; },
    get retrato() { return retrato; },
    get calmo() { return calmo.matches; },
    get tamanho() { return [vw, vh, vl]; },
    suja() { sujo = true; acordar(); },
    /** larga o 3D e devolve a página ao fluxo normal, no mesmo capítulo */
    desligar() {
      morto = true; vivo = false; anims.clear();
      for (const n in FILMES) FILMES[n].v?.pause();
      for (const t of trilhos) t.el.style.height = "";
      for (const f of $$(".pintada")) f.style.fontSize = "";
      const c = atual, naGrade = ys >= y1 - 1 && ys < y2;
      if (ys > 40) requestAnimationFrame(() => (naGrade ? arquivo : c?.el)?.scrollIntoView());
    },
    cor(c) { cor = c; sujo = true; acordar(); },
    set aoMedir(f) { aoMedir = f; },
    lingua() {
      mexeu = false; marca = "";
      medir();
      if (aprovado) { bAprovar.textContent = TELA[lingua()].aprovado; $("#leg-mesa").textContent = TELA[lingua()].fala; }
      if (inter.getAttribute("aria-pressed") === "true") inter.textContent = INTER[lingua()][1];
      repintar();
    },
    /** a cena chegou: a frase chapada vira tinta na parede */
    receber(cena) {
      C = cena;
      C.ligar(e);
      dprMax = nitidez();
      nitido();
      montada = null; sujo = true;
      if (atual) montar(atual);
      acordar();
    },
    /** adianta o que vai aparecer, uma coisa por vez, quando a máquina estiver livre */
    adiantar() {
      const fila = [() => carregar("retencao"), () => carregar("cienp"), () => carregar("natal"), ...caps.map((c) => () => C.aquecer(c.q[c.certo || 0].e, c.pintura?.tex))];
      const livre = window.requestIdleCallback || ((f) => setTimeout(f, 80));
      const passo = () => { const f = fila.shift(); if (!f) return; if (html.dataset.quieto !== "1") fila.unshift(f); else f(); livre(passo); };
      livre(passo);
    },
  };
}

const FALAS = {
  pt: ["De frente: aparece tudo, nada se destaca.", "De lado: agora tem volume.", "Contraluz: sobra o contorno."],
  en: ["From the front: everything shows, nothing stands out.", "From the side: now it has volume.", "Backlit: only the outline is left."],
};
const INTER = { pt: ["Apagar a luz", "Acender a luz"], en: ["Turn off the light", "Turn on the light"] };
const TELA = {
  pt: {
    generico: ["Soluções completas", "para o seu negócio"], arquivo: "institucional_v7_FINAL.mp4", nota: "Aguardando a sua aprovação", aprovar: "Aprovar", aprovado: "Aprovado",
    legenda: "Do outro lado da mesa: três anos na Toyota, recebendo o vídeo pronto.", fala: "Aprovado. Se não der certo, quem responde é você.",
  },
  en: {
    generico: ["Complete solutions", "for your business"], arquivo: "corporate_v7_FINAL.mp4", nota: "Waiting for your approval", aprovar: "Approve", aprovado: "Approved",
    legenda: "Across the table: three years at Toyota, receiving the finished video.", fala: "Approved. If it goes wrong, you're the one who answers for it.",
  },
};
