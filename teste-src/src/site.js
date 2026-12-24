// Entrada da página. Leve: língua, trabalhos, formulário e o palco. O 3D vem num pedaço à parte.
import OBRAS from "./obras.json";
import { CORES } from "./roteiro.js";
import { criarPalco } from "./palco.js";
import { lacos, rodar, pausar, cobrir } from "./laco.js";
import { pedir } from "./carga.js";

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const html = document.documentElement;
const guarda = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
let ling = html.dataset.lingua === "en" ? "en" : "pt";
const L = () => (ling === "en" ? 1 : 0);

// em português a conversa começa no WhatsApp; em inglês, no e-mail, com o assunto pronto
const GERAL = ["Oi, Bruno. Vim pelo teu portfólio. Tenho um projeto em mente e queria trocar uma ideia.", "Hi, Bruno. I found you through your portfolio. I have a project in mind and would like to talk."];
function levar(a, assunto, texto) {
  if (L()) { a.href = `mailto:contato@aue.productions?subject=${encodeURIComponent(assunto)}${texto ? "&body=" + encodeURIComponent(texto) : ""}`; a.removeAttribute("target"); }
  else { a.href = "https://wa.me/5548988711132" + (texto ? "?text=" + encodeURIComponent(texto) : ""); a.target = "_blank"; a.rel = "noopener"; }
}
const TIPOS = {
  todos: ["Todos", "All"], institucional: ["Institucional", "Corporate"], campanha: ["Campanha", "Campaign"], produto: ["Produto", "Product"],
  motion: ["Motion", "Motion"], autoral: ["Autoral", "Original"], depoimento: ["Depoimento", "Testimonial"], design: ["Design", "Design"],
};

let palco = null;

// ── língua ─────────────────────────────────────────────────
// [onde está o inglês, como se lê, como se escreve]. O português é guardado já na carga, antes que a página mexa nos textos
const FALAS = [
  ["en", (e) => e.innerHTML, (e, v) => (e.innerHTML = v)],
  ["en-label", (e) => e.getAttribute("aria-label"), (e, v) => e.setAttribute("aria-label", v)],
  ["en-alt", (e) => e.alt, (e, v) => (e.alt = v)],
  ["en-ph", (e) => e.placeholder, (e, v) => (e.placeholder = v)],
].flatMap(([a, le, escreve]) => $$(`[data-${a}]`).map((e) => ({ e, escreve, pt: le(e), en: e.getAttribute("data-" + a) })));
function traduzir(primeira) {
  html.lang = ling === "en" ? "en" : "pt-BR";
  html.dataset.lingua = ling;
  if (!primeira || ling === "en") for (const f of FALAS) f.escreve(f.e, f[ling]);
  const b = $("#lingua");
  b.textContent = ling === "en" ? "PT" : "EN"; b.lang = ling === "en" ? "pt" : "en";
  b.setAttribute("aria-label", ling === "en" ? "Ler em português" : "Read in English");
  document.title = ling === "en" ? "Bruno Müller: your brand is worth more than it looks" : "Bruno Müller: sua marca vale mais do que parece";
  zaps(); filtros(); grade(); cores(); pausas(); nome.rotulo();
  palco?.lingua();
}
$("#lingua").addEventListener("click", () => { ling = ling === "en" ? "pt" : "en"; guarda("lingua", ling); traduzir(); });

function zaps() {
  for (const a of $$("[data-zap]")) {
    if (a.dataset.zap === "nome") levar(a, nome.valor || "Project", nome.mensagem());
    else levar(a, "Project", a.dataset.zap === "audio" ? "" : GERAL[L()]); // áudio: conversa vazia, com o microfone à vista
  }
}

