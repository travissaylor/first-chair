import { gradeOf } from './catalog.ts';
import type { Hill } from './hill.ts';
import { W, type Pt } from './terrain.ts';

const G = 12,
  MOVES: Pt[] = [];
for (let dx = -3; dx <= 3; dx++)
  for (let dy = -2; dy <= 3; dy++)
    if ((Math.abs(dx) === 3 || Math.abs(dy) >= 2 || (Math.abs(dx) < 2 && Math.abs(dy) < 2)) && (dx || dy)) {
      const a = Math.abs(dx),
        b = Math.abs(dy);
      if (a > 1 && b > 1 && a === b) continue;
      if ((a === 0 && b > 1) || (b === 0 && a > 1)) continue;
      MOVES.push([dx, dy]);
    }
/** Finds a pleasant way down from `from` at about the wanted grade, ending in the village or at one of `ends`. Used by the computer players and by the first lesson. */
export function wayDown(h: Hill, from: Pt, want: number, ends: Pt[] = [], avoid = 1): Pt[] | null {
  const t = h.t,
    cols = Math.floor(W / G) + 1,
    rows = Math.floor((t.len + 20) / G) + 1,
    best = new Float64Array(cols * rows).fill(1e9),
    prev = new Int32Array(cols * rows).fill(-1),
    heap: [number, number][] = [],
    H = new Float32Array(cols * rows).fill(-1),
    at = (i: number) => {
      if (H[i] < 0) H[i] = t.at((i % cols) * G, Math.floor(i / cols) * G) + 1;
      return H[i] - 1;
    };
  const push = (c: number, i: number) => {
      heap.push([c, i]);
      let k = heap.length - 1;
      while (k) {
        const p = (k - 1) >> 1;
        if (heap[p][0] <= heap[k][0]) break;
        [heap[p], heap[k]] = [heap[k], heap[p]];
        k = p;
      }
    },
    pop = () => {
      const top = heap[0],
        last = heap.pop()!;
      if (heap.length) {
        heap[0] = last;
        let k = 0;
        for (;;) {
          let m = k;
          const l = 2 * k + 1,
            r = l + 1;
          if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
          if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
          if (m === k) break;
          [heap[m], heap[k]] = [heap[k], heap[m]];
          k = m;
        }
      }
      return top;
    };
  const near = new Uint8Array(cols * rows);
  for (const r of h.s.runs)
    for (const [x, y] of r.pts) {
      const cx = Math.round(x / G),
        cy = Math.round(y / G);
      for (let a = -3; a <= 3; a++)
        for (let b = -3; b <= 3; b++) {
          const X = cx + a,
            Y = cy + b;
          if (X >= 0 && Y >= 0 && X < cols && Y < rows) near[Y * cols + X] = 1;
        }
    }
  const block = new Uint8Array(cols * rows);
  for (const b of h.s.builds)
    if (b.y < h.net.baseY)
      for (let a = -4; a <= 4; a++)
        for (let c = -4; c <= 4; c++) {
          const X = Math.round(b.x / G) + a,
            Y = Math.round(b.y / G) + c;
          if (X >= 0 && Y >= 0 && X < cols && Y < rows) block[Y * cols + X] = 1;
        }
  const s0 = Math.round(from[1] / G) * cols + Math.round(from[0] / G),
    foot = h.net.baseY + 6;
  best[s0] = 0;
  push(0, s0);
  let end = -1;
  while (heap.length) {
    const [c, i] = pop();
    if (c > best[i]) continue;
    const x = i % cols,
      y = Math.floor(i / cols);
    if (y * G > foot || ends.some((e) => Math.hypot(e[0] - x * G, e[1] - y * G) < 34)) {
      end = i;
      break;
    }
    for (const [dx, dy] of MOVES) {
      const X = x + dx,
        Y = y + dy;
      if (X < 4 || Y < 1 || X > cols - 5 || Y >= rows) continue;
      const j = Y * cols + X;
      if (block[j] || !h.opened(X * G, Y * G)) continue;
      const d = Math.hypot(dx, dy) * G,
        drop = at(i) - at(j);
      if (drop < -0.2) continue;
      const g = gradeOf(Math.max(0, drop) / d);
      if (g > 4) continue;
      const over = g - want,
        step =
          d *
          (1 +
            (over > 0 ? over * over * 6 : over * over * 0.7) +
            (near[j] ? avoid * 1.6 : 0) +
            0.25 * Math.abs(dx / Math.hypot(dx, dy))),
        n = c + step;
      if (n < best[j]) {
        best[j] = n;
        prev[j] = i;
        push(n, j);
      }
    }
  }
  if (end < 0) return null;
  const out: Pt[] = [];
  for (let i = end; i >= 0; i = prev[i]) out.push([(i % cols) * G, Math.floor(i / cols) * G]);
  out.reverse();
  out[0] = [from[0], from[1]];
  return out;
}
