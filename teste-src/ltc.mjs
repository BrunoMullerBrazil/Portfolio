// As tabelas da luz de área do three viram um binário de 64 KB em vez de 300 KB de texto.
import { writeFileSync } from "node:fs";
import { RectAreaLightTexturesLib as L } from "three/examples/jsm/lights/RectAreaLightTexturesLib.js";
L.init();
const a = L.LTC_HALF_1.image.data, b = L.LTC_HALF_2.image.data;
const o = new Uint16Array(a.length + b.length);
o.set(a); o.set(b, a.length);
writeFileSync(new URL("../public/teste/m/ltc.bin", import.meta.url), Buffer.from(o.buffer));
console.log("ltc.bin", o.byteLength, L.LTC_HALF_1.image.width, L.LTC_HALF_1.minFilter, L.LTC_HALF_1.magFilter);
