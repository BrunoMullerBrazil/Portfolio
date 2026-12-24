// O roteiro: um set por capítulo e os quadros-chave que a rolagem percorre.
// Cada quadro: [posição 0..1, o que muda, o que muda só no retrato].
// O que não é dito fica como estava no quadro anterior.
// ret: a base no retrato, composta para 390 x 664 (telefone com as barras à mostra); ret.pe: em que altura desse quadro começa a etiqueta.
// bai: o que muda no telefone deitado (tela de até 460 px de altura).
const VERMELHO = { parede: { a: [0.56, 0.072, 0.025], b: [0.98, 0.9, 0.78], tinta: 1 }, chao: [0.5, 0.062, 0.022] };
const BRANCO = { parede: { a: [0.8, 0.79, 0.76], b: [0.86, 0.66, 0.46], tinta: 0 }, chao: [0.7, 0.69, 0.66] };
const OCRE = { parede: { a: [0.68, 0.31, 0.014], b: [0.03, 0.012, 0.008], tinta: 1 }, chao: [0.6, 0.26, 0.012] };
const ROSA = { parede: { a: [0.78, 0.23, 0.29], b: [0.11, 0.004, 0.012], tinta: 1 }, chao: [0.7, 0.2, 0.25] };
const COBALTO = { parede: { a: [0.022, 0.075, 0.56], b: [0.9, 0.86, 0.78], tinta: 1 }, chao: [0.018, 0.06, 0.48] };

export const CORES = [
  { n: ["Vermelhão", "Vermilion"], c: "#d9481f", a: [0.56, 0.072, 0.025], b: [0.98, 0.9, 0.78] },
  { n: ["Verde", "Green"], c: "#1f8a52", a: [0.035, 0.27, 0.1], b: [0.9, 0.82, 0.62] },
  { n: ["Azul", "Blue"], c: "#2b49c9", a: [0.022, 0.075, 0.56], b: [0.9, 0.86, 0.78] },
  { n: ["Amarelo", "Yellow"], c: "#dd9716", a: [0.68, 0.31, 0.014], b: [0.03, 0.012, 0.008] },
  { n: ["Rosa", "Pink"], c: "#e98a9c", a: [0.78, 0.23, 0.29], b: [0.11, 0.004, 0.012] },
  { n: ["Grafite", "Graphite"], c: "#3a3a3d", a: [0.05, 0.05, 0.055], b: [0.86, 0.66, 0.46] },
];

const SET1 = { canto: [-34, -22], b: [[-19, 20, -9, 5.5, 20, 5.5], [27, 6, -13.4, 9, 6, 9], [37, 13, -13, 9, 13, 9], [5, 1.6, 3, 13, 1.6, 11]] };