// ── todos os trabalhos ─────────────────────────────────────
let tipo = "todos", tudo = false;
const marcaDe = (o) => (Array.isArray(o.c) ? o.c[L()] : o.c);
const ehTipo = (o, k) => k === "todos" || o.f === k || (k === "motion" && !!o.m); // uma campanha também pode ser motion
const PRIMEIROS = matchMedia("(max-width:640px)").matches ? 10 : 20; // no celular, um de cada mundo; o resto fica a um toque
const el = (t, p = {}, ...f) => { const n = Object.assign(document.createElement(t), p); n.append(...f); return n; };
function filtros() {
  const c = $("#filtros"), n = (k) => (k === "todos" ? OBRAS.length : OBRAS.filter((o) => ehTipo(o, k)).length);
  c.replaceChildren(...Object.keys(TIPOS).map((k) => {
    const b = el("button", { type: "button", onclick: () => { tipo = k; tudo = k !== "todos" || tudo; filtros(); grade(); $(`#filtros [data-k=${k}]`).focus({ preventScroll: true }); palco?.remedir(); } }, TIPOS[k][L()], " ", el("small", { textContent: n(k) }));
    b.dataset.k = k;
    b.setAttribute("aria-pressed", String(k === tipo));
    return b;
  }));
}
const podeVer = matchMedia("(hover:hover) and (prefers-reduced-motion:no-preference)").matches;
function grade() {
  const l = OBRAS.filter((o) => ehTipo(o, tipo)), mostra = tudo || tipo !== "todos" ? l : l.slice(0, PRIMEIROS);
  $("#arq-conta").textContent = ling === "en" ? "Work from 2025 and 2026, with the brand under each piece. Most of it is for Gloss Express, where I run content strategy and direction in-house." : "Peças de 2025 e 2026, com a marca embaixo de cada uma. A maior parte é da Gloss Express, onde cuido de estratégia e direção de conteúdo.";
  $("#grade").replaceChildren(...mostra.map((o) => {
    const q = el("span", { className: "q" }, el("img", { src: o.p, alt: "", loading: "lazy", decoding: "async" }));
    const b = el("button", { type: "button", onclick: () => abrir(o.k) }, q, el("b", { textContent: o.n[L()] }), el("i", { textContent: marcaDe(o) }));
    b.setAttribute("aria-label", `${[o.n[L()], marcaDe(o)].filter(Boolean).join(", ")}. ${o.i ? (L() ? "Open image" : "Ver imagem") : L() ? "Watch" : "Assistir"}`);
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
$("#mais").addEventListener("click", () => { tudo = true; grade(); palco?.remedir(); $(`#grade li:nth-child(${PRIMEIROS + 1}) button`)?.focus({ preventScroll: true }); });

// ── sala de exibição ───────────────────────────────────────
const sala = $("#sala");
function abrir(k) {
  const o = OBRAS.find((x) => x.k === k);
  if (!o) return;
  const t = $("#sala-tela");
  let m;
  if (o.v) {
    m = el("iframe", { src: `https://player.vimeo.com/video/${o.v}?autoplay=1&dnt=1&title=0&byline=0&portrait=0`, allow: "autoplay; fullscreen; picture-in-picture", allowFullscreen: true, title: o.n[L()] });
  } else if (o.i) m = el("img", { src: o.s, alt: [o.n[L()], marcaDe(o)].filter(Boolean).join(", ") });
  else m = el("video", { src: o.s, poster: o.p, controls: true, autoplay: true, playsInline: true, ariaLabel: o.n[L()] });
  m.style.setProperty("--r", o.r);
  t.replaceChildren(m);
  m.play?.()?.catch(() => {}); // dentro do toque: é o que deixa o Safari começar com som
  $("#sala-nome").textContent = o.n[L()];
  $("#sala-ficha").textContent = [marcaDe(o), o.a].filter(Boolean).join(", ");
  for (const [id, x] of [["fiz", o.t], ["desc", o.d], ["junto", o.g]]) { const p = $("#sala-" + id); p.textContent = x ? x[L()].replace(/([^.!?])$/, "$1.") : ""; p.hidden = !x; }
  levar($("#sala-falar"), "About " + o.n[1], L() ? `Hi, Bruno. I saw "${o.n[1]}" in your portfolio and would like to talk about a similar project.` : `Oi, Bruno. Vi "${o.n[0]}" no teu portfólio e queria conversar sobre um projeto parecido.`);
  const barra = innerWidth - html.clientWidth;
  sala.showModal();
  cobrir(true);
  history.scrollRestoration = "manual"; history.pushState({ sala: 1 }, "");
  html.style.overflow = "hidden"; document.body.style.paddingRight = barra + "px";
  $("#sala-fechar").focus();
}
// voltar (o gesto do celular ou o botão do navegador) fecha o filme; quem estava na grade continua na grade
let voltando = false;
if (history.state?.sala) history.replaceState(null, "");
addEventListener("popstate", (e) => {
  if (!sala.open && !voltando && !history.state?.sala) return;
  e.stopImmediatePropagation();
  voltando = false;
  if (sala.open) sala.close();
  setTimeout(() => (history.scrollRestoration = "auto"));
});
sala.addEventListener("close", () => {
  $("#sala-tela").replaceChildren(); html.style.overflow = document.body.style.paddingRight = "";
  if (history.state?.sala) { voltando = true; history.back(); }
  cobrir(false); palco?.acordar();
});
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
    if (!n) return GERAL[L()];
    if (L()) return `Hi, Bruno. I'm with ${n}.${s ? ` What only we can show: ${s}` : ""} I'd like to talk.`.replace(/([^.!?…]) I'd/, "$1. I'd");
    return `Oi, Bruno. Sou da empresa ${n}.${s ? ` O que só a gente pode mostrar: ${s}` : ""} Queria trocar uma ideia.`.replace(/([^.!?…]) Queria/, "$1. Queria");
  },
  /** escolhe a quebra de linha que deixa a letra maior */
  caber(txt) {
    const p = $("#pintura-nome"), pal = txt.trim().split(/\s+/).slice(0, 10);
    p.replaceChildren(txt); p.style.fontSize = "100px"; p.style.whiteSpace = "nowrap";
    const lw = html.clientWidth; // a largura da página, não a da janela: conteúdo estourado aumenta innerWidth no celular
    const lh = Math.min(innerHeight, $(".palco").clientHeight), ret = lw / innerHeight < 1, baixa = !ret && lh < 620;
    // em janela baixa a etiqueta sobe ao lado do nome: a letra para antes dela
    const W = ret ? lw * 0.8 : baixa ? $("#form-nome").getBoundingClientRect().left - lw * 0.044 - 16 : lw * 0.66, H = lh * (ret ? 0.36 : baixa ? 0.56 : 0.47);
    const c = document.createElement("canvas").getContext("2d");
    c.font = "400 100px Letreiro, Arial Black, sans-serif";
    const esp = ret ? -4.5 : -3.5, lidas = new Map(), larg = (t) => { let l = lidas.get(t); if (l === undefined) lidas.set(t, (l = c.measureText(t).width + esp * t.length)); return l; };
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
  $("#erro-nome").hidden = !!v; $("#empresa").toggleAttribute("aria-invalid", !v);
  if (!v) { $("#aviso").textContent = $("#erro-nome").textContent; $("#empresa").focus(); return; }
  $("#empresa").blur();
  nome.pintar(v);
  $("#passo2").focus({ preventScroll: true });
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

// um botão de pausa vale para todos os filmes que rodam sozinhos
let pausado = false;
function pausas() { for (const b of $$("[data-pausa]")) b.textContent = (pausado ? ["Tocar", "Play"] : ["Pausar", "Pause"])[L()]; }
for (const b of $$("[data-pausa]")) b.addEventListener("click", () => { pausado = !pausado; pausar(pausado); pausas(); palco?.acordar(); });

// na versão sem 3D os laços rodam quando entram na tela (com o palco, quem liga é ele)
const vistos = new IntersectionObserver((l) => { for (const x of l) if (html.classList.contains("plano")) rodar(x.target, x.isIntersecting); }, { threshold: 0.35 });
for (const v of lacos) vistos.observe(v);

// ── começa ─────────────────────────────────────────────────
traduzir(true);
// sem o palco para medir, o nome na parede se ajusta aqui: quando a letra chega e quando a tela muda
const parado = () => html.classList.contains("plano") && nome.caber(nome.texto());
document.fonts.load("400 40px Letreiro", "Sua marca").then(parado, () => {});
addEventListener("resize", parado);
// o 3D não veio ou caiu no meio: a página continua, em quadros parados
const plano = () => { if (html.classList.contains("plano")) return; html.classList.remove("tresd", "abrindo", "pronto"); html.classList.add("plano"); palco?.desligar(); parado(); fotos(); };
// nela cada capítulo é uma foto: só baixa a que está chegando
function fotos() {
  const o = new IntersectionObserver((l) => { for (const x of l) if (x.isIntersecting) { x.target.classList.add("perto"); o.unobserve(x.target); } }, { rootMargin: "100% 0px" });
  for (const c of $$(".cap")) o.observe(c);
}
if (html.classList.contains("plano")) fotos();
if (html.classList.contains("tresd")) {
  const fontes = document.fonts.load("400 40px Letreiro", "Sua marca").catch(() => {});
  palco = criarPalco({ lingua: () => ling, desistir: plano });
  palco.aoMedir = () => nome.caber(nome.texto());
  if (/[?&]prova/.test(location.search)) window.palco = palco;
  const c = $("#cena");
  c.addEventListener("webglcontextlost", (e) => { e.preventDefault(); plano(); });
  const mov = matchMedia("(pointer:coarse)").matches, ios = /iPhone|iPad/.test(navigator.userAgent), nuc = navigator.hardwareConcurrency || 4, mem = navigator.deviceMemory || 4;
  const q = /[?&]q=([012])/.exec(location.search)?.[1] ?? (mov ? (!ios && (mem < 4 || nuc < 6) ? 0 : 1) : nuc < 6 ? 1 : 2);
  (async () => {
    try {
      const codigo = import("./cena.js"), foto = $(".still img");
      codigo.catch(() => {});
      if (!foto.complete) await new Promise((ok) => (foto.onload = foto.onerror = ok));
      // a foto da abertura já está na tela: agora as peças descem junto com o código
      const pecas = pedir("m/", +q), gravura = document.fonts.load("600 40px Gravura", "MÜLLER").catch(() => {});
      const { criarCena } = await codigo;
      await Promise.all([fontes, gravura, document.fonts.ready]);
      const cena = await criarCena(c, { pecas, qualidade: +q });
      await cena.preparar();
      if (html.classList.contains("plano")) return;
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
