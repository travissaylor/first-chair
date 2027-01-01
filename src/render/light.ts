import { clamp, lerp } from '../sim/terrain.ts';

export type RGB = [number, number, number];
const hex = (s: string): RGB => [
  parseInt(s.slice(1, 3), 16) / 255,
  parseInt(s.slice(3, 5), 16) / 255,
  parseInt(s.slice(5, 7), 16) / 255,
];
/** The colours of the day. `shade`, `mid` and `light` paint snow from shadow to sun. Time runs 0 at dawn, 0.5 at noon, 0.85 at sunset, 1 at night. */
interface Key {
  t: number;
  shade: RGB;
  mid: RGB;
  light: RGB;
  top: RGB;
  low: RGB;
  az: number;
  el: number;
  lamps: number;
}
const K = (
  t: number,
  shade: string,
  mid: string,
  light: string,
  top: string,
  low: string,
  az: number,
  el: number,
  lamps: number,
): Key => ({ t, shade: hex(shade), mid: hex(mid), light: hex(light), top: hex(top), low: hex(low), az, el, lamps });
const KEYS: Key[] = [
  K(0, '#6480ba', '#b0a9d2', '#ffc79c', '#6f9bd6', '#ffd3b4', -78, 7, 0.75),
  K(0.1, '#7093cb', '#bcc8e8', '#ffeccf', '#5f9fe2', '#fbe6d0', -72, 16, 0.15),
  K(0.28, '#7ba0d6', '#c9d8f0', '#fff6e2', '#4b95e2', '#cfe8f8', -58, 30, 0),
  K(0.5, '#7ea4da', '#cfdcf1', '#fffaee', '#4690e0', '#c4e4f8', -18, 40, 0),
  K(0.68, '#7598d2', '#d2d4ea', '#fff1d4', '#4e92dc', '#dbe9f3', 40, 28, 0),
  K(0.8, '#6a83c2', '#d3b9d3', '#ffdba4', '#5a86cf', '#ffdfb6', 62, 15, 0.25),
  K(0.88, '#4d62a8', '#a886bd', '#ffab7c', '#41589f', '#ff9f78', 76, 7, 0.8),
  K(0.94, '#2f4284', '#6170ac', '#a58cbc', '#23356f', '#a56f98', 80, 5, 1),
  K(1, '#1b2a58', '#304c86', '#6d92cc', '#0d1738', '#2b4681', -50, 34, 1),
];
export interface Mood extends Omit<Key, 't'> {
  sun: RGB;
  gloom: number;
  tod: number;
}
const mixRgb = (a: RGB, b: RGB, t: number): RGB => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
/** Every peak has its own air: how it bends the shadows, the sunlit snow and the sky. */
const AIR: Record<string, [shade: RGB, light: RGB, sky: RGB]> = {
  sunny: [
    [1.1, 1, 0.94],
    [1.04, 1, 0.9],
    [1.1, 1.03, 0.92],
  ],
  windy: [
    [0.92, 1, 1.04],
    [0.96, 1, 1.04],
    [0.86, 0.98, 1.06],
  ],
  dry: [
    [0.9, 1.06, 1.1],
    [0.94, 1, 1.06],
    [0.78, 0.96, 1.12],
  ],
  powder: [
    [0.98, 1, 1.06],
    [0.98, 0.99, 1.05],
    [0.96, 0.98, 1.08],
  ],
  old: [
    [0.88, 1.04, 0.94],
    [1, 1.02, 0.92],
    [0.9, 1.05, 0.96],
  ],
  glacier: [
    [0.76, 1.12, 1.12],
    [0.9, 1.03, 1.05],
    [0.74, 1.06, 1.1],
  ],
  boats: [
    [0.84, 1.1, 1.06],
    [1, 1.01, 0.98],
    [0.8, 1.12, 1.04],
  ],
  narrow: [
    [0.94, 0.94, 1.1],
    [1, 0.97, 1],
    [0.94, 0.96, 1.1],
  ],
  steep: [
    [0.94, 0.9, 1.08],
    [1.02, 0.96, 0.96],
    [0.96, 0.9, 1.06],
  ],
  gentle: [
    [1.08, 1.02, 1.06],
    [1.02, 1, 0.98],
    [1.04, 1.02, 1],
  ],
  fog: [
    [1.06, 1.06, 1.02],
    [0.97, 0.99, 1.01],
    [1.08, 1.04, 0.98],
  ],
  spring: [
    [1.1, 0.96, 1.04],
    [1.04, 0.98, 0.97],
    [1.14, 0.94, 1],
  ],
  far: [
    [1, 0.92, 1.12],
    [1, 0.97, 1.03],
    [1.06, 0.9, 1.1],
  ],
};
const tint = (c: RGB, k: RGB, much = 1): RGB => [
  Math.min(1, c[0] * lerp(1, k[0], much)),
  Math.min(1, c[1] * lerp(1, k[1], much)),
  Math.min(1, c[2] * lerp(1, k[2], much)),
];
/** `gloom` is 0 under a clear sky and 1 in a storm. */
export function mood(tod: number, gloom: number, nature = ''): Mood {
  const t = clamp(tod);
  let i = 0;
  while (i < KEYS.length - 2 && KEYS[i + 1].t < t) i++;
  const a = KEYS[i],
    b = KEYS[i + 1],
    f = clamp((t - a.t) / (b.t - a.t)),
    dark = clamp((t - 0.82) / 0.12),
    az = ((t > 0.94 ? lerp(-50, -50, f) : lerp(a.az, b.az, f)) * Math.PI) / 180,
    el = (lerp(a.el, b.el, f) * Math.PI) / 180;
  const grey = lerp(1, 0.32, dark),
    G: RGB = [0.73 * grey, 0.79 * grey, 0.88 * grey * (1 + dark * 0.25)],
    shade = mixRgb(a.shade, b.shade, f),
    mid = mixRgb(a.mid, b.mid, f),
    light = mixRgb(a.light, b.light, f),
    g = gloom;
  const m = blend(),
    air = AIR[nature];
  if (!air) return m;
  return {
    ...m,
    shade: tint(m.shade, air[0]),
    mid: tint(tint(m.mid, air[0], 0.5), air[1], 0.5),
    light: tint(m.light, air[1]),
    top: tint(m.top, air[2]),
    low: tint(m.low, air[2], 0.6),
  };
  function blend(): Mood {
    return {
      tod: t,
      gloom,
      az,
      el,
      lamps: Math.max(lerp(a.lamps, b.lamps, f), g * 0.35),
      shade: mixRgb(shade, [G[0] * 0.8, G[1] * 0.83, G[2] * 0.9], g * 0.75),
      mid: mixRgb(mid, [G[0] * 0.98, G[1] * 0.99, G[2]], g * 0.7),
      light: mixRgb(light, [G[0] * 1.14, G[1] * 1.12, G[2] * 1.07], g * 0.75),
      top: mixRgb(mixRgb(a.top, b.top, f), [G[0] * 0.78, G[1] * 0.82, G[2] * 0.9], g * 0.85),
      low: mixRgb(mixRgb(a.low, b.low, f), [G[0] * 1.1, G[1] * 1.08, G[2] * 1.03], g * 0.85),
      sun: [Math.cos(el) * Math.sin(az), Math.cos(el) * Math.cos(az), Math.sin(el)],
    };
  }
}