export const CAPS = [
  {
    id: "abertura", trilho: 1, h: [150, 140], set: SET1, luz: 1,
    base: { ...VERMELHO, olho: { x: 2, y: 15, z: -6, d: 84, az: 24, el: 9, fov: 30 }, obj: { x: 6, y: 3.2, z: 3, yaw: -14 }, sol: { az: 64, el: 36, gs: 0.55, gx: 0, gy: 0.05, int: 1.55 }, ceu: { int: 0.07 } },
    ret: { olho: { x: 2, y: 9, d: 122, fov: 26 } },
    k: [[0, {}], [0.2, {}], [0.55, { olho: { az: 3, el: 15, y: 13 } }, { olho: { y: 12 } }], [1, { olho: { az: -4, el: 16 } }]],
  },
  {
    id: "volta", trilho: 1, h: [100, 95], set: SET1, luz: 1, frase: "abertura", certo: 2,
    base: { ...VERMELHO, olho: { x: 2, y: 13, z: -6, d: 80, az: -12, el: 12, fov: 30 }, obj: { x: 6, y: 3.2, z: 3, yaw: -14 }, sol: { az: -58, el: 30, gs: 0.55, gx: 0, gy: 0.05, int: 1.6 }, ceu: { int: 0.06 } },
    ret: { olho: { x: 2, y: 13, d: 119, fov: 26 } },
    k: [[0, {}], [0.42, { olho: { az: -7 } }], [0.72, { olho: { x: 2, y: 15, z: -6, d: 84, az: 24, el: 9 } }, { olho: { y: 13, d: 122 } }], [1, {}]],
  },
  {
    // detalhe: o nome na lente. A luz sai da frente e vai para o lado
    id: "gravado", trilho: 1, h: [100, 95], set: SET1, luz: 1,
    base: { ...VERMELHO, parede: { ...VERMELHO.parede, tinta: 0 }, olho: { x: 6.24, y: 11.4, z: 14.5, d: 13.8, az: 81.5, el: 51.8, fov: 24, giro: -97 }, obj: { x: 6, y: 3.2, z: 3, yaw: -14 }, sol: { az: 82, el: 52, gs: 4, int: 1 }, ceu: { int: 0.04 }, mira: { x: 6.24, y: 11.4, z: 13.8, r: 0.13, f: 0 } },
    ret: { olho: { z: 16, d: 21.6, fov: 26, dx: 0.09 } },
    k: [[0, {}], [0.3, { olho: { d: 13.3 } }, { olho: { d: 21.2 } }], [0.62, { sol: { az: -34, el: 37, int: 3.4 }, mira: { f: 1 }, ceu: { int: 0.02 } }], [1, { olho: { d: 12.4 }, sol: { az: -39 } }, { olho: { d: 20.4 } }]],
  },
  {
    id: "retencao", trilho: 1, h: [115, 115], ancora: 0.6, filme: "retencao",
    set: { canto: [-36, -24], b: [[-22, 22, -14, 6, 22, 6], [27, 9, -14, 8, 9, 7], [40, 16, -12, 7, 16, 9], [5, 1.6, 4, 13, 1.6, 11]] },
    base: { ...BRANCO, olho: { x: 2, y: 15, z: -6, d: 84, az: 24, el: 9, fov: 30 }, obj: { x: 6, y: 3.2, z: 4, yaw: -14 }, sol: { int: 0 }, ceu: { int: 0.02 }, filme: { f: 0.0001, x: 0.44, y: 0.45, w: 0.8 }, rec: 1 },
    ret: { pe: 0.664, olho: { x: 2, y: 8, d: 138, fov: 26 }, filme: { x: 0.5, y: 0.265, w: 0.94 } },
    k: [[0, { olho: { az: 15 } }], [0.37, { olho: { az: 19 } }], [0.4, { filme: { f: 1 } }], [0.58, { olho: { az: 24 } }], [1, { filme: { zoom: 1 } }]],
    certo: 3,
  },
  {
    id: "cienp", trilho: 1, h: [95, 95], ancora: 0.45, filme: "cienp",
    set: { canto: [-36, -24], b: [[-15, 13, -12, 9, 13, 8], [22, 24, -16, 6, 24, 5], [36, 9, -9, 8, 9, 9], [5, 1.6, 4, 13, 1.6, 11]] },
    base: { ...BRANCO, olho: { x: 2, y: 15, z: -6, d: 84, az: 24, el: 9, fov: 30 }, obj: { x: 6, y: 3.2, z: 4, yaw: -14 }, sol: { int: 0 }, ceu: { int: 0.014 }, filme: { f: 1, x: 0.44, y: 0.45, w: 0.8 }, rec: 0.25 },
    ret: { pe: 0.654, olho: { x: 2, y: 6.5, d: 138, fov: 26 }, filme: { x: 0.5, y: 0.265, w: 0.94 } },
    k: [[0, { olho: { az: 2, el: 17 } }], [0.45, { olho: { az: 24, el: 9 } }], [1, {}]],
    certo: 1,
  },
  {
    id: "natal", trilho: 1, h: [95, 95], ancora: 0.45, filme: "natal",
    set: { canto: [-36, -24], b: [[-24, 26, -12, 5, 26, 8], [16, 21, -15, 8, 21, 7], [30, 7, -12, 7, 7, 9], [2, 1.6, 4, 16, 1.6, 11]] },
    base: { ...BRANCO, olho: { x: 2, y: 17, z: -6, d: 84, az: 24, el: 9, fov: 30 }, obj: { x: -5, y: 3.2, z: 5, yaw: 30 }, sol: { int: 0 }, ceu: { int: 0.014 }, filme: { f: 1, x: 0.52, y: 0.48, w: 0.3, prop: 0.5625 }, rec: 0.25 },
    ret: { pe: 0.684, olho: { x: 0, y: 8, d: 138, fov: 26 }, filme: { x: 0.53, y: 0.366, w: 0.51 } },
    k: [[0, { olho: { az: 44, el: 14 } }], [0.45, { olho: { az: 24, el: 9 } }], [1, {}]],
    certo: 1,
  },
  {
    id: "paris", trilho: 1, h: [140, 135], ancora: 0.3, luz: 1,
    set: { canto: [-60, -26], b: [] },
    base: { parede: { a: [0.1, 0.33, 0.7], b: [1, 1, 1], tinta: 0 }, chao: [0.085, 0.29, 0.64], olho: { x: 5, y: 11.5, z: -8, d: 96, az: 4, el: 5, fov: 28 }, obj: { some: 1 }, tubo: { f: 1, x: 11, z: 13, yaw: -14, k: 0 }, sol: { az: 27, el: 1.5, gs: 9, int: 1.5, cor: [1, 0.92, 0.8], raio: 62, cone: 2.2 }, ceu: { int: 0.12 } },
    ret: { pe: 0.765, olho: { x: 1.5, y: 4.4, d: 119, fov: 26 }, tubo: { x: 8 }, sol: { az: 17 } },
    k: [[0, {}], [0.4, { olho: { az: 0 } }], [0.62, { tubo: { k: 1 } }], [1, { olho: { az: -3 } }]],
  },
  {
    id: "nome", trilho: 1, h: [125, 125], luz: 1,
    set: { canto: [-34, -22], b: [[-18, 14, -10, 6, 14, 6], [8, 24, -15, 5, 24, 6], [28, 7, -12, 9, 7, 9], [2, 1.6, 6, 11, 1.6, 10]] },
    base: { parede: { a: CORES[1].a, b: CORES[1].b, tinta: 1 }, chao: CORES[1].a.map((x) => x * 0.88), olho: { x: 2, y: 15, z: -6, d: 84, az: 24, el: 9, fov: 30 }, obj: { x: 0, y: 3.2, z: 6, yaw: 6 }, sol: { az: 62, el: 34, gs: 0.9, int: 1.6, tipo: 1 }, ceu: { int: 0.08 } },
    ret: { pe: 0.764, olho: { x: -1, y: 10.5, d: 130, fov: 26 } },
    k: [[0, { olho: { az: 0, el: 16 } }], [0.4, { olho: { az: 24, el: 9 } }], [1, {}]],
    certo: 1,
  },
  {
    id: "ia", trilho: 2, h: [215, 215], luz: 1,
    set: { canto: [-34, -22], b: [[-20, 9, -10, 7, 9, 7], [14, 22, -15, 6, 22, 6], [34, 10, -12, 9, 10, 9], [-3, 1.6, 6, 12, 1.6, 10]] },
    base: { ...COBALTO, olho: { x: 2, y: 15, z: -6, d: 84, az: 24, el: 9, fov: 30 }, obj: { x: -3, y: 3.2, z: 6, yaw: 26 }, sol: { az: 24, el: 14, gs: 6, int: 0.62, cor: [1, 0.98, 0.95] }, ceu: { int: 0.3, cor: [0.9, 0.95, 1] } },
    ret: { olho: { x: -3, y: 15, d: 122, fov: 26 } },
    k: [[0, {}], [0.2, {}], [0.235, { sol: { az: -40, el: 34, gs: 0.6, int: 1.7, cor: [1, 0.86, 0.7] }, ceu: { int: 0.06, cor: [0.55, 0.62, 0.8] } }], [0.41, { sol: { az: -46 } }], [0.42, {}, { parede: { tinta: 0 }, obj: { some: 1 } }], [1, { sol: { az: -64, el: 28 } }]],
  },
  {
    id: "lados", trilho: 2, h: [235, 225], luz: 1,
    set: { canto: [-34, -22], b: [[-20, 16, -11, 6, 16, 6], [24, 8, -13, 8, 8, 8], [38, 18, -12, 8, 18, 8], [4, 1.6, 3, 12, 1.6, 11]] },
    base: { ...OCRE, olho: { x: 2, y: 15, z: -6, d: 84, az: 24, el: 9, fov: 30 }, obj: { x: 4, y: 3.2, z: 3, yaw: 4 }, sol: { az: 66, el: 38, gs: 0.6, int: 1.5 }, ceu: { int: 0.08 } },
    ret: { olho: { x: 2, y: 14, d: 122, fov: 26 } },
    k: [
      [0, {}], [0.15, {}],
      [0.24, { olho: { x: 4, y: 7.4, z: 12, d: 44, az: 24, el: 5 }, obj: { yaw: 22 }, foco: { f: 0.7 } }, { olho: { d: 65, x: 5 }, iris: 0.2, parede: { tinta: 0 } }],
      [0.4, { obj: { yaw: 24 }, olho: { d: 40 }, iris: 0.85 }, { olho: { d: 60 } }],
      [0.47, { obj: { yaw: 158 }, olho: { x: 4, y: 7, z: 4, d: 52, el: 30 }, sol: { az: 92, el: 24 } }, { olho: { d: 76, x: 6.6 } }],
      [0.64, { obj: { yaw: 166 }, sol: { az: 78 } }],
      [0.71, { obj: { yaw: 204 }, olho: { x: 5, y: 5.6, z: 7.5, d: 25, el: 4, az: 22 }, sol: { az: 100, el: 40, int: 1.1 }, foco: { f: 0.9 } }, { olho: { d: 36.5, y: 5 } }],
      [1, {}],
    ],
  },
  {
    id: "servicos", trilho: 2, h: [225, 225], ancora: 0.075, certo: 1,
    set: { canto: [-70, -14], b: [] },
    base: { ...ROSA, olho: { x: -2.6, y: 10.2, z: 0, d: 73, az: 0, el: 5, fov: 28 }, obj: { x: 0, y: 9, z: 1, yaw: -72, apoio: 0 }, sol: { az: 27, el: 22, gs: 0.8, int: 1.5 }, ceu: { int: 0.06 } },
    bai: { olho: { dx: -0.13 } },
    ret: { pe: 0.742, obj: { yaw: -40, pitch: -58, y: 20 }, olho: { x: 0, y: 24, d: 146, fov: 27 } },
    k: [[0, { olho: { az: 13, el: 9 } }], [0.07, { olho: { az: 0, el: 5 } }], [0.145, { obj: { abre: 1 }, ceu: { int: 0.05 } }, { parede: { tinta: 0 } }], [1, { obj: { yaw: -58 } }, { obj: { yaw: -28 } }]],
  },
  {
    // vista de cima: a frase está no chão e o REC fica à mostra. Com a luz apagada, é ele que ilumina
    id: "contato", trilho: 2, h: [100, 100], luz: 1,
    set: { canto: [-80, -70], b: [] },
    base: { ...VERMELHO, olho: { x: 0, y: 0, z: 0, d: 78, az: 0, el: 74, fov: 30 }, obj: { x: -1, y: 0, z: 8.6, yaw: 74 }, sol: { az: 48, el: 22, gs: 0.5, int: 0.62, abre: 0.62, cor: [1, 0.66, 0.36] }, ceu: { int: 0.05, cor: [0.3, 0.42, 1] } },
    ret: { pe: 0.598, olho: { z: 4, d: 125, fov: 26 }, obj: { x: 0, z: 0.4, yaw: 76 } },
    k: [[0, { olho: { az: 14, el: 65 } }], [0.5, { olho: { az: 0, el: 74 } }], [1, {}]],
    certo: 1,
  },
];
