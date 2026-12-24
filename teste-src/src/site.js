// Entrada da página. Leve: língua, trabalhos, formulário e o palco. O 3D vem num pedaço à parte.
import OBRAS from "./obras.json";
import { CORES } from "./roteiro.js";
import { criarPalco } from "./palco.js";

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const html = document.documentElement;
const guarda = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
let ling = html.dataset.lingua === "en" ? "en" : "pt";
const L = () => (ling === "en" ? 1 : 0);

const ZAP = "https://wa.me/5548988711132?text=";
const MSG = {
  geral: ["Oi, Bruno. Vim pelo teu portfólio. Tenho um projeto em mente e queria trocar uma ideia.", "Hi, Bruno. I found you through your portfolio. I have a project in mind and would like to talk."],
  audio: ["Oi, Bruno. Vim pelo teu portfólio. Vou te contar por áudio o que a minha empresa faz bem e quase ninguém percebe.", "Hi, Bruno. I found you through your portfolio. I'll tell you in a voice note what my company does well and almost nobody notices."],
};
const TIPOS = {
  todos: ["Todos", "All"], institucional: ["Institucional", "Corporate"], campanha: ["Campanha", "Campaign"], produto: ["Produto", "Product"],
  motion: ["Motion", "Motion"], autoral: ["Autoral", "Original"], depoimento: ["Depoimento", "Testimonial"], design: ["Design", "Design"],
};

let palco = null;

// ── língua ─────────────────────────────────────────────────
function traduzir(primeira) {
  html.lang = ling === "en" ? "en" : "pt-BR";
  html.dataset.lingua = ling;
  if (!primeira || ling === "en") {
    for (const el of $$("[data-en]")) { el._pt ??= el.innerHTML; el.innerHTML = ling === "en" ? el.dataset.en : el._pt; }
    for (const el of $$("[data-en-label]")) { el._ptl ??= el.getAttribute("aria-label"); el.setAttribute("aria-label", ling === "en" ? el.dataset.enLabel : el._ptl); }
    for (const el of $$("[data-en-ph]")) { el._ptp ??= el.placeholder; el.placeholder = ling === "en" ? el.dataset.enPh : el._ptp; }
  }
  const b = $("#lingua");
  b.textContent = ling === "en" ? "PT" : "EN"; b.lang = ling === "en" ? "pt" : "en";
  b.setAttribute("aria-label", ling === "en" ? "Ler em português" : "Read in English");
  document.title = ling === "en" ? "Bruno Müller: your brand is worth more than it looks" : "Bruno Müller: sua marca vale mais do que parece";
  zaps(); filtros(); grade(); cores(); nome.rotulo();
  palco?.lingua();
}
$("#lingua").addEventListener("click", () => { ling = ling === "en" ? "pt" : "en"; guarda("lingua", ling); traduzir(); });

function zaps() {
  for (const a of $$("[data-zap]")) {
    const m = a.dataset.zap === "nome" ? nome.mensagem() : MSG[a.dataset.zap][L()];
    a.href = ZAP + encodeURIComponent(m);
    a.target = "_blank"; a.rel = "noopener";
  }
}

