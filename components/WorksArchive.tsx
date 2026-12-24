"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLanguage, t, type Translated } from "@/lib/LanguageContext";
import { dict } from "@/lib/translations";
import { withBasePath } from "@/lib/basePath";
import { FOLDER_DATA, PROJECT_DATA, PROJECTS, vimeoPageUrl, vimeoPlayerUrl, type Project, type ProjectData } from "@/lib/projects";
import { commitFiles, getToken, setToken } from "@/lib/ghPublish";
import { SplitText } from "./SplitText";
import { CaseStage } from "./CaseStage";
import { CASES } from "@/lib/cases";
import { CorvoTile, CorvoSpots, CorvoDialog, type CorvoPose, type CorvoFace, type CorvoButton } from "./Corvo";

/*
 * Arquivo — every project in a grid, opened from a pill under the stage.
 *
 * Same language as the rest of the site:
 *   - the pill grows into the archive (clip from the button's own rect) and
 *     shrinks back into it on close — shape continuity, like the loader's
 *     capsule;
 *   - tiles arrive in a frame-timed cascade (foco + settle);
 *   - a tile expands into the player (FLIP from the tile's rect) and
 *     collapses back into it.
 * Thumbnails come from Vimeo's public oEmbed (no keys), cached per session.
 * Videos dropped in public/trabalhos play from the site itself (see
 * scripts/trabalhos.mjs); their thumbnail is a frame of the video.
 */

const F = 1000 / 24;
const EASE = "cubic-bezier(.16,1,.3,1)";
const EASE_IN = "cubic-bezier(.7,0,.84,0)";

const FILTERS: { label: Translated; value: "all" | Project["filter"] }[] = [
  { label: dict.filterAll, value: "all" },
  { label: dict.filterInstitucional, value: "institucional" },
  { label: dict.filterAutoral, value: "autoral" },
  { label: dict.filterCampanha, value: "campanha" },
  { label: dict.filterMotion, value: "motion" },
  { label: dict.filterProduto, value: "produto" },
  { label: dict.filterDesign, value: "design" },
  { label: dict.filterDepoimento, value: "depoimento" },
];

const L = {
  open: { pt: "Ver todos os trabalhos", en: "See all work" },
  eyebrow: { pt: "Arquivo", en: "Archive" },
  title: { pt: "Todos os trabalhos.", en: "All the work." },
  close: { pt: "Fechar", en: "Close" },
  closePlayer: { pt: "Fechar vídeo", en: "Close video" },
};

type VimeoInfo = { thumb: string | null; title: string; vertical: boolean };
const infoCache = new Map<string, VimeoInfo>();
async function vimeoInfo(p: Pick<ProjectData, "vimeoId" | "vimeoHash">): Promise<VimeoInfo | null> {
  const key = p.vimeoId + (p.vimeoHash || "");
  if (infoCache.has(key)) return infoCache.get(key)!;
  try {
    const r = await fetch(`https://vimeo.com/api/oembed.json?url=${encodeURIComponent(vimeoPageUrl(p))}&width=960`);
    if (!r.ok) return null;
    const j = await r.json();
    const info = {
      thumb: typeof j.thumbnail_url === "string" ? j.thumbnail_url : null,
      title: typeof j.title === "string" ? j.title : "",
      vertical: Number(j.height) > Number(j.width),
    };
    infoCache.set(key, info);
    return info;
  } catch {
    return null;
  }
}

// vimeo.com/123, vimeo.com/123/abcd (unlisted), player.vimeo.com/video/123?h=abcd
function parseVimeo(link: string): { vimeoId: string; vimeoHash?: string } | null {
  const m = /vimeo\.com\/(?:video\/)?(\d+)(?:\/([0-9a-f]{6,}))?/i.exec(link);
  if (!m) return null;
  const h = /[?&]h=([0-9a-f]{6,})/i.exec(link)?.[1] || m[2];
  return h ? { vimeoId: m[1], vimeoHash: h } : { vimeoId: m[1] };
}

const pad = (n: number) => (n < 10 ? "0" : "") + n;

// capa em loop: um trecho curto e mudo que só toca enquanto está na tela
function LoopThumb({ src, poster }: { src: string; poster?: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [still, setStill] = useState(false);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return setStill(true);
    const v = ref.current;
    if (!v) return;
    const io = new IntersectionObserver(([e]) => (e.isIntersecting ? v.play().catch(() => {}) : v.pause()), { rootMargin: "120px" });
    io.observe(v);
    return () => io.disconnect();
  }, []);
  if (still && poster) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={poster} alt="" loading="lazy" />;
  }
  return <video ref={ref} className="arc-loop" src={src} poster={poster} muted loop playsInline preload="metadata" aria-hidden="true" />;
}

/*
 * Coleção aberta: palco + stories + gaveta.
 * O episódio da vez fica grande no centro, com os vizinhos esmaecidos dos
 * lados; toca inteiro, mudo de início, com barra de progresso pela duração
 * real e passa sozinho ao terminar. A gaveta à direita lista a série.
 * No celular vira stories em tela cheia, e a lista sobe como gaveta.
 */
