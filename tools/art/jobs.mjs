/** What to render. Each cell: name, model, uniforms, the box it needs in world units (left, bottom, right, top) and pixels per unit. */
export const SHEETS = { people: { q: 88 }, wild: { q: 82 }, works: { q: 84 } };
const cells = [], add = (sheet, name, model, u, box, ppu) => cells.push({ sheet, name, model, u, box, ppu });
const TREE = [[-19, -10, 19, 60], [-18, -9, 18, 62], [-18, -9, 18, 50], [-15, -8, 15, 54], [-17, -9, 17, 52], [-11, -7, 11, 11], [-5, -4, 5, 6], [-17, -10, 17, 13], [-17, -10, 17, 13], [-17, -6, 17, 9]];
['fir0', 'fir1', 'fir2', 'fir3', 'larch', 'bush', 'stump', 'rock0', 'rock1', 'log'].forEach((n, v) => add('wild', n, 'tree', { uVar: v }, TREE[v], 2.7));
const T = Math.PI * 2, S = [-13, -9, 13, 24], PPU = 3.2, HEAD = 16, W = 'people';
// Headings turn from facing the viewer (0) toward the right of the picture.
for (const [tag, uC, hat] of [['s', 0, 0], ['b', 1, 1]]) for (let i = 0; i < HEAD; i++) for (const [p, u] of [['glide', { uVar: 0 }], ['left', { uVar: 1, uA: 1 }], ['right', { uVar: 1, uA: -1 }]]) add(W, `${tag}-${p}-${i}`, 'skier', { ...u, uC, uB: hat, uYaw: (-i / HEAD) * T }, S, PPU);
for (let i = 0; i < 8; i++) for (const [p, v] of [['plough', 2], ['stand', 5], ['walka', 6], ['walkb', 7], ['tow', 9]]) add(W, `s-${p}-${i}`, 'skier', { uVar: v, uYaw: (-i / 8) * T, uB: 0 }, S, PPU);
for (let i = 0; i < 16; i++) add(W, `s-tuck-${i}`, 'skier', { uVar: 3, uYaw: (-i / 16) * T, uB: 1 }, S, PPU);
for (let i = 0; i < 8; i++) for (const [p, v] of [['stand', 5], ['walka', 6], ['walkb', 7], ['tow', 9]]) add(W, `b-${p}-${i}`, 'skier', { uVar: v, uC: 1, uYaw: (-i / 8) * T, uB: 1 }, S, PPU);
for (const [tag, uC] of [['s', 0], ['b', 1]]) for (let i = 0; i < 4; i++) { add(W, `${tag}-fall-${i}`, 'skier', { uVar: 4, uC, uYaw: (-i / 4) * T + 0.5, uB: uC }, [-17, -13, 17, 16], PPU); add(W, `${tag}-cheer-${i}`, 'skier', { uVar: 8, uC, uYaw: (i - 1.5) * 0.5, uB: uC }, [-13, -9, 13, 29], PPU); }
for (const [tag, uC] of [['s', 0], ['b', 1]]) for (let i = 0; i < 5; i++) add(W, `${tag}-sit-${i}`, 'skier', { uVar: 10, uC, uYaw: Math.PI + (i - 2) * 0.35, uB: uC }, S, PPU);
export { cells as CELLS };