// ── todos os trabalhos ─────────────────────────────────────
let tipo = "todos", tudo = false;
const PRIMEIROS = 20;
const el = (t, p = {}, ...f) => { const n = Object.assign(document.createElement(t), p); n.append(...f); return n; };
function filtros() {
  const c = $("#filtros"), n = (k) => (k === "todos" ? OBRAS.length : OBRAS.filter((o) => o.f === k).length);
  c.replaceChildren(...Object.keys(TIPOS).map((k) => {
    const b = el("button", { type: "button", onclick: () => { tipo = k; tudo = k !== "todos" || tudo; filtros(); grade(); $(`#filtros [data-k=${k}]`).focus(); palco?.medir(); } }, TIPOS[k][L()], el("small", { textContent: n(k) }));
    b.dataset.k = k;
    b.setAttribute("aria-pressed", String(k === tipo));
    return b;
  }));
}
const podeVer = matchMedia("(hover:hover) and (prefers-reduced-motion:no-preference)").matches;
function grade() {
  const l = OBRAS.filter((o) => tipo === "todos" || o.f === tipo), mostra = tudo || tipo !== "todos" ? l : l.slice(0, PRIMEIROS);
  $("#arq-conta").textContent = ling === "en" ? "Films, motion and pieces from the last few years, with the client's name on each one." : "Filmes, motion e peças dos últimos anos, com o nome de quem contratou em cada uma.";
  $("#grade").replaceChildren(...mostra.map((o) => {
    const q = el("span", { className: "q" }, el("img", { src: o.p, alt: "", loading: "lazy", decoding: "async" }));
    const b = el("button", { type: "button", onclick: () => abrir(o.k) }, q, el("b", { textContent: o.n[L()] }), el("i", { textContent: o.c }));
    b.setAttribute("aria-label", `${o.n[L()]}, ${o.c}. ${o.i ? (L() ? "Open image" : "Ver imagem") : L() ? "Watch" : "Assistir"}`);
    if (o.l && podeVer) {
      let v = null;
      b.onpointerenter = () => { v ??= el("video", { src: o.l, muted: true, loop: true, playsInline: true }); q.append(v); v.play().catch(() => {}); };
      b.onpointerleave = () => { v?.pause(); v?.remove(); };
    }
    const li = el("li", {}, b);
    li.style.setProperty("--r", o.r);
    return li;
  }), el("li", { className: "fim", ariaHidden: "true" }));
  const mais = $("#mais"), resto = l.length - mostra.length;
  mais.parentElement.hidden = resto <= 0;
  mais.textContent = ling === "en" ? `Show the other ${resto}` : `Mostrar os outros ${resto}`;
}
$("#mais").addEventListener("click", () => { tudo = true; grade(); palco?.medir(); $(`#grade li:nth-child(${PRIMEIROS + 1}) button`)?.focus({ preventScroll: true }); });

// ── sala de exibição ───────────────────────────────────────
const sala = $("#sala");
function abrir(k) {
  const o = OBRAS.find((x) => x.k === k);
  if (!o) return;
  const t = $("#sala-tela");
  let m;
  if (o.v) {
    m = el("iframe", { src: `https://player.vimeo.com/video/${o.v}?autoplay=1&dnt=1&title=0&byline=0&portrait=0`, allow: "autoplay; fullscreen; picture-in-picture", allowFullscreen: true, title: o.n[L()] });
  } else if (o.i) m = el("img", { src: o.s, alt: `${o.n[L()]}, ${o.c}` });
  else m = el("video", { src: o.s, poster: o.p, controls: true, autoplay: true, playsInline: true });
  m.style.setProperty("--r", o.r);
  t.replaceChildren(m);
  $("#sala-nome").textContent = o.n[L()];
  $("#sala-ficha").textContent = [o.c, o.a].filter(Boolean).join(", ");
  $("#sala-desc").textContent = o.d[L()];
  const barra = innerWidth - html.clientWidth;
  sala.showModal();
  html.style.overflow = "hidden"; document.body.style.paddingRight = barra + "px";
  $("#sala-fechar").focus();
}
sala.addEventListener("close", () => { $("#sala-tela").replaceChildren(); html.style.overflow = document.body.style.paddingRight = ""; });
$("#sala-fechar").addEventListener("click", () => sala.close());
sala.addEventListener("click", (e) => { if (e.target.matches(".sala, .sala-dentro, .sala-tela")) sala.close(); });
for (const b of $$("[data-abrir]")) b.addEventListener("click", () => abrir(b.dataset.abrir));

