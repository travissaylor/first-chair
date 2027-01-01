/** What to render. Each cell: name, model, uniforms, the box it needs in world units (left, bottom, right, top) and pixels per unit. */
export const SHEETS = { people: { q: 88 }, wild: { q: 82 }, works: { q: 84 } };
const cells = [],
  add = (sheet, name, model, u, box, ppu) => cells.push({ sheet, name, model, u, box, ppu });
const TREE = [
  [-19, -10, 19, 60],
  [-18, -9, 18, 62],
  [-18, -9, 18, 50],
  [-15, -8, 15, 54],
  [-17, -9, 17, 52],
  [-11, -7, 11, 11],
  [-5, -4, 5, 6],
  [-17, -10, 17, 13],
  [-17, -10, 17, 13],
  [-17, -6, 17, 9],
];
['fir0', 'fir1', 'fir2', 'fir3', 'larch', 'bush', 'stump', 'rock0', 'rock1', 'log'].forEach((n, v) =>
  add('wild', n, 'tree', { uVar: v }, TREE[v], 2.7),
);
const T = Math.PI * 2,
  S = [-13, -9, 13, 24],
  PPU = 3.2,
  HEAD = 16,
  W = 'people';
// Headings turn from facing the viewer (0) toward the right of the picture.
for (const [tag, uC, hat] of [
  ['s', 0, 0],
  ['b', 1, 1],
])
  for (let i = 0; i < HEAD; i++)
    for (const [p, u] of [
      ['glide', { uVar: 0 }],
      ['left', { uVar: 1, uA: 1 }],
      ['right', { uVar: 1, uA: -1 }],
    ])
      add(W, `${tag}-${p}-${i}`, 'skier', { ...u, uC, uB: hat, uYaw: (-i / HEAD) * T }, S, PPU);
for (let i = 0; i < 8; i++)
  for (const [p, v] of [
    ['plough', 2],
    ['stand', 5],
    ['walka', 6],
    ['walkb', 7],
    ['tow', 9],
  ])
    add(W, `s-${p}-${i}`, 'skier', { uVar: v, uYaw: (-i / 8) * T, uB: 0 }, S, PPU);
for (let i = 0; i < 16; i++) add(W, `s-tuck-${i}`, 'skier', { uVar: 3, uYaw: (-i / 16) * T, uB: 1 }, S, PPU);
for (let i = 0; i < 8; i++)
  for (const [p, v] of [
    ['stand', 5],
    ['walka', 6],
    ['walkb', 7],
    ['tow', 9],
  ])
    add(W, `b-${p}-${i}`, 'skier', { uVar: v, uC: 1, uYaw: (-i / 8) * T, uB: 1 }, S, PPU);
for (const [tag, uC] of [
  ['s', 0],
  ['b', 1],
])
  for (let i = 0; i < 4; i++) {
    add(W, `${tag}-fall-${i}`, 'skier', { uVar: 4, uC, uYaw: (-i / 4) * T + 0.5, uB: uC }, [-17, -13, 17, 16], PPU);
    add(W, `${tag}-cheer-${i}`, 'skier', { uVar: 8, uC, uYaw: (i - 1.5) * 0.5, uB: uC }, [-13, -9, 13, 29], PPU);
  }
for (let i = 0; i < 8; i++)
  for (const [p, v] of [
    ['stand', 5],
    ['walka', 6],
    ['walkb', 7],
  ])
    add(W, `p-${p}-${i}`, 'skier', { uVar: v, uC: 2, uYaw: (-i / 8) * T, uB: 2 }, S, PPU);
for (const [tag, uC] of [
  ['s', 0],
  ['b', 1],
])
  for (let i = 0; i < 5; i++)
    add(W, `${tag}-sit-${i}`, 'skier', { uVar: 10, uC, uYaw: Math.PI + (i - 2) * 0.35, uB: uC }, S, PPU);
