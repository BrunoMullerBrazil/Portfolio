// Tudo o que a cena baixa, pedido de uma vez e cedo: quando o código do 3D chega, as peças já estão a caminho.

/** busca um arquivo; se o navegador souber abrir .gz, baixa um terço do peso */
export async function buscar(url) {
  if ("DecompressionStream" in window) {
    try {
      const r = await fetch(url + ".gz", { priority: "low" });
      if (r.ok) {
        const b = await r.arrayBuffer(), c = new Uint8Array(b, 0, 2);
        if (c[0] === 0x1f && c[1] === 0x8b)
          return await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
        return b;
      }
    } catch {}
  }
  const r = await fetch(url, { priority: "low" });
  if (!r.ok) throw new Error(url);
  return r.arrayBuffer();
}

// abrir a imagem fora da linha principal evita o maior engasgo do celular. O Safari só acerta as opções a partir do 17
const ua = navigator.userAgent;
const webkit = /AppleWebKit/.test(ua) && !/Chrome|Chromium|Edg/.test(ua);
const solta = "createImageBitmap" in window && !(webkit && +(/(?:Version\/|OS )(\d+)/.exec(ua)?.[1] ?? 0) < 17);

export async function imagem(url, vira = false) {
  if (solta) {
    try {
      const r = await fetch(url, { priority: "low" });
      if (r.ok) return await createImageBitmap(await r.blob(), { colorSpaceConversion: "none", premultiplyAlpha: "none", imageOrientation: vira ? "flipY" : "none" });
    } catch {}
  }
  return new Promise((ok, erro) => {
    const i = new Image();
    i.decoding = "async";
    i.onload = () => ok(i);
    i.onerror = () => erro(new Error(url));
    i.src = url;
  });
}

/** as peças que a abertura já usa */
export function pedir(base, qual) {
  const p = Promise.all([
    buscar(base + "camera.glb"),
    buscar(base + "ltc.bin"),
    imagem(base + (qual > 1 ? "atlas.webp" : "atlas-p.webp")),
    ...["pintura", "borracha", "uso", "reboco"].map((n) => imagem(base + n + ".webp")),
    imagem(base + "janela.webp", true),
  ]);
  p.catch(() => {}); // quem espera por elas é a cena; aqui só não vira erro solto
  return p;
}
