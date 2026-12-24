// A tela traseira da câmera: o lugar onde ele passou três anos, do lado de quem aprova.
import * as T from "three";

export function criarTela(malha, qual) {
  // cantos do botão na tela, em centímetros (a tela é vista por trás)
  const ponto = (x, y) => [3.875 - 6.4 * (x / 1024), 1.135 - 3.6 * (y / 576), -4.64];
  const bt = [578, 404, 412, 138];
  const botao = [ponto(bt[0], bt[1]), ponto(bt[0] + bt[2], bt[1]), ponto(bt[0] + bt[2], bt[1] + bt[3]), ponto(bt[0], bt[1] + bt[3])];
  if (!malha) return { botao, desenhar() {} };
  const w = 1024, h = 576, c = document.createElement("canvas");
  c.width = w; c.height = h;
  const g = c.getContext("2d");
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.flipY = false;
  t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter;
  malha.material = new T.MeshStandardMaterial({ color: "#000", roughness: 0.16, metalness: 0, emissive: "#fff", emissiveMap: t, emissiveIntensity: 1.1 });
  malha.castShadow = false;
  const F = "Texto, Arial, sans-serif", D = "Letreiro, Arial, sans-serif";
  let ult = "";
  return {
    malha, botao,
    /** modo: "aprovar" | "aprovado" | "sensor" */
    desenhar(modo, tx) {
      const k = modo + JSON.stringify(tx);
      if (k === ult) return;
      ult = k;
      g.textBaseline = "alphabetic";
      if (modo === "sensor") {
        g.fillStyle = "#0a0706"; g.fillRect(0, 0, w, h);
      } else {
        // um vídeo qualquer, com cara de vídeo qualquer
        const gr = g.createLinearGradient(0, 0, w, h);
        gr.addColorStop(0, "#5d7fa8"); gr.addColorStop(1, "#c9d3dd");
        g.fillStyle = gr; g.fillRect(0, 0, w, h);
        g.fillStyle = "rgba(255,255,255,.9)"; g.textAlign = "center";
        g.font = `600 58px ${F}`; g.fillText(tx.generico[0], w / 2, 176);
        g.font = `500 40px ${F}`; g.fillText(tx.generico[1], w / 2, 234);
        g.fillStyle = "rgba(8,10,12,.8)"; g.fillRect(0, h - 206, w, 206);
        g.textAlign = "left"; g.fillStyle = "#fff";
        g.font = `600 30px ${F}`; g.fillText(tx.arquivo, 38, h - 112);
        g.font = `500 28px ${F}`; g.fillStyle = "#c3ccd5"; g.fillText(tx.nota, 38, h - 68);
        const ok = modo === "aprovado";
        g.fillStyle = ok ? "#2f9e5b" : "#f4f1ea"; g.fillRect(...bt);
        g.fillStyle = ok ? "#fff" : "#120806"; g.textAlign = "center";
        g.font = `400 50px ${D}`; g.fillText(ok ? tx.aprovado : tx.aprovar, bt[0] + bt[2] / 2, bt[1] + bt[3] / 2 + 18);
      }
      t.needsUpdate = true;
    },
  };
}