// Buildings, by the order they appear in the catalogue, three levels each. Turned a little, so a side wall shows.
const HOUSE = {
  cocoa: [
    [-17, -10, 17, 32],
    [-17, -10, 24, 32],
    [-22, -12, 25, 34],
  ],
  rental: [
    [-22, -12, 22, 36],
    [-30, -12, 23, 36],
    [-32, -12, 25, 40],
  ],
  school: [
    [-18, -12, 18, 44],
    [-34, -12, 18, 44],
    [-34, -12, 34, 46],
  ],
  patrol: [
    [-19, -12, 23, 33],
    [-24, -14, 23, 33],
    [-24, -14, 25, 33],
  ],
  waffle: [
    [-18, -13, 18, 35],
    [-26, -13, 19, 37],
    [-26, -17, 31, 38],
  ],
  garage: [
    [-24, -14, 27, 28],
    [-27, -14, 30, 29],
    [-34, -20, 33, 34],
  ],
  pump: [
    [-22, -13, 26, 32],
    [-24, -13, 26, 44],
    [-24, -14, 27, 47],
  ],
  lodge: [
    [-31, -20, 31, 54],
    [-34, -22, 50, 54],
    [-50, -22, 53, 58],
  ],
  mast: [
    [-11, -8, 16, 40],
    [-12, -8, 16, 44],
    [-23, -10, 17, 48],
  ],
  park: [
    [-23, -21, 21, 31],
    [-24, -21, 29, 31],
    [-25, -21, 31, 34],
  ],
  fire: [
    [-17, -13, 17, 14],
    [-17, -14, 17, 14],
    [-19, -14, 19, 22],
  ],
  race: [
    [-15, -15, 15, 22],
    [-30, -15, 16, 24],
    [-31, -15, 25, 26],
  ],
  lamps: [
    [-20, -14, 20, 33],
    [-24, -14, 20, 33],
    [-26, -16, 24, 33],
  ],
  wax: [
    [-17, -12, 17, 21],
    [-19, -12, 26, 21],
    [-21, -12, 28, 24],
  ],
  garden: [
    [-24, -16, 24, 23],
    [-26, -17, 26, 23],
    [-28, -20, 40, 25],
  ],
  inn: [
    [-36, -22, 34, 60],
    [-36, -22, 34, 67],
    [-36, -22, 47, 70],
  ],
  view: [
    [-15, -13, 15, 20],
    [-18, -13, 18, 25],
    [-21, -20, 21, 25],
  ],
  band: [
    [-18, -14, 18, 32],
    [-18, -14, 18, 34],
    [-19, -14, 19, 34],
  ],
  bus: [
    [-22, -12, 25, 22],
    [-22, -12, 29, 28],
    [-22, -12, 29, 28],
  ],
  sauna: [
    [-18, -16, 16, 32],
    [-18, -16, 26, 32],
    [-22, -16, 27, 32],
  ],
};
const TURN = {
  lodge: 0.32,
  inn: 0.3,
  fire: 0,
  band: 0.2,
  mast: 0.45,
  garden: 0.22,
  garage: -0.34,
  pump: 0.28,
  bus: 0.3,
  race: 0.25,
  view: -0.35,
  rental: -0.3,
  waffle: 0.34,
  wax: 0.3,
};
Object.entries(HOUSE).forEach(([k, boxes], v) =>
  boxes.forEach((b, i) => add('works', `${k}${i + 1}`, 'house', { uVar: v, uA: i + 1, uYaw: TURN[k] ?? 0.36 }, b, 2.7)),
);
[
  [-17, -12, 17, 30],
  [-16, -13, 16, 34],
  [-20, -13, 20, 25],
  [-14, -13, 14, 50],
].forEach((b, i) =>
  add('works', `home${i}`, 'house', { uVar: 20 + i, uA: 1, uYaw: [0.45, -0.4, 0.3, -0.3][i] }, b, 2.7),
);
// Lifts turn with their line. Yaw 0 climbs straight away from the viewer; the mirror image covers the other side.
const ST = {
    rope: [-12, -10, 13, 14],
    carpet: [-13, -13, 16, 14],
    tbar: [-15, -12, 18, 21],
    double: [-18, -14, 21, 25],
    quad: [-20, -16, 23, 27],
    six: [-22, -18, 24, 26],
    gondola: [-26, -20, 26, 28],
    tram: [-30, -20, 30, 38],
  },
  CAR = {
    rope: [-4, -4, 4, 4],
    tbar: [-5, -10, 5, 4],
    double: [-8, -20, 8, 4],
    quad: [-10, -20, 10, 4],
    six: [-12, -20, 12, 4],
    gondola: [-9, -22, 9, 4],
    tram: [-15, -31, 15, 5],
  };