function CollectionStage({ members, name, sub, cover, lang, onClose }: {
  members: Project[]; name: string; sub: string; cover: (p: Project) => string | null; lang: "pt" | "en"; onClose: () => void;
}) {
  const [i, setI] = useState(0);
  const [prog, setProg] = useState(0);
  const [muted, setMuted] = useState(true);
  const [paused, setPaused] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [shown, setShown] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const vidRef = useRef<HTMLVideoElement>(null);
  const n = members.length;
  const cur = members[i];
  const en = lang === "en";
  const go = useCallback((k: number) => { setI(((k % n) + n) % n); setProg(0); setPaused(false); }, [n]);
  useEffect(() => { const r = requestAnimationFrame(() => setShown(true)); return () => cancelAnimationFrame(r); }, []);
  // centraliza o episódio da vez
  const center = useCallback(() => {
    const st = stageRef.current, tr = trackRef.current;
    const card = tr?.children[i] as HTMLElement | undefined;
    if (!st || !tr || !card) return;
    tr.style.setProperty("--x", st.clientWidth / 2 - (card.offsetLeft + card.offsetWidth / 2) + "px");
    // o degradê das bordas só usa a sobra: nunca encosta no episódio da vez
    st.style.setProperty("--fade", Math.max(0, Math.min(st.clientWidth * 0.32, (st.clientWidth - card.offsetWidth) / 2 - 8)).toFixed(0) + "px");
  }, [i]);
  useEffect(() => { center(); }, [center]);
  useEffect(() => { window.addEventListener("resize", center); return () => window.removeEventListener("resize", center); }, [center]);
  // teclado: setas trocam, espaço pausa (Esc é tratado pelo arquivo)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") go(i + 1);
      else if (e.key === "ArrowLeft") go(i - 1);
      else if (e.key === " ") { e.preventDefault(); setPaused((p) => !p); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, i]);
  useEffect(() => {
    const v = vidRef.current;
    if (!v) return;
    if (paused) v.pause(); else v.play().catch(() => {});
  }, [paused, i]);
  const kindOf = (p: Project) => (p.kind === "image" ? "img" : p.src ? "vid" : "vimeo");
  const ratio = (p: Project) => p.ratio || (/_16x9\./.test(p.src || "") ? 16 / 9 : /_4x5\./.test(p.src || "") ? 4 / 5 : p.orientation === "vertical" || /_9x16\./.test(p.src || "") ? 9 / 16 : 16 / 9);
  const bars = (
    <span className="cs-bars" aria-hidden="true">
      {members.map((m, k) => (
        <i key={m.id}><b style={{ width: (k < i ? 1 : k === i ? (kindOf(cur) === "vid" ? prog : 1) : 0) * 100 + "%" }} /></i>
      ))}
    </span>
  );
  return (
    <div className={"cs" + (shown ? " in" : "")} role="dialog" aria-modal="true" aria-label={name}>
      <div className="cs-shade" onClick={onClose} />
      <div className="cs-wrap">
        <div className="cs-stage" ref={stageRef}>
          <div className="cs-win">
          <div className="cs-track" ref={trackRef}>
            {members.map((m, k) => {
              const c = cover(m);
              const on = k === i;
              return (
                <div key={m.id} className={"cs-card" + (on ? " cur" : "")} style={{ aspectRatio: String(ratio(m)) }} onClick={() => !on && go(k)}>
                  {on && kindOf(m) === "vid" ? (
                    <video ref={vidRef} key={m.src} src={withBasePath(m.src!)} poster={c || undefined} muted={muted} playsInline autoPlay
                      onTimeUpdate={(e) => { const v = e.currentTarget; if (v.duration) setProg(v.currentTime / v.duration); }}
                      onEnded={() => go(i + 1)} />
                  ) : on && kindOf(m) === "vimeo" ? (
                    <iframe key={m.vimeoId} src={vimeoPlayerUrl(m, "autoplay=1&muted=1&title=0&byline=0&portrait=0")} allow="autoplay; fullscreen; picture-in-picture" title={t(m.name, lang)} />
                  ) : on && kindOf(m) === "img" ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={withBasePath(m.src || m.poster || "")} alt={t(m.name, lang)} />
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    c && <img src={c} alt="" loading="lazy" />
                  )}
                  {on && (
                    <>
                      {bars}
                      <span className="cs-tap" aria-hidden="true">
                        <button type="button" tabIndex={-1} className="l" onClick={(e) => { e.stopPropagation(); go(i - 1); }} />
                        <button type="button" tabIndex={-1} className="r" onClick={(e) => { e.stopPropagation(); go(i + 1); }} />
                      </span>
                      <span className="cs-cap">
                        <span className="cs-ep">{shortName(t(m.name, lang))}<small>{(en ? "Episode " : "Episódio ") + pad(k + 1) + (en ? " of " : " de ") + pad(n)}</small></span>
                        {kindOf(m) === "vid" && (
                          <button type="button" className="cs-snd" onClick={(e) => { e.stopPropagation(); setMuted((x) => !x); }} aria-label={muted ? (en ? "Sound on" : "Ligar som") : (en ? "Mute" : "Tirar som")}>
                            {muted ? (en ? "Sound" : "Som") : (en ? "Mute" : "Mudo")}
                          </button>
                        )}
                      </span>
                    </>
                  )}
                </div>
              );
            })}
          </div>
          </div>
          <button type="button" className="cs-arrow prev" onClick={() => go(i - 1)} aria-label={en ? "Previous" : "Anterior"}>←</button>
          <button type="button" className="cs-arrow next" onClick={() => go(i + 1)} aria-label={en ? "Next" : "Próximo"}>→</button>
          <button type="button" className="cs-sheetbtn" onClick={() => setSheet((x) => !x)}>{en ? "Episodes" : "Episódios"}</button>
          <button type="button" className="cs-x cs-x-m" onClick={onClose} aria-label={en ? "Close" : "Fechar"}>×</button>
        </div>
        <aside className={"cs-drawer" + (sheet ? " up" : "")}>
          <button type="button" className="cs-x" onClick={onClose} aria-label={en ? "Close" : "Fechar"}>×</button>
          <h3 className="cs-title">{name}</h3>
          <span className="cs-meta">{sub} · {pad(n)} {n > 1 ? (en ? "pieces" : "peças") : en ? "piece" : "peça"}</span>
          <div className="cs-list">
            {members.map((m, k) => {
              const c = cover(m);
              return (
                <button key={m.id} type="button" className={"cs-row" + (k === i ? " cur" : "")} onClick={() => { go(k); setSheet(false); }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {c ? <img src={c} alt="" loading="lazy" /> : <span />}
                  <span className="cs-ep">{shortName(t(m.name, lang))}<small>{m.client}{m.year ? " · " + m.year : ""}</small></span>
                  <i>{pad(k + 1)}</i>
                  {k === i && kindOf(m) === "vid" && <span className="cs-pr" style={{ width: prog * 100 + "%" }} />}
                </button>
              );
            })}
          </div>
          {kindOf(cur) === "vid" && (
            <div className="cs-ctrl">
              <button type="button" className="cs-pill" onClick={() => setPaused((p) => !p)}>{paused ? (en ? "Play" : "Continuar") : (en ? "Pause" : "Pausar")}</button>
              <button type="button" className="cs-pill" onClick={() => setMuted((x) => !x)}>{muted ? (en ? "Sound on" : "Ligar som") : (en ? "Mute" : "Tirar som")}</button>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

/*
 * Prévia das coleções (baralhos) com o mouse em cima:
 *   - imagens: a esteira passa com as peças em fila;
 *   - vídeos: montagem em corte seco no player e a tira de miniaturas
 *     quadradas embaixo. Mouse numa miniatura trava naquele episódio;
 *     fora da tira, a montagem segue. Um vídeo toca por vez.
 * No celular a prévia roda quando a coleção está no meio da tela.
 */
/* Formato da casa no mosaico pela proporção da peça: 9:16 ocupa uma casa
   alta, 16:9 uma larga e 4:5/1:1 uma quadrada (algumas viram 2×2). */
type Shape = "tall" | "wide" | "sq" | "big";
function ratioOf(p: Project) {
  if (p.ratio) return p.ratio;
  const m = (p.src || "").match(/_(\d+)x(\d+)\.[a-z0-9]+$/i);
  if (m) return Number(m[1]) / Number(m[2]);
  return p.orientation === "vertical" ? 9 / 16 : 16 / 9;
}
function shapeOf(p: Project): Shape {
  const r = ratioOf(p);
  return r < 0.7 ? "tall" : r > 1.3 ? "wide" : "sq";
}
/* Encaixe do mosaico sem buracos. Vai casa por casa, da esquerda para a
   direita: cada peça entra no primeiro espaço livre com o formato que pede;
   se não couber, olha duas peças adiante por uma que caiba e, em último
   caso, encolhe o formato. Casa que sobrar no fim vira um bloco verde. */
type Rect = { c: number; r: number; w: number; h: number };
const SPAN: Record<Shape, [number, number]> = { sq: [1, 1], tall: [1, 2], wide: [2, 1], big: [2, 2] };
function packGrid(list: { key: string; shape: Shape; moving?: boolean }[], cols: number) {
  const used: boolean[][] = [];
  const own: string[][] = [];
  const movingKey = new Set(list.filter((x) => x.moving).map((x) => x.key));
  const isFree = (r: number, c: number) => !(used[r] && used[r][c]);
  const take = (x: Rect) => { for (let r = x.r; r < x.r + x.h; r++) { used[r] = used[r] || []; for (let c = x.c; c < x.c + x.w; c++) used[r][c] = true; } };
  const fits = (r: number, c: number, w: number, h: number) => {
    if (c + w > cols) return false;
    for (let y = r; y < r + h; y++) for (let x = c; x < c + w; x++) if (!isFree(y, x)) return false;
    return true;
  };
  const firstFree = () => { for (let r = 0; ; r++) for (let c = 0; c < cols; c++) if (isFree(r, c)) return [r, c]; };
  // bloco "Sem recorte." (duas casas) no começo
  const head: Rect = { c: 0, r: 0, w: Math.min(2, cols), h: 1 };
  take(head);
  const out: Record<string, Rect> = {};
  let accent: Rect | null = null;
  const queue = list.slice();
  const FALL: Record<Shape, Shape[]> = { big: ["big", "tall", "wide", "sq"], tall: ["tall", "sq"], wide: ["wide", "sq"], sq: ["sq"] };
  let placed = 0;
  while (queue.length) {
    if (placed === 5 && !accent) { const [r, c] = firstFree()!; accent = { c, r, w: 1, h: 1 }; take(accent); }
    const [r, c] = firstFree()!;
    // vizinhos já postos (esquerda, acima, direita): se algum se mexe, esta casa
    // pede uma peça parada, para as animadas não encostarem umas nas outras
    const touchesMover = (x: Rect) => {
      for (let y = x.r - 1; y <= x.r + x.h; y++)
        for (let z = x.c - 1; z <= x.c + x.w; z++) {
          const edge = (y === x.r - 1 || y === x.r + x.h) !== (z === x.c - 1 || z === x.c + x.w);
          const k = edge ? own[y]?.[z] : undefined;
          if (k && movingKey.has(k)) return true;
        }
      return false;
    };
    // animadas restantes x paradas restantes: guarda paradas para separar as
    // animadas até o fim, em vez de gastá-las todas no começo
    const movLeft = queue.filter((q) => q.moving).length;
    const share = movLeft / queue.length;
    let pick = 0, best = -1e9;
    for (let k = 0; k < Math.min(10, queue.length); k++) {
      const q = queue[k];
      const sh0 = FALL[q.shape].find((x) => fits(r, c, SPAN[x][0], SPAN[x][1])) || "sq";
      const x = { c, r, w: SPAN[sh0][0], h: SPAN[sh0][1] };
      const sc = (sh0 === q.shape ? 2 : 0) + (q.moving ? (touchesMover(x) ? -8 : 3 * share) : touchesMover(x) ? 1 : -3 * share) - k * 0.35;
      if (sc > best) { best = sc; pick = k; }
    }
    const it = queue.splice(pick, 1)[0];
    const sh = FALL[it.shape].find((x) => fits(r, c, SPAN[x][0], SPAN[x][1])) || "sq";
    const rect = { c, r, w: SPAN[sh][0], h: SPAN[sh][1] };
    take(rect);
    for (let y = rect.r; y < rect.r + rect.h; y++) { own[y] = own[y] || []; for (let x = rect.c; x < rect.c + rect.w; x++) own[y][x] = it.key; }
    out[it.key] = rect;
    placed++;
  }
  // conserto: animada encostada em animada troca de lugar com uma parada do
  // mesmo tamanho cuja vizinhança não tenha nenhuma animada
  {
    const at = (y: number, x: number) => Object.keys(out).find((k) => { const q = out[k]; return y >= q.r && y < q.r + q.h && x >= q.c && x < q.c + q.w; });
    const ring = (x: Rect) => {
      const ks = new Set<string>();
      for (let y = x.r - 1; y <= x.r + x.h; y++)
        for (let z = x.c - 1; z <= x.c + x.w; z++) {
          const edge = (y === x.r - 1 || y === x.r + x.h) !== (z === x.c - 1 || z === x.c + x.w);
          if (!edge) continue;
          const k = at(y, z);
          if (k) ks.add(k);
        }
      return ks;
    };
    const bad = (k: string, x: Rect, skip: string[]) => [...ring(x)].some((n) => !skip.includes(n) && movingKey.has(n));
    for (let pass = 0; pass < 6; pass++) {
      let moved = false;
      for (const a of Object.keys(out)) {
        if (!movingKey.has(a) || !bad(a, out[a], [a])) continue;
        const A = out[a];
        const s = Object.keys(out).find((k) => {
          if (movingKey.has(k)) return false;
          const S = out[k];
          if (S.w !== A.w || S.h !== A.h) return false;
          return !bad(a, S, [a, k]);
        });
        if (!s) continue;
        const S = out[s];
        out[s] = { ...A };
        out[a] = { ...S };
        moved = true;
      }
      if (!moved) break;
    }
  }
  // o que ainda encostar fica parado na capa (o loop toca só no hover)
  const still = new Set<string>();
  {
    const cellOf: Record<string, string> = {};
    for (const [k, q] of Object.entries(out)) for (let y = q.r; y < q.r + q.h; y++) for (let x = q.c; x < q.c + q.w; x++) cellOf[y + "," + x] = k;
    for (const k of list.map((x) => x.key)) {
      if (!movingKey.has(k) || !out[k]) continue;
      const q = out[k];
      let hit = false;
      for (let y = q.r - 1; y <= q.r + q.h && !hit; y++)
        for (let x = q.c - 1; x <= q.c + q.w; x++) {
          const edge = (y === q.r - 1 || y === q.r + q.h) !== (x === q.c - 1 || x === q.c + q.w);
          const n = edge ? cellOf[y + "," + x] : undefined;
          if (n && n !== k && movingKey.has(n) && !still.has(n) && (out[n].r < q.r || (out[n].r === q.r && out[n].c < q.c))) { hit = true; break; }
        }
      if (hit) still.add(k);
    }
  }
  // casas que sobraram viram blocos de cor cheia
  const rows = Math.max(0, ...Object.values(out).map((x) => x.r + x.h), head.h);
  const fill: Rect[] = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (isFree(r, c)) { const x = { c, r, w: 1, h: 1 }; fill.push(x); take(x); }
  return { cells: out, accent, fill, still };
}
const CUT = 1600;
const shortName = (s: string) => (s.includes("—") ? s.split("—").pop()!.trim() : s);
function DeckPreview({ members, name, cover, video, lang, still }: {
  members: Project[]; name: string; cover: (p: Project) => string | null; video: boolean; lang: "pt" | "en"; still?: boolean;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const stage = useRef<HTMLSpanElement>(null);
  const [act, setAct] = useState(false);
  const [i, setI] = useState(0);
  const [held, setHeld] = useState(false);
  const n = members.length;
  const strip = members.slice(0, 12);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const tile = ref.current?.closest(".arc-tile");
    if (!tile) return;
    if (window.matchMedia("(hover: hover)").matches) {
      const on = () => setAct(true);
      const off = () => { setAct(false); setHeld(false); };
      tile.addEventListener("mouseenter", on);
      tile.addEventListener("mouseleave", off);
      return () => { tile.removeEventListener("mouseenter", on); tile.removeEventListener("mouseleave", off); };
    }
    const io = new IntersectionObserver(([e]) => setAct(e.isIntersecting), { rootMargin: "-30% 0px -30% 0px" });
    io.observe(tile);
    return () => io.disconnect();
  }, []);
  useEffect(() => { if (!act) setI(0); }, [act]);
  useEffect(() => {
    if (!video || !act || held) return;
    const iv = setInterval(() => setI((k) => (k + 1) % n), CUT);
    return () => clearInterval(iv);
  }, [video, act, held, n]);
  useEffect(() => {
    const st = stage.current;
    if (!st) return;
    st.querySelectorAll("video").forEach((v, k) => {
      if (k === i && act) { v.currentTime = 0; v.play().catch(() => {}); } else v.pause();
    });
  }, [i, act]);
  const first = members[0];
  const firstCover = cover(first);
  return (
    <span ref={ref} className={"arc-thumb arc-deck-stack dk " + (video ? "dk-v" : "dk-i") + (act ? " act" : "") + (held ? " held" : "")}
      style={{ "--n": strip.length, "--dur": (n * 1.8).toFixed(1) + "s", "--cut": CUT / 1000 + "s" } as React.CSSProperties}>
      <i className="dk-edge e2" aria-hidden="true" />
      <i className="dk-edge e1" aria-hidden="true" />
      <span className="dk-clip">
        <span className="dk-cover">
          {first.loop && !act && !still ? <LoopThumb src={withBasePath(first.loop)} poster={firstCover || undefined} />
            : firstCover && /* eslint-disable-next-line @next/next/no-img-element */ <img src={firstCover} alt="" loading="lazy" />}
        </span>
        {act && !video && (
          <span className="dk-track" aria-hidden="true">
            {[...members, ...members].map((m, k) => {
              const c = cover(m);
              return <span key={k} className="dk-c">{c && /* eslint-disable-next-line @next/next/no-img-element */ <img src={c} alt="" />}</span>;
            })}
          </span>
        )}
        {act && video && (
          <>
            <span ref={stage} className="dk-stage" aria-hidden="true">
              {members.map((m, k) => {
                const c = cover(m);
                return (
                  <span key={m.id} className={"dk-s" + (k === i ? " on" : "")}>
                    {m.loop ? <video src={withBasePath(m.loop)} poster={c || undefined} muted loop playsInline preload="auto" />
                      : c && /* eslint-disable-next-line @next/next/no-img-element */ <img src={c} alt="" />}
                  </span>
                );
              })}
            </span>
            <span key={"f" + i} className={"dk-flash" + (i ? " go" : "")} aria-hidden="true" />
            <span className="dk-city" aria-hidden="true">{shortName(t(members[i].name, lang))}</span>
            <span className="dk-tc" aria-hidden="true">{pad(i + 1)} / {pad(n)}{held && <i>{lang === "en" ? "held" : "travado"}</i>}</span>
            <span className="dk-strip" onMouseLeave={() => setHeld(false)}>
              {strip.map((m, k) => {
                const c = cover(m);
                return (
                  <span key={m.id} className={"dk-sq" + (k === i ? " sel" : "")} onMouseEnter={() => { setHeld(true); setI(k); }}>
                    {c && /* eslint-disable-next-line @next/next/no-img-element */ <img src={c} alt="" />}
                    {k === i && <b key={"b" + i + (held ? "h" : "")} />}
                  </span>
                );
              })}
            </span>
          </>
        )}
        <span className="arc-deck-title">{name}</span>
      </span>
      <span className="arc-deck-count">{pad(n)}</span>
    </span>
  );
}

function insetFrom(r: DOMRect) {
  const vw = window.innerWidth, vh = window.innerHeight;
  return `inset(${r.top.toFixed(1)}px ${(vw - r.right).toFixed(1)}px ${(vh - r.bottom).toFixed(1)}px ${r.left.toFixed(1)}px round ${(r.height / 2).toFixed(1)}px)`;
}

export default function WorksArchive({ hoverPreview = false }: { hoverPreview?: boolean } = {}) {
  // /teste: com o mouse em cima, a capa vira um preview mudo do vídeo
  const [peek, setPeek] = useState<string | null>(null);
  const { lang } = useLanguage();
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [filter, setFilter] = useState<"all" | Project["filter"]>("all");
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  const [playing, setPlaying] = useState<Project | null>(null);
  const [videoOn, setVideoOn] = useState(false);

  const btnRef = useRef<HTMLButtonElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const tileRectRef = useRef<DOMRect | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  // ── gallery editor (/#editar): same publish flow as the trajetória editor
  const [editing, setEditing] = useState(false);
  const [list, setList] = useState<ProjectData[]>(PROJECT_DATA);
  const [form, setForm] = useState<ProjectData | null>(null);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [askToken, setAskToken] = useState(false);
  const published = useRef(JSON.stringify(PROJECT_DATA));

  useEffect(() => {
    setMounted(true);
    const on = new URLSearchParams(window.location.search).has("editar") || window.location.hash === "#editar";
    if (on) setEditing(true);
  }, []);

  useEffect(() => {
    document.body.classList.toggle("traj-editing", editing && open);
  }, [editing, open]);

  const ALL: Project[] = editing ? [...list, ...FOLDER_DATA].map((p, i) => ({ ...p, num: pad(i + 1) })) : PROJECTS;
  const items = filter === "all" || editing ? ALL : ALL.filter((p) => p.filter === filter);
  const usedFilters = FILTERS.filter((f) => f.value === "all" || ALL.some((p) => p.filter === f.value));

  // séries (mais de um episódio/versão) viram um baralho; abrir espalha os vídeos na grade
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
  const [stage, setStage] = useState<{ members: Project[]; name: string; sub: string } | null>(null);
  const [caseId, setCaseId] = useState<string | null>(null);
  const [cols, setCols] = useState(4);
  useEffect(() => {
    const read = () => setCols(window.innerWidth <= 620 ? 2 : window.innerWidth <= 1000 ? 3 : 4);
    read();
    window.addEventListener("resize", read);
    return () => window.removeEventListener("resize", read);
  }, []);
  type Cell =
    | { kind: "item"; p: Project; g?: NonNullable<Project["group"]>; first?: boolean; e?: number }
    | { kind: "deck"; g: NonNullable<Project["group"]>; members: Project[] };
  const cells: Cell[] = [];
  {
    const seen = new Set<string>();
    for (const p of items) {
      const g = p.group;
      if (!g || editing) { cells.push({ kind: "item", p }); continue; }
      const members = items.filter((x) => x.group?.id === g.id);
      if (members.length < 2) { cells.push({ kind: "item", p }); continue; }
      const first = !seen.has(g.id);
      seen.add(g.id);
      if (openGroups[g.id]) cells.push({ kind: "item", p, g, first, e: members.indexOf(p) });
      else if (first) cells.push({ kind: "deck", g, members });
    }
  }
  // peças que se mexem (loop na capa) espalhadas por igual entre as paradas,
  // mantendo a ordem de cada grupo
  {
    const moves = (c: Cell) => !!(c.kind === "deck" ? c.members[0].loop : !c.g && c.p.loop);
    if (!editing && !Object.values(openGroups).some(Boolean)) {
      const mv = cells.filter(moves), st = cells.filter((c) => !moves(c));
      if (mv.length && st.length) {
        const out: Cell[] = [];
        let a = 0;
        for (let k = 0; k < st.length; k++) {
          out.push(st[k]);
          const want = Math.round(((k + 1) * mv.length) / st.length);
          while (a < want) out.push(mv[a++]);
        }
        while (a < mv.length) out.push(mv[a++]);
        cells.splice(0, cells.length, ...out);
      }
    }
  }
  // ritmo do mosaico: uma a cada três peças quadradas soltas ganha a casa
  // grande (2×2) e uma a cada três verticais soltas fica numa casa quadrada
  const sqBig = new Set<Project["id"]>();
  const tallSq = new Set<Project["id"]>();
  {
    let k = 0, v = 0;
    for (const c of cells) {
      if (c.kind !== "item" || c.g) continue;
      const sh = shapeOf(c.p);
      if (sh === "sq" && k++ % 3 === 0) sqBig.add(c.p.id);
      if (sh === "tall" && v++ % 3 === 1) tallSq.add(c.p.id);
    }
  }
  const shapeFor = (c: Cell): Shape =>
    c.kind === "deck"
      ? (shapeOf(c.members[0]) === "sq" ? "big" : shapeOf(c.members[0]))
      : sqBig.has(c.p.id) ? "big" : tallSq.has(c.p.id) ? "sq" : shapeOf(c.p);
  const keyOf = (c: Cell) => (c.kind === "deck" ? "g-" + c.g.id : "p-" + c.p.id);
  const pack = editing
    ? null
    : packGrid(cells.map((c) => ({ key: keyOf(c), shape: shapeFor(c), moving: !!(c.kind === "deck" ? c.members[0].loop : c.p.loop) })), cols);
  const placeOf = (c: Cell): { cls: Shape; style: React.CSSProperties } => {
    const x = pack?.cells[keyOf(c)];
    if (!x) return { cls: shapeFor(c), style: {} };
    const cls: Shape = x.w > 1 && x.h > 1 ? "big" : x.w > 1 ? "wide" : x.h > 1 ? "tall" : "sq";
    return { cls, style: { gridColumn: `${x.c + 1} / span ${x.w}`, gridRow: `${x.r + 1} / span ${x.h}` } };
  };
  const coverOf = (p: Project) => (p.src ? (p.poster ? withBasePath(p.poster) : null) : thumbs[p.vimeoId] || null);

  // celular: sem hover, a janela com a galeria rolando abre sozinha quando o botão chega ao meio da tela
  const [rolled, setRolled] = useState(false);
  useEffect(() => {
    const b = btnRef.current;
    if (!hoverPreview || !b || !window.matchMedia("(hover: none)").matches) return;
    const io = new IntersectionObserver(([e]) => setRolled(e.isIntersecting), { rootMargin: "-22% 0px -22% 0px" });
    io.observe(b);
    return () => io.disconnect();
  }, [hoverPreview]);

  // thumbnails, when the archive opens (and for videos added in the editor)
  const idsKey = ALL.map((p) => p.vimeoId + (p.vimeoHash || "")).join(",");
  useEffect(() => {
    // /teste: o botão mostra a galeria rolando no hover, então as capas
    // vêm logo (com folga para não competir com o carregamento da página)
    if (!open && !hoverPreview) return;
    let alive = true;
    ALL.forEach(async (p) => {
      if (p.src) return; // vídeo da pasta: a capa é um quadro dele
      if (!open) await new Promise((r) => setTimeout(r, 1800));
      const info = await vimeoInfo(p);
      if (alive && info?.thumb) setThumbs((s) => (s[p.vimeoId] ? s : { ...s, [p.vimeoId]: info.thumb! }));
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, idsKey]);

  const moveItem = (id: number, d: number) =>
    setList((l) => {
      const i = l.findIndex((x) => x.id === id);
      const j = i + d;
      if (i < 0 || j < 0 || j >= l.length) return l;
      const n = [...l];
      [n[i], n[j]] = [n[j], n[i]];
      return n;
    });
  const toggleFeatured = (id: number) =>
    setList((l) => l.map((x) => (x.id === id ? { ...x, featured: x.featured === false ? undefined : false } : x)));
  const removeItem = (id: number) => {
    if (window.confirm("Remover este trabalho da galeria?")) setList((l) => l.filter((x) => x.id !== id));
  };
  const saveItem = (p: ProjectData) => {
    setList((l) => (l.some((x) => x.id === p.id) ? l.map((x) => (x.id === p.id ? p : x)) : [p, ...l]));
    setForm(null);
  };
  const newItem = (): ProjectData => ({
    id: list.reduce((m, x) => Math.max(m, x.id), 0) + 1,
    name: { pt: "", en: "" },
    client: "",
    year: String(new Date().getFullYear()),
    desc: { pt: "", en: "" },
    tags: { pt: "", en: "" },
    filter: "institucional",
    vimeoId: "",
    orientation: "horizontal",
  });
  const dirty = JSON.stringify(list) !== published.current;

  async function publish() {
    const token = getToken();
    if (!token) return setAskToken(true);
    setBusy(true);
    setStatus("Publicando…");
    try {
      await commitFiles(token, "Galeria: trabalhos editados no site", [
        { path: "lib/projects.json", text: JSON.stringify(list, null, 2) + "\n" },
      ]);
      published.current = JSON.stringify(list);
      setStatus("Publicado. No ar em ~1 min.");
    } catch (err) {
      setStatus(String((err as Error).message || err));
      if (/401|403/.test(String(err))) setAskToken(true);
    } finally {
      setBusy(false);
    }
  }

  // ── open / close the archive ─────────────────────────────────────────
  const doOpen = useCallback(() => {
    setOpen(true);
    window._lenis?.stop();
    document.documentElement.classList.add("arc-lock");
  }, []);

  useEffect(() => {
    if (!open) return;
    const sheet = sheetRef.current;
    const btn = btnRef.current;
    if (!sheet) return;
    sheet.scrollTop = 0;
    if (btn && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      sheet.animate([{ clipPath: insetFrom(btn.getBoundingClientRect()) }, { clipPath: "inset(0px 0px 0px 0px round 0px)" }], {
        duration: F * 18,
        easing: EASE,
      });
    }
    requestAnimationFrame(() => sheet.classList.add("in"));
    closeBtnRef.current?.focus();
  }, [open]);

  const doClose = useCallback(() => {
    const sheet = sheetRef.current;
    const btn = btnRef.current;
    const finish = () => {
      setOpen(false);
      setFilter("all");
      window._lenis?.start();
      document.documentElement.classList.remove("arc-lock");
      btn?.focus();
    };
    if (!sheet || !btn || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return finish();
    sheet.classList.remove("in");
    const a = sheet.animate([{ clipPath: "inset(0px 0px 0px 0px round 0px)" }, { clipPath: insetFrom(btn.getBoundingClientRect()) }], {
      duration: F * 12,
      easing: EASE_IN,
      fill: "forwards",
    });
    a.onfinish = finish;
  }, []);

  // ── player: a tile expands into it, and collapses back ────────────────
  const [fmt, setFmt] = useState(0);
  const shown = playing && playing.formats && fmt ? { ...playing, ...playing.formats[fmt] } : playing;
  function targetRect(p: Project) {
    const vw = window.innerWidth, vh = window.innerHeight;
    const ratio = p.ratio || (p.orientation === "vertical" ? 9 / 16 : 16 / 9);
    let w = Math.min(vw * 0.86, 1180);
    let h = w / ratio;
    const maxH = vh * (p.desc.pt ? 0.7 : 0.78); // com descrição, sobra lugar para ela embaixo
    if (h > maxH) {
      h = maxH;
      w = h * ratio;
    }
    return { left: (vw - w) / 2, top: (vh - h) / 2 - vh * 0.03, width: w, height: h };
  }

  function play(p: Project, tile: HTMLElement) {
    tileRectRef.current = tile.getBoundingClientRect();
    setVideoOn(false);
    setFmt(0);
    setPlaying(p);
  }
  // troca de formato (Feed / Reels): o quadro muda de proporção no lugar
  function pickFormat(k: number) {
    if (!playing?.formats || k === fmt) return;
    const fr = frameRef.current;
    const next = { ...playing, ...playing.formats[k] };
    if (fr) {
      const r = fr.getBoundingClientRect();
      const to = targetRect(next);
      Object.assign(fr.style, { left: to.left + "px", top: to.top + "px", width: to.width + "px", height: to.height + "px" });
      if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches)
        fr.animate(
          [
            { left: r.left + "px", top: r.top + "px", width: r.width + "px", height: r.height + "px" },
            { left: to.left + "px", top: to.top + "px", width: to.width + "px", height: to.height + "px" },
          ],
          { duration: F * 12, easing: EASE }
        );
    }
    setFmt(k);
  }

  useEffect(() => {
    if (!playing) return;
    const fr = frameRef.current;
    const from = tileRectRef.current;
    if (!fr || !from) return;
    const to = targetRect(playing);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    Object.assign(fr.style, { left: to.left + "px", top: to.top + "px", width: to.width + "px", height: to.height + "px" });
    if (reduce) {
      setVideoOn(true);
      return;
    }
    const a = fr.animate(
      [
        { left: from.left + "px", top: from.top + "px", width: from.width + "px", height: from.height + "px", borderRadius: "14px" },
        { left: to.left + "px", top: to.top + "px", width: to.width + "px", height: to.height + "px", borderRadius: "18px" },
      ],
      { duration: F * 16, easing: EASE }
    );
    a.onfinish = () => setVideoOn(true);
  }, [playing]);

  const stopPlaying = useCallback(() => {
    const fr = frameRef.current;
    const to = tileRectRef.current;
    setVideoOn(false);
    if (!fr || !to || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return setPlaying(null);
    const r = fr.getBoundingClientRect();
    const a = fr.animate(
      [
        { left: r.left + "px", top: r.top + "px", width: r.width + "px", height: r.height + "px", borderRadius: "18px", opacity: 1 },
        { left: to.left + "px", top: to.top + "px", width: to.width + "px", height: to.height + "px", borderRadius: "14px", opacity: 0.4 },
      ],
      { duration: F * 11, easing: EASE_IN, fill: "forwards" }
    );
    a.onfinish = () => setPlaying(null);
  }, []);

  // ── o corvo: recepção na primeira visita e o tour dos favoritos ──
  const [crowForce, setCrowForce] = useState<CorvoPose | null>(null);
  const [crowHop, setCrowHop] = useState(false);
  const [crowDlg, setCrowDlg] = useState<{ face: CorvoFace; title: string; sub?: string; buttons: CorvoButton[] } | null>(null);
  const filtersRef = useRef<HTMLDivElement>(null);
  const en = lang === "en";
  const crowSeen = () => {
    try {
      localStorage.setItem("aue-corvo", "1");
    } catch {}
  };
  const closeAll = useCallback(() => {
    setVideoOn(false);
    setPlaying(null);
    setStage(null);
    setCaseId(null);
  }, []);
  const centerRect = () => {
    const w = window.innerWidth, h = window.innerHeight;
    return new DOMRect(w / 2 - 90, h / 2 - 120, 180, 240);
  };
  const playFirst = (test: (p: Project) => boolean) => {
    const p = PROJECTS.find(test);
    if (!p) return;
    tileRectRef.current = centerRect();
    setVideoOn(false);
    setFmt(0);
    setPlaying(p);
  };
  const openGroup = (id: string) => {
    const members = PROJECTS.filter((x) => x.group?.id === id);
    if (!members.length) return;
    setStage({ members, name: t(members[0].group!.name, lang), sub: t(members[0].group!.sub, lang) });
  };
  const STEPS: { title: string; face: CorvoFace; go: () => void }[] = [
    {
      face: "animado",
      title: en ? "Start here: Bruno's path, told in collage." : "Começa por aqui: a trajetória do Bruno, contada em colagem.",
      go: () => playFirst((p) => /Trajet/.test(p.name.pt)),
    },
    {
      face: "neutro",
      title: en ? "CIEnP's institutional film: script, edit, graphics and voiceover." : "O institucional do CIEnP: roteiro, montagem, grafismos e narração.",
      go: () => playFirst((p) => /^CIEnP/.test(p.name.pt)),
    },
    {
      face: "animado",
      title: en ? "A whole afternoon at the salon, told by the one in the chair." : "Uma tarde inteira no salão, contada por quem sentou na cadeira.",
      go: () => playFirst((p) => /tarde inteira/.test(p.name.pt)),
    },
    {
      face: "sorriso",
      title: en ? "Ah para né: his own format, one series per city. Each story is an episode." : "Ah para né: um formato dele, uma série por cidade. Cada story é um episódio.",
      go: () => openGroup("ah-para-ne"),
    },
    {
      face: "neutro",
      title: en ? "Now the backstage: a whole strategy, from diagnosis to risks." : "Agora o bastidor: uma estratégia inteira, do diagnóstico aos riscos.",
      go: () => setCaseId("eu-amo-salao"),
    },
  ];
  const endTour = useCallback(() => {
    crowSeen();
    closeAll();
    setCrowDlg(null);
    setCrowForce(null);
  }, [closeAll]);
  const tourStep = (i: number) => {
    closeAll();
    if (i >= STEPS.length) {
      sheetRef.current?.scrollTo({ top: 0, behavior: "smooth" });
      const fl = filtersRef.current;
      if (fl) {
        fl.classList.remove("crow-hint");
        void fl.offsetWidth;
        fl.classList.add("crow-hint");
      }
      setCrowForce("wave");
      setCrowDlg({
        face: "sorriso",
        title: en ? "From here on it's up to you. Filter by type up top, or just scroll." : "Daqui pra frente é com você. Filtra por tipo ali em cima, ou sai rolando.",
        buttons: [{ label: en ? "Thanks, crow" : "Valeu, corvo", primary: true, onClick: endTour }],
      });
      return;
    }
    const st = STEPS[i];
    window.setTimeout(st.go, 380);
    setCrowDlg({
      face: st.face,
      title: st.title,
      sub: (en ? "Favorite " : "Favorito ") + (i + 1) + (en ? " of " : " de ") + STEPS.length,
      buttons: [
        { label: en ? "Next" : "Próximo", primary: true, onClick: () => tourStep(i + 1) },
        { label: en ? "Leave the tour" : "Sair do tour", onClick: endTour },
      ],
    });
  };
  const crowIntro = (again: boolean) => {
    setCrowForce("wave");
    setCrowDlg({
      face: "neutro",
      title: again
        ? en ? "Want me to show you the favorites again?" : "Quer que eu te mostre os favoritos de novo?"
        : en ? "Hey. First time here?" : "Opa. Primeira vez aqui?",
      sub: again ? undefined : en ? "I picked the 5 brightest works in the house." : "Separei os 5 trabalhos mais brilhantes da casa.",
      buttons: [
        {
          label: again ? (en ? "Let's go" : "Bora") : en ? "Yes" : "É sim",
          primary: true,
          onClick: () => {
            setCrowForce(null);
            tourStep(0);
          },
        },
        {
          label: again ? (en ? "Not now" : "Agora não") : en ? "I know it" : "Já conheço",
          onClick: () => {
            crowSeen();
            setCrowForce(null);
            setCrowDlg(
              again
                ? null
                : {
                    face: "sorriso",
                    title: en ? "Then make yourself at home. I'll be in my frame." : "Então fica à vontade. Tô aqui no meu quadro.",
                    buttons: [{ label: en ? "Thanks" : "Valeu", primary: true, onClick: () => setCrowDlg(null) }],
                  }
            );
          },
        },
      ],
    });
  };
  // primeira visita: susto, pulo, pisca, acena e pergunta
  useEffect(() => {
    if (!open || editing) return;
    let seen = false;
    try {
      seen = localStorage.getItem("aue-corvo") === "1";
    } catch {}
    if (seen) return;
    const ts: number[] = [];
    ts.push(window.setTimeout(() => { setCrowForce("startle"); setCrowHop(true); }, 1100));
    ts.push(window.setTimeout(() => { setCrowHop(false); setCrowForce("blink"); }, 1700));
    ts.push(window.setTimeout(() => setCrowForce("idle"), 1880));
    ts.push(window.setTimeout(() => crowIntro(false), 2300));
    return () => ts.forEach((x) => window.clearTimeout(x));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editing]);
  useEffect(() => {
    sheetRef.current?.classList.toggle("crow-tour", !!crowDlg);
  }, [crowDlg]);
  // no tour, o vídeo ocupa só o espaço livre acima do corvo: o topete
  // pode encostar nele, o resto do corpo não
  useEffect(() => {
    const fr = frameRef.current;
    const dlg = sheetRef.current?.querySelector<HTMLElement>(".crow-dlg");
    if (!crowDlg || !playing || !fr || !dlg) return;
    const fit = () => {
      const h = parseFloat(fr.style.height), top = parseFloat(fr.style.top);
      if (!h) return;
      const perch = dlg.querySelector<HTMLElement>(".crow-perch")?.offsetHeight || 0;
      const y0 = 20;
      const y1 = window.innerHeight - parseFloat(getComputedStyle(dlg).bottom) - dlg.offsetHeight - perch * 0.82;
      const k = Math.min(1, Math.max(0.2, (y1 - y0) / h));
      fr.style.setProperty("--tour-s", k.toFixed(4));
      fr.style.setProperty("--tour-y", ((y0 + y1) / 2 - (top + h / 2)).toFixed(1) + "px");
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(dlg);
    window.addEventListener("resize", fit);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", fit);
    };
  }, [crowDlg, playing, fmt]);
  useEffect(() => {
    if (!open) {
      setCrowDlg(null);
      setCrowForce(null);
    }
  }, [open]);

  // Escape: player first, then the archive
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (caseId) setCaseId(null);
      else if (stage) setStage(null);
      else if (playing) stopPlaying();
      else doClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, playing, stage, caseId, stopPlaying, doClose]);

  // capas para a grade que rola dentro do botão (duas faixas, sentidos opostos)
  const covers = ALL.map((p) => (p.src ? (p.poster ? withBasePath(p.poster) : null) : thumbs[p.vimeoId] || null)).filter(
    (x): x is string => !!x
  );
  const fill = covers.length ? Array.from({ length: Math.max(covers.length, 10) }, (_, i) => covers[i % covers.length]) : [];
  const rollA = fill.filter((_, i) => i % 2 === 0);
  const rollB = fill.filter((_, i) => i % 2 === 1);

  return (
    <>
      <div className="arc-open-wrap">
        <button
          ref={btnRef}
          type="button"
          className={hoverPreview && rollA.length ? "arc-open has-roll" + (rolled ? " rolled" : "") : "arc-open"}
          onClick={doOpen}
          data-cursor="click"
        >
          {hoverPreview && rollA.length > 0 && (
            <span className="arc-roll" aria-hidden="true">
              {[rollA, rollB].map((row, k) => (
                <span key={k} className={k ? "arc-roll-row r2" : "arc-roll-row"}>
                  {[...row, ...row].map((src, i) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img key={i} src={src} alt="" loading="lazy" decoding="async" />
                  ))}
                </span>
              ))}
            </span>
          )}
          <span>{editing ? "Editar galeria" : t(L.open, lang)}</span>
          <span className="arc-count">{pad(ALL.length)}</span>
          <svg width="11" height="11" viewBox="0 0 12 12" fill="none" aria-hidden="true">
            <path d="M2 2h8v8M2 10l8-8" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>

      {mounted &&
        open &&
        createPortal(
          <div className="arc" ref={sheetRef} role="dialog" aria-modal="true" aria-label={t(L.title, lang)} data-lenis-prevent>
            <div className="arc-inner">
              <div className="arc-head">
                <div>
                  <div className="arc-eyebrow">
                    {t(L.eyebrow, lang)} · {pad(ALL.length)}
                  </div>
                  <h2 className="arc-title">
                    <SplitText text={t(L.title, lang)} />
                  </h2>
                </div>
                <button ref={closeBtnRef} type="button" className="arc-close" onClick={doClose} aria-label={t(L.close, lang)}>
                  <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
                    <path d="M2 2l10 10M12 2L2 12" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
                  </svg>
                </button>
              </div>

              <div className="arc-filters" ref={filtersRef}>
                {usedFilters.map((f) => (
                  <button
                    key={f.value}
                    type="button"
                    className={"cine-filter" + (filter === f.value ? " active" : "")}
                    onClick={() => setFilter(f.value)}
                  >
                    {t(f.label, lang)}
                  </button>
                ))}
              </div>

              <div
                className={"arc-grid" + (pack ? " packed" : "") + (pack?.accent ? " has-ac" : "")}
                style={pack?.accent ? ({ "--ac": pack.accent.c + 1, "--ar": pack.accent.r + 1 } as React.CSSProperties) : undefined}
              >
                {pack && !editing && (
                  <div className="arc-crow-cell">
                    <CorvoTile force={crowForce} hop={crowHop} lang={lang} onClick={() => crowIntro(true)} />
                  </div>
                )}
                {editing && (
                  <button type="button" className="arc-tile arc-add" style={{ "--i": 0 } as React.CSSProperties} onClick={() => setForm(newItem())}>
                    <span className="arc-thumb">
                      <span className="arc-add-plus">+</span>
                    </span>
                    <span className="arc-meta">
                      <span className="arc-name">Adicionar vídeo</span>
                      <span className="arc-client">Cole o link do Vimeo</span>
                    </span>
                  </button>
                )}
                {cells.map((c, i) => {
                  const { cls: sh, style: place } = placeOf(c);
                  return c.kind === "deck" ? (
                    <div key={"g-" + c.g.id + filter} className={"arc-cell arc-deck-cell s-" + sh} style={{ "--i": i, ...place } as React.CSSProperties}>
                      <button
                        type="button"
                        className="arc-tile arc-deck"
                        data-cursor="click"
                        aria-expanded={false}
                        onClick={() => (CASES[c.g.id] ? setCaseId(c.g.id) : setStage({ members: c.members, name: t(c.g.name, lang), sub: t(c.g.sub, lang) }))}
                      >
                        <DeckPreview
                          members={c.members}
                          still={!!pack?.still.has(keyOf(c))}
                          name={t(c.g.name, lang)}
                          cover={coverOf}
                          lang={lang}
                          video={c.members.some((m) => m.kind !== "image")}
                        />
                        <span className="arc-meta">
                          <span className="arc-name arc-deck-sub">{t(c.g.sub, lang)}</span>
                          <span className="arc-client">{[c.members[0].client, c.members[0].year].filter(Boolean).join(" • ")}</span>
                        </span>
                      </button>
                    </div>
                  ) : (() => {
                  const p = c.p;
                  return (
                  <div
                    key={p.id + filter}
                    className={"arc-cell s-" + sh + (c.g ? " is-ep" : "")}
                    style={{ "--i": i + (editing ? 1 : 0), "--e": c.e || 0, ...place } as React.CSSProperties}
                  >
                  {c.g && c.first && (
                    <button type="button" className="arc-deck-fold" onClick={() => setOpenGroups((s) => ({ ...s, [c.g!.id]: false }))}>
                      {t(c.g.name, lang)} · {lang === "en" ? "collapse" : "recolher"}
                      <span aria-hidden="true">×</span>
                    </button>
                  )}
                  {editing && !p.src && (
                    <div className="arc-tools">
                      <button type="button" title="Destaque na home" className={p.featured === false ? "" : "on"} onClick={() => toggleFeatured(p.id)}>★</button>
                      <button type="button" title="Mover para trás" onClick={() => moveItem(p.id, -1)}>↑</button>
                      <button type="button" title="Mover para frente" onClick={() => moveItem(p.id, 1)}>↓</button>
                      <button type="button" title="Editar" onClick={() => setForm(list.find((x) => x.id === p.id) || null)}>✎</button>
                      <button type="button" title="Remover" onClick={() => removeItem(p.id)}>✕</button>
                    </div>
                  )}
                  <button
                    type="button"
                    className="arc-tile"
                    onClick={(e) =>
                      editing && !p.src
                        ? setForm(list.find((x) => x.id === p.id) || null)
                        : play(p, e.currentTarget.querySelector(".arc-thumb") as HTMLElement)
                    }
                    data-cursor="click"
                    onMouseEnter={
                      hoverPreview
                        ? (e) => {
                            // a cor entra em máscara circular a partir do ponto onde o cursor chegou
                            const r = e.currentTarget.getBoundingClientRect();
                            e.currentTarget.style.setProperty("--mx", ((e.clientX - r.left) / r.width) * 100 + "%");
                            e.currentTarget.style.setProperty("--my", ((e.clientY - r.top) / r.height) * 100 + "%");
                            setPeek(p.id + "");
                          }
                        : undefined
                    }
                    onMouseLeave={hoverPreview ? () => setPeek((k) => (k === p.id + "" ? null : k)) : undefined}
                  >
                    <span className="arc-thumb" data-orient={p.orientation} style={p.posterPos ? ({ "--pos": p.posterPos } as React.CSSProperties) : undefined}>
                      {p.kind === "image" ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={withBasePath(p.poster || p.src || "")} alt="" loading="lazy" />
                      ) : p.src && p.loop && !pack?.still.has(keyOf(c)) ? (
                        <LoopThumb src={withBasePath(p.loop)} poster={p.poster ? withBasePath(p.poster) : undefined} />
                      ) : p.src ? (
                        p.poster ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={withBasePath(p.poster)} alt="" loading="lazy" />
                        ) : (
                          <video src={withBasePath(p.src) + "#t=0.8"} muted playsInline preload="metadata" aria-hidden="true" />
                        )
                      ) : thumbs[p.vimeoId] ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={thumbs[p.vimeoId]} alt="" loading="lazy" />
                      ) : null}
                      {hoverPreview && peek === p.id + "" && p.kind !== "image" && (
                        p.src ? (
                          <video
                            className="arc-peek"
                            src={withBasePath(p.src)}
                            muted
                            loop
                            playsInline
                            autoPlay
                            aria-hidden="true"
                            onPlaying={(e) => e.currentTarget.classList.add("on")}
                          />
                        ) : (
                          <iframe
                            className="arc-peek"
                            src={vimeoPlayerUrl(p, "background=1&autoplay=1&loop=1&muted=1")}
                            allow="autoplay"
                            tabIndex={-1}
                            aria-hidden="true"
                            title=""
                            onLoad={(e) => {
                              const f = e.currentTarget;
                              // o player leva um instante para o primeiro quadro
                              setTimeout(() => f.classList.add("on"), 450);
                            }}
                          />
                        )
                      )}
                    </span>
                    <span className="arc-meta">
                      <span className="arc-num">{p.num}</span>
                      <span className="arc-name">{t(p.name, lang)}</span>
                      <span className="arc-client">{[p.client, p.year].filter(Boolean).join(" • ")}</span>
                    </span>
                  </button>
                  </div>
                  );
                  })();
                })}
                {pack?.fill.map((x) => (
                  <div key={"fill-" + x.r + "-" + x.c} className="arc-fill" aria-hidden="true"
                    style={{ gridColumn: `${x.c + 1} / span 1`, gridRow: `${x.r + 1} / span 1` }} />
                ))}
                {pack && !editing && (
                  <CorvoSpots spots={[...(pack.accent ? [pack.accent] : []), ...pack.fill]} lang={lang} paused={!!crowDlg || !!playing || !!stage || !!caseId} />
                )}
              </div>
            </div>

            {editing && (
              <div className="traj-bar">
                <span className="traj-hint">★ destaque na home · ↑↓ ordem · ✎ editar · ✕ remover</span>
                <span className="traj-status">{status || (dirty ? "Alterações não publicadas" : "Tudo publicado")}</span>
                <button type="button" onClick={() => setAskToken(true)}>Chave</button>
                <button type="button" className="go" disabled={busy || !dirty} onClick={publish}>
                  {busy ? "Publicando…" : "Publicar"}
                </button>
              </div>
            )}

            {form && (
              <ProjectForm
                initial={form}
                lang={lang}
                onCancel={() => setForm(null)}
                onSave={saveItem}
                onThumb={(id, url) => setThumbs((s) => ({ ...s, [id]: url }))}
              />
            )}

            {askToken && (
              <div className="traj-modal">
                <TokenCard
                  onClose={() => setAskToken(false)}
                  onSave={(tk) => {
                    setToken(tk);
                    setAskToken(false);
                    setStatus("Chave salva neste navegador.");
                  }}
                />
              </div>
            )}

            {/* vinheta desfocada atrás da fala; com um vídeo ou case aberto ela sai, para não cobrir a obra */}
            <div className={"crow-vig" + (crowDlg && !playing && !stage && !caseId ? " in" : "")} aria-hidden="true">
              <i />
              <i />
            </div>

            {crowDlg && (
              <CorvoDialog key={crowDlg.title} face={crowDlg.face} title={crowDlg.title} sub={crowDlg.sub} buttons={crowDlg.buttons} lang={lang} onClose={endTour} perch={!stage && !caseId} />
            )}

            {caseId && CASES[caseId] && <CaseStage data={CASES[caseId]} lang={lang} onClose={() => setCaseId(null)} />}

            {stage && (
              <CollectionStage members={stage.members} name={stage.name} sub={stage.sub} cover={coverOf} lang={lang} onClose={() => setStage(null)} />
            )}

            {playing && (
              <div className="arc-player" onClick={stopPlaying}>
                <div className="arc-frame" ref={frameRef} onClick={(e) => e.stopPropagation()}>
                  {thumbs[playing.vimeoId] && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img className="arc-frame-poster" src={thumbs[playing.vimeoId]} alt="" />
                  )}
                  {shown && shown.kind === "image" && shown.src && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img key={shown.src} className="arc-frame-img" src={withBasePath(shown.src)} alt={t(shown.name, lang)} />
                  )}
                  {videoOn && shown && shown.src && shown.kind !== "image" && (
                    <video key={shown.src} src={withBasePath(shown.src)} poster={shown.poster ? withBasePath(shown.poster) : undefined} controls autoPlay playsInline title={t(shown.name, lang)} />
                  )}
                  {videoOn && !playing.src && (
                    <iframe
                      src={vimeoPlayerUrl(playing, "autoplay=1&title=0&byline=0&portrait=0")}
                      allow="autoplay; fullscreen; picture-in-picture"
                      allowFullScreen
                      title={t(playing.name, lang)}
                    />
                  )}
                </div>
                <div className="arc-player-meta" onClick={(e) => e.stopPropagation()}>
                  <span className="arc-num">{playing.num}</span>
                  <span className="arc-name">{t(playing.name, lang)}</span>
                  <span className="arc-client">{[playing.client, playing.year].filter(Boolean).join(" • ")}</span>
                  {t(playing.desc, lang) && <span className="arc-desc">{t(playing.desc, lang)}</span>}
                  {playing.formats && playing.formats.length > 1 && (
                    <span className="arc-fmt" role="group" aria-label={lang === "en" ? "Format" : "Formato"}>
                      {playing.formats.map((f, k) => (
                        <button key={f.label + k} type="button" className={k === fmt ? "on" : ""} aria-pressed={k === fmt} onClick={() => pickFormat(k)}>
                          {f.label}
                        </button>
                      ))}
                    </span>
                  )}
                </div>
                <button type="button" className="arc-close arc-close-player" onClick={stopPlaying} aria-label={t(L.closePlayer, lang)}>
                  <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
                    <path d="M2 2l10 10M12 2L2 12" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
                  </svg>
                </button>
              </div>
            )}
          </div>,
          document.body
        )}
    </>
  );
}