// ── o nome da empresa na parede ────────────────────────────
const nome = {
  valor: "", so: "",
  texto() { return this.valor || (L() ? "your company" : "sua empresa"); },
  rotulo() {
    $("#rotulo-so").textContent = this.valor ? (L() ? `${this.valor}: what can you show that no one else can?` : `${this.valor}: o que só vocês podem mostrar?`) : "";
    if (!this.valor) this.caber(this.texto());
  },
  mensagem() {
    const n = this.valor, s = this.so.trim();
    if (!n) return MSG.geral[L()];
    if (L()) return `Hi, Bruno. I'm with ${n}.${s ? ` What only we can show: ${s}` : ""} I'd like to talk.`.replace(/([^.!?…]) I'd/, "$1. I'd");
    return `Oi, Bruno. Sou da empresa ${n}.${s ? ` O que só a gente pode mostrar: ${s}` : ""} Queria trocar uma ideia.`.replace(/([^.!?…]) Queria/, "$1. Queria");
  },
  /** escolhe a quebra de linha que deixa a letra maior */
  caber(txt) {
    const p = $("#pintura-nome"), pal = txt.trim().split(/\s+/).slice(0, 7);
    p.replaceChildren(txt); p.style.fontSize = "100px"; p.style.whiteSpace = "nowrap";
    const lw = html.clientWidth; // a largura da página, não a da janela: conteúdo estourado aumenta innerWidth no celular
    const lh = Math.min(innerHeight, $(".palco").clientHeight), ret = lw / innerHeight < 1, baixa = !ret && lh < 620;
    // em janela baixa a etiqueta sobe ao lado do nome: a letra para antes dela
    const W = ret ? lw * 0.8 : baixa ? $("#form-nome").getBoundingClientRect().left - lw * 0.044 - 16 : lw * 0.66, H = lh * (ret ? 0.36 : baixa ? 0.56 : 0.47);
    const c = document.createElement("canvas").getContext("2d");
    c.font = "400 100px Letreiro, Arial Black, sans-serif";
    const esp = ret ? -4.5 : -3.5, larg = (t) => c.measureText(t).width + esp * t.length;
    let melhor = null;
    const n = pal.length;
    for (let m = 0; m < 1 << (n - 1); m++) {
      const ls = [[pal[0]]];
      for (let i = 1; i < n; i++) (m >> (i - 1)) & 1 ? ls.push([pal[i]]) : ls.at(-1).push(pal[i]);
      const t = ls.map((l) => l.join(" ")), f = Math.min((W / Math.max(...t.map(larg))) * 100, H / (t.length * 0.92));
      if (!melhor || f > melhor.f) melhor = { f, t };
    }
    p.replaceChildren(...melhor.t.flatMap((l, i) => (i ? [document.createElement("br"), l] : [l])));
    p.style.fontSize = Math.min(melhor.f, ret ? 150 : 300).toFixed(1) + "px";
  },
  pintar(v) {
    this.valor = v;
    this.rotulo(); zaps();
    $("#passo1").hidden = !!v; $("#passo2").hidden = !v;
    const troca = () => { this.caber(this.texto()); palco?.repintar("nome"); };
    if (!palco?.cena || palco.calmo) { troca(); return; }
    const x = palco.extra;
    palco.irPara("nome", 0.7);
    palco.anima(260, (k) => (x.tinta = 1 - k), () => {
      troca();
      // o nome entra em pedaços e fecha quando o ponto de vista chega
      palco.anima(2900, (k) => { const s = 1 - (1 - k) ** 3.4; x.az = -31 * (1 - s); x.el = 9 * (1 - s); x.tinta = Math.min(1, k * 3.2); }, () => { x.az = x.el = 0; x.tinta = 1; });
    });
  },
};
$("#form-nome").addEventListener("submit", (e) => {
  e.preventDefault();
  if ($("#passo1").hidden) { $("#zap-nome").click(); return; }
  const v = $("#empresa").value.trim().replace(/\s+/g, " ");
  if (!v) { $("#empresa").focus(); return; }
  $("#empresa").blur();
  nome.pintar(v);
  $("#aviso").textContent = L() ? `${v}, painted on the wall.` : `${v}, na parede.`;
});
$("#so").addEventListener("input", (e) => { nome.so = e.target.value; zaps(); });
$("#outro").addEventListener("click", () => { nome.pintar(""); $("#empresa").value = ""; $("#empresa").focus({ preventScroll: true }); });
$("#baixar").addEventListener("click", () => {
  const C = palco?.cena;
  if (!C) return;
  C.render(performance.now() / 1000);
  C.gl.domElement.toBlob((b) => {
    const a = el("a", { href: URL.createObjectURL(b), download: (nome.valor || "quadro").toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + ".jpg" });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }, "image/jpeg", 0.94);
});
let qualCor = 1;
function cores() {
  $("#cores").replaceChildren(...CORES.map((c, i) => {
    const b = el("button", { type: "button", onclick: () => { qualCor = i; cores(); palco?.cor(c); $(`#cores button:nth-child(${i + 1})`).focus({ preventScroll: true }); } });
    b.style.setProperty("--c", c.c);
    b.setAttribute("aria-label", c.n[L()]); b.setAttribute("aria-pressed", String(i === qualCor));
    return b;
  }));
}

// ── começa ─────────────────────────────────────────────────
traduzir(true);
// sem o palco para medir, o nome na parede se ajusta aqui: quando a letra chega e quando a tela muda
const parado = () => html.classList.contains("plano") && nome.caber(nome.texto());
document.fonts.load("400 40px Letreiro", "Sua marca").then(parado, () => {});
addEventListener("resize", parado);
// o 3D não veio ou caiu no meio: a página continua, em quadros parados
const plano = () => { if (html.classList.contains("plano")) return; html.classList.remove("tresd", "abrindo", "pronto"); html.classList.add("plano"); palco?.desligar(); parado(); };
if (html.classList.contains("tresd")) {
  const fontes = document.fonts.load("400 40px Letreiro", "Sua marca").catch(() => {});
  palco = criarPalco({ lingua: () => ling });
  palco.aoMedir = () => nome.caber(nome.texto());
  if (/[?&]prova/.test(location.search)) window.palco = palco;
  const c = $("#cena");
  c.addEventListener("webglcontextlost", (e) => { e.preventDefault(); plano(); });
  const mov = matchMedia("(pointer:coarse)").matches, ios = /iPhone|iPad/.test(navigator.userAgent), nuc = navigator.hardwareConcurrency || 4, mem = navigator.deviceMemory || 4;
  const q = /[?&]q=([012])/.exec(location.search)?.[1] ?? (mov ? (!ios && (mem < 4 || nuc < 6) ? 0 : 1) : nuc < 6 ? 1 : 2);
  (async () => {
    try {
      const { criarCena } = await import("./cena.js");
      await Promise.all([fontes, document.fonts.load("600 40px Gravura", "MÜLLER"), document.fonts.ready]);
      const cena = await criarCena(c, { base: "m/", qualidade: +q });
      nome.rotulo();
      palco.medir();
      palco.receber(cena);
      requestAnimationFrame(() => requestAnimationFrame(() => {
        html.classList.add("pronto");
        palco.adiantar();
        // uma vez só: o ponto de vista escorrega e volta, para se ver que a frase é tinta em várias paredes
        setTimeout(() => {
          html.classList.remove("abrindo");
          if (palco.calmo || scrollY > 40 || window.palco) return;
          palco.anima(3400, (k) => { const s = Math.sin(Math.PI * Math.min(1, k * 1.0)) ** 2; palco.extra.az = -13 * s; palco.extra.el = 3 * s; }, () => { palco.extra.az = palco.extra.el = 0; });
        }, 1500);
      }));
    } catch (e) { console.error(e); plano(); }
  })();
}