Object.entries(ST).forEach(([k, b], v) =>
  [0, 1, 2].forEach((j) => {
    add('works', `st-${k}-${j}`, 'lift', { uVar: v, uYaw: -j * 0.42 }, b, 2.7);
    if (CAR[k]) add('works', `car-${k}-${j}`, 'lift', { uVar: 10 + v, uYaw: -j * 0.42 }, CAR[k], 3);
  }),
);
[0, 1, 2].forEach((j) => {
  add('works', `post-0-${j}`, 'lift', { uVar: 20, uYaw: -j * 0.42 }, [-10, -5, 10, 29], 2.7);
  add('works', `post-1-${j}`, 'lift', { uVar: 21, uYaw: -j * 0.42 }, [-13, -6, 13, 39], 2.7);
  add('works', `post-2-${j}`, 'lift', { uVar: 22, uYaw: -j * 0.42 }, [-13, -9, 13, 54], 2.7);
});
for (let i = 0; i < 8; i++)
  add('works', `groomer-${i}`, 'lift', { uVar: 30, uYaw: (-i / 8) * T }, [-16, -13, 16, 16], 2.7);
const P = {
  gun: [31, [-8, -9, 9, 14], 0.5],
  lamp: [32, [-3, -4, 9, 24]],
  sign0: [33, [-6, -4, 6, 17]],
  sign1: [34, [-6, -4, 6, 17]],
  sign2: [35, [-7, -4, 7, 18]],
  sign3: [36, [-10, -4, 10, 17]],
  flag: [37, [-3, -4, 12, 23], 0.2],
  gate0: [38, [-6, -4, 6, 12]],
  gate1: [38, [-6, -4, 6, 12], 0, 1],
  finish: [39, [-21, -5, 21, 21]],
  jump: [40, [-13, -9, 13, 17]],
  rail: [41, [-12, -6, 12, 8]],
  box: [42, [-11, -7, 11, 8]],
  snowman: [43, [-9, -5, 9, 18], 0.2],
  snowman2: [43, [-9, -5, 9, 18], -0.5, 1],
  tree: [45, [-17, -10, 17, 56]],
  seat: [46, [-8, -4, 8, 8], 3.5],
  arch: [47, [-28, -5, 28, 28]],
  statue: [48, [-11, -9, 11, 22], 0.6],
  letterbox: [49, [-5, -4, 6, 15], 0.5],
  bighat: [50, [-11, -5, 11, 25]],
  screen: [51, [-18, -4, 18, 21], 0.25],
  star: [52, [-8, -5, 8, 21], 0.2],
  fish: [53, [-14, -5, 12, 14], 0.2],
  tuba: [54, [-9, -2, 9, 20], 0.2],
  oona: [55, [-12, -5, 12, 10], 0.3],
  boat: [60, [-18, -8, 18, 18], 0.3],
  lighthouse: [61, [-11, -9, 11, 50]],
  abbey: [62, [-25, -12, 25, 42], 0.35],
  icearch: [63, [-24, -12, 24, 23], 0.2],
  spring: [64, [-17, -11, 17, 10]],
  elder: [65, [-42, -16, 42, 84]],
  dome: [66, [-15, -12, 15, 28], 0.4],
};
for (const [k, [v, b, yaw = 0, uB = 0]] of Object.entries(P))
  add('works', k, 'lift', { uVar: v, uYaw: yaw, uB }, b, 2.7);
[0.5, -0.7, 2.6].forEach((y, i) => add('works', `car${i}`, 'lift', { uVar: 44, uYaw: y }, [-10, -8, 10, 13], 2.7));
export { cells as CELLS };