const CATS: { v: ProjectData["filter"]; l: string }[] = [
  { v: "institucional", l: "Institucional" },
  { v: "autoral", l: "Autorais" },
  { v: "campanha", l: "Campanhas e anúncios" },
  { v: "motion", l: "Motion" },
  { v: "produto", l: "Produto" },
  { v: "design", l: "Design e ativação" },
  { v: "depoimento", l: "Depoimentos e educativos" },
];

function ProjectForm({
  initial,
  onCancel,
  onSave,
  onThumb,
}: {
  initial: ProjectData;
  lang: string;
  onCancel: () => void;
  onSave: (p: ProjectData) => void;
  onThumb: (vimeoId: string, url: string) => void;
}) {
  const [p, setP] = useState<ProjectData>(initial);
  const [link, setLink] = useState(initial.vimeoId ? vimeoPageUrl(initial) : "");
  const [note, setNote] = useState("");
  const set = (patch: Partial<ProjectData>) => setP((x) => ({ ...x, ...patch }));

  async function readLink(v: string) {
    const parsed = parseVimeo(v);
    if (!parsed) {
      setNote(v ? "Link do Vimeo não reconhecido." : "");
      return;
    }
    const next = { ...p, ...parsed, vimeoHash: parsed.vimeoHash };
    setP(next);
    setNote("Lendo o vídeo…");
    const info = await vimeoInfo(next);
    if (!info) {
      setNote("Não consegui ler esse vídeo. Se ele for privado, use o link de compartilhamento (não listado).");
      return;
    }
    if (info.thumb) onThumb(next.vimeoId, info.thumb);
    setP((x) => ({
      ...x,
      orientation: info.vertical ? "vertical" : "horizontal",
      name: x.name.pt ? x.name : { pt: info.title, en: info.title },
    }));
    setNote(info.vertical ? "Vídeo vertical detectado." : "Vídeo horizontal detectado.");
  }

  const ok = !!p.vimeoId && !!p.name.pt.trim();
  const tx = (k: "name" | "desc" | "tags", lng: "pt" | "en", v: string) => set({ [k]: { ...p[k], [lng]: v } } as Partial<ProjectData>);

  return (
    <div className="traj-modal" onClick={onCancel}>
      <form
        className="arc-form"
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          if (!ok) return;
          onSave({
            ...p,
            name: { pt: p.name.pt.trim(), en: (p.name.en || p.name.pt).trim() },
            desc: { pt: p.desc.pt, en: p.desc.en || p.desc.pt },
            tags: { pt: p.tags.pt, en: p.tags.en || p.tags.pt },
            vimeoHash: p.vimeoHash || undefined,
          });
        }}
      >
        <h3>{initial.vimeoId ? "Editar trabalho" : "Adicionar vídeo"}</h3>
        <label>
          Link do Vimeo
          <input value={link} onChange={(e) => setLink(e.target.value)} onBlur={() => readLink(link)} placeholder="https://vimeo.com/…" autoFocus />
        </label>
        {note && <p className="arc-form-note">{note}</p>}
        <div className="arc-form-row">
          <label>
            Título
            <input value={p.name.pt} onChange={(e) => tx("name", "pt", e.target.value)} />
          </label>
          <label>
            Title (EN, opcional)
            <input value={p.name.en} onChange={(e) => tx("name", "en", e.target.value)} />
          </label>
        </div>
        <div className="arc-form-row">
          <label>
            Cliente
            <input value={p.client} onChange={(e) => set({ client: e.target.value })} />
          </label>
          <label>
            Ano
            <input value={p.year} onChange={(e) => set({ year: e.target.value })} inputMode="numeric" />
          </label>
        </div>
        <label>
          Descrição (a decisão de direção + o que resolveu)
          <textarea value={p.desc.pt} onChange={(e) => tx("desc", "pt", e.target.value)} rows={2} />
        </label>
        <label>
          Description (EN, opcional)
          <textarea value={p.desc.en} onChange={(e) => tx("desc", "en", e.target.value)} rows={2} />
        </label>
        <div className="arc-form-row">
          <label>
            Créditos / tags
            <input value={p.tags.pt} onChange={(e) => tx("tags", "pt", e.target.value)} />
          </label>
          <label>
            Credits (EN, opcional)
            <input value={p.tags.en} onChange={(e) => tx("tags", "en", e.target.value)} />
          </label>
        </div>
        <div className="arc-form-row">
          <label>
            Categoria
            <select value={p.filter} onChange={(e) => set({ filter: e.target.value as ProjectData["filter"] })}>
              {CATS.map((c) => (
                <option key={c.v} value={c.v}>
                  {c.l}
                </option>
              ))}
            </select>
          </label>
          <label>
            Formato
            <select value={p.orientation} onChange={(e) => set({ orientation: e.target.value as ProjectData["orientation"] })}>
              <option value="horizontal">Horizontal</option>
              <option value="vertical">Vertical</option>
            </select>
          </label>
        </div>
        <label className="arc-form-check">
          <input type="checkbox" checked={p.featured !== false} onChange={(e) => set({ featured: e.target.checked ? undefined : false })} />
          Destaque na galeria da home
        </label>
        <div className="traj-modal-row">
          <button type="button" onClick={onCancel}>
            Cancelar
          </button>
          <button type="submit" className="go" disabled={!ok}>
            Salvar
          </button>
        </div>
      </form>
    </div>
  );
}

function TokenCard({ onClose, onSave }: { onClose: () => void; onSave: (t: string) => void }) {
  const [v, setV] = useState("");
  return (
    <div className="traj-modal-card">
      <h3>Chave do GitHub</h3>
      <p>
        A mesma chave do editor da trajetória: <b>fine-grained</b>, só o repositório <b>Portfolio</b>,{" "}
        <b>Contents: Read and write</b>. Fica salva só neste navegador.
      </p>
      <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">
        Criar chave no GitHub ↗
      </a>
      <input type="password" placeholder="github_pat_…" value={v} onChange={(e) => setV(e.target.value.trim())} autoFocus />
      <div className="traj-modal-row">
        <button type="button" onClick={onClose}>
          Cancelar
        </button>
        <button type="button" className="go" disabled={!v} onClick={() => onSave(v)}>
          Salvar chave
        </button>
      </div>
    </div>
  );
}
