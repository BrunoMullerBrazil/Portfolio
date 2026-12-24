// camera.glb do Blender → GLB leve (quantizado + meshopt).   node comprimir.mjs entrada.glb saida.glb
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dedup, prune, quantize, reorder, weld, meshopt } from "@gltf-transform/functions";
import { MeshoptEncoder } from "meshoptimizer";
import { statSync } from "node:fs";

const [, , de, para] = process.argv;
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.encoder": MeshoptEncoder });
const doc = await io.read(de);
// quem aponta para o texel branco ou não usa UV não precisa carregar UV
for (const m of doc.getRoot().listMeshes()) {
  const n = m.getName();
  for (const p of m.listPrimitives()) {
    if (n.endsWith("__f") || n.startsWith("vidro")) {
      const uv = p.getAttribute("TEXCOORD_0");
      if (uv) { p.setAttribute("TEXCOORD_0", null); }
    }
  }
}
await doc.transform(
  dedup(),
  weld(),
  prune({ keepAttributes: true, keepLeaves: true }),
  meshopt({ encoder: MeshoptEncoder, level: "high", quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 12 }),
);
await io.write(para, doc);
let v = 0, t = 0;
for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) { v += p.getAttribute("POSITION").getCount(); t += p.getIndices().getCount() / 3; }
console.log((statSync(para).size / 1024).toFixed(0) + " KB", "vértices", v, "triângulos", t, "malhas", doc.getRoot().listMeshes().length);
