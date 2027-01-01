import type { Face } from '../sim/people.ts';
import { Rng } from '../sim/rng.ts';

const SKIN = ['#fbe3cf', '#f6cfae', '#e3ab7f', '#bd7f55', '#8a5638', '#dfe6ee'],
  hex = (n: number): string => `#${n.toString(16).padStart(6, '0')}`;
const mixc = (a: string, b: string, t: number): string => {
  const p = (s: string) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16)),
    x = p(a),
    y = p(b);
  return `#${x
    .map((v, i) =>
      Math.round(v + (y[i] - v) * t)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
};
let uid = 0;
/** A small portrait, built from the same few facts that dress the skier on the hill. */
export function face(f: Face, size = 64, mood = 0.6, bg = '#bcd8ec'): string {
  const id = `f${uid++}`,
    skin = SKIN[f.skin] ?? SKIN[1],
    shade = mixc(skin, '#8a3d3a', 0.2),
    hair = hex(f.hair),
    hairD = mixc(hair, '#1c2340', 0.28),
    hairL = mixc(hair, '#ffffff', 0.2),
    coat = hex(f.coat),
    coatD = mixc(coat, '#1c2340', 0.26),
    coatL = mixc(coat, '#ffffff', 0.25),
    hat = hex(f.color),
    hatD = mixc(hat, '#1c2340', 0.24),
    hatL = mixc(hat, '#ffffff', 0.32),
    ink = '#2b2d4a',
    old = (f.age ?? 1) >= 3,
    kid = (f.age ?? 1) === 0,
    yeti = f.extra === 'yeti',
    e = f.extra;
  const y0 = kid ? 3 : 0,
    hw = kid ? 18.5 : 17.5,
    o: string[] = [],
    P = (d: string, fill: string, more = '') => o.push(`<path d="${d}" fill="${fill}" ${more}/>`),
    C = (x: number, y: number, r: number, fill: string, more = '') =>
      o.push(`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${more}/>`),
    L = (d: string, w = 1.8, c = ink) =>
      o.push(
        `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`,
      );
  // Behind the head: far hills, then long hair.
  P('M0 58c12-10 20-12 30-6 12-14 26-16 50-2v34H0z', mixc(bg, '#ffffff', 0.45));
  if (f.cut === 2 || f.cut === 4)
    P(f.cut === 4 ? 'M21 34c-3 14-3 26 1 32h36c4-6 4-18 1-32z' : 'M21 32c-2 9-2 17 1 21h36c3-4 3-12 1-21z', hairD);
  // Shoulders and coat.
  P('M8 84c0-15 10-21 20-22.500h24C62 63 72 69 72 84z', coat);
  P('M8 84c0-15 10-21 20-22.500l3 .5c-7 4-10 12-10 22z', coatL, 'opacity=".55"');
  P('M56 62c10 2 16 8 16 22H60c1-9 0-16-4-22z', coatD, 'opacity=".55"');
  L('M40 68v15', 1.8, coatD);
  P('M27 63c3 7 23 7 26 0l-2-5H29z', coatD);
  P(`M33 50h14v11c-3 4-11 4-14 0z`, shade);
  // Ears, head, cheeks.
  if (!yeti) {
    C(40 - hw, 40 + y0, 3.6, skin);
    C(40 + hw, 40 + y0, 3.6, skin);
    C(40 + hw, 40 + y0, 2, shade, 'opacity=".5"');
  }
  const chin = kid ? 58 : 60;
  P(
    `M${40 - hw} ${35 + y0}c0-15 ${hw * 2}-15 ${hw * 2} 0c0 11-2 ${chin - 36}-${hw} ${chin - 35 - y0}c-${hw - 2}-1-${hw}-14-${hw}-${chin - 35 - y0}z`,
    skin,
  );
  P(`M${40 + hw} ${35 + y0}c0 11-2 ${chin - 36}-${hw} ${chin - 35 - y0}c9-3 12-14 11-28z`, shade, 'opacity=".32"');
  if (yeti)
    P(
      'M18 44c-4-30 48-30 44 0c4 20-6 28-22 28S14 64 18 44zM28 40c0-8 24-8 24 0c0 12-4 18-12 18S28 52 28 40z',
      '#eef3f8',
      'fill-rule="evenodd"',
    );
  C(40 - hw * 0.62, 46.5 + y0, 3.7, '#ec6a5e', 'opacity=".42"');
  C(40 + hw * 0.62, 46.5 + y0, 3.7, '#ec6a5e', 'opacity=".42"');
  // Eyes and brows.
  const ey = 40 + y0,
    dx = 7.2;
  if (mood > 0.82) {
    L(`M${40 - dx - 2.6} ${ey + 0.5}q2.600-3.400 5.200 0M${40 + dx - 2.6} ${ey + 0.5}q2.600-3.400 5.200 0`, 1.9);
  } else {
    C(40 - dx, ey, kid ? 2.3 : 2, ink);
    C(40 + dx, ey, kid ? 2.3 : 2, ink);
    C(40 - dx + 0.7, ey - 0.8, 0.7, '#fff');
    C(40 + dx + 0.7, ey - 0.8, 0.7, '#fff');
  }
  const b = f.brow ?? 0,
    by = ey - 5.6;
  L(
    `M${40 - dx - 3} ${by - b * 1.2}l6 ${b * 2}M${40 + dx + 3} ${by - b * 1.2}l-6 ${b * 2}`,
    old ? 2.4 : 1.9,
    yeti ? '#aebccb' : hairD,
  );
  if (old) L(`M${40 - dx - 5} ${ey + 3.5}l-2.200 1.400M${40 + dx + 5} ${ey + 3.5}l2.200 1.400`, 1, shade);
  L(`M40 ${ey + 2}q2.400 4.200-.6 4.800`, 1.7, mixc(shade, '#7a2f2f', 0.25));
  // Mouth, then whatever grows around it.
  const my = 52 + y0 * 0.7,
    up = (mood - 0.4) * 7,
    beard = f.beard ?? 0;
  if (beard === 2 || beard === 1)
    P(
      beard === 2
        ? `M${40 - hw} ${43 + y0}c1 16 6 26 ${hw} 26s${hw - 1}-10 ${hw}-26c-3 5-6 6-9 5q-${hw - 9.5}-3-${hw * 2 - 18} 0c-3 1-6 0-9-5z`
        : `M${40 - hw + 1} ${45 + y0}c1 10 7 17 ${hw - 1} 17s${hw - 2}-7 ${hw - 1}-17c-3 4-5 5-8 4q-${hw - 9}-2.500-${hw * 2 - 18} 0c-3 1-5 0-8-4z`,
      hair,
    );
  if (beard === 3) P(`M40 ${my - 3}c3-3 8-2 10 2-3 2-7 1-10-.5-3 1.500-7 2.500-10 .5 2-4 7-5 10-2z`, hair);
  if (mood > 0.72)
    P(
      `M34.500 ${my}q5.500 ${2 + up * 2.2} 11 0z`,
      '#9c3140',
      `stroke="${ink}" stroke-width="1.200" stroke-linejoin="round"`,
    );
  else L(`M35 ${my}q5 ${up} 10 0`, 1.9, beard === 2 ? '#7a2f2f' : ink);
  if (f.specs) {
    o.push(
      `<g fill="rgba(255,255,255,.35)" stroke="${ink}" stroke-width="1.500"><circle cx="${40 - dx}" cy="${ey}" r="5"/><circle cx="${40 + dx}" cy="${ey}" r="5"/></g>`,
    );
    L(`M${40 - 2.2} ${ey - 0.6}q2.200-1.400 4.400 0M${40 - hw} ${ey - 1}h5.300M${40 + hw} ${ey - 1}h-5.300`, 1.4);
  }
  // Hair on top, then the hat.
  const hatOn = f.hat > 0 || yeti;
  if (!hatOn || f.cut === 3 || f.cut === 4) {
    if (f.cut === 1)
      P(
        `M${40 - hw - 0.5} ${36 + y0}c-1-18 ${hw * 2 + 1}-19 ${hw * 2 + 1} 0c-2-6-5-8-9-8.500-8 2-15 1-19-.5-3 1-6 4-7 9z`,
        hair,
      );
    else if (f.cut === 2) {
      P(`M${40 - hw - 1.5} ${41 + y0}c-3-24 ${hw * 2 + 3}-25 ${hw * 2 + 3} 0c-1-7-5-12-11-13-8 5-18 4-25 13z`, hair);
      C(40, 14 + y0, 6, hair);
    } else if (f.cut === 3) {
      for (let i = 0; i < 7; i++) C(24 + i * 5.3, 24 + y0 - Math.sin((i / 6) * Math.PI) * 7, 5.2, i % 2 ? hair : hairL);
      C(22.5, 32 + y0, 4, hair);
      C(57.5, 32 + y0, 4, hair);
    } else if (f.cut === 4)
      P(
        `M${40 - hw - 1.5} ${44 + y0}c-3-28 ${hw * 2 + 3}-28 ${hw * 2 + 3} 0c-2-8-3-14-8-16-9 1-19 0-24 5-2 3-3 6-3 11z`,
        hair,
      );
    if (f.cut !== 3) P('M30 22c4-3 9-4 14-3-5 1-9 3-12 6z', hairL, 'opacity=".5"');
  }
  if (f.hat === 1) {
    P(`M${40 - hw - 2.5} ${32 + y0}c0-22 ${hw * 2 + 5}-22 ${hw * 2 + 5} 0z`, hat);
    P(`M27 ${28 + y0}c2-8 6-11 11-12-4 4-6 8-6 12z`, hatL, 'opacity=".6"');
    o.push(`<rect x="${40 - hw - 4}" y="${28.5 + y0}" width="${hw * 2 + 8}" height="6.500" rx="3" fill="${hatD}"/>`);
    o.push(
      `<rect x="24" y="${22 + y0}" width="32" height="9.500" rx="4.700" fill="#2b3150" stroke="${hatL}" stroke-width="1.600"/><path d="M29 ${29 + y0}l5-5h6l-5 5z" fill="#fff" opacity=".35"/>`,
    );
  }
  if (f.hat === 2) {
    P(`M${40 - hw - 2} ${33 + y0}c0-24 ${hw * 2 + 4}-24 ${hw * 2 + 4} 0z`, hat);
    for (const x of [28, 36, 44, 52]) L(`M${x} ${30 + y0}q${(x - 40) * -0.2}-9 ${(40 - x) * 0.5}-14`, 1.3, hatD);
    o.push(
      `<rect x="${40 - hw - 3.5}" y="${28.5 + y0}" width="${hw * 2 + 7}" height="7.500" rx="3.700" fill="${hatL}"/>`,
    );
    C(40, 13.5 + y0, 5.4, '#fff8e6');
    C(38.5, 12 + y0, 2, '#fff');
  }
  if (f.hat === 3) {
    P(`M${40 - hw - 2} ${31 + y0}c0-19 ${hw * 2 + 4}-19 ${hw * 2 + 4} 0z`, hat);
    P(`M${40 - hw - 6} ${32 + y0}c9-5 ${hw * 2 + 1}-5 ${hw * 2 + 10} 1-10 2-${hw * 2}-1-${hw * 2 + 10}-1z`, hatD);
    P(`M28 ${25 + y0}c3-5 7-7 12-7-4 3-6 5-7 8z`, hatL, 'opacity=".5"');
  }
  if (f.hat === 4) {
    P(`M${40 - hw - 1} ${29 + y0}c0-8 3-16 9-16 4 0 5 2 9.500 2s5.500-2 9.500-2c6 0 9 8 9 16z`, hat);
    P(`M${40 - hw - 9} ${31 + y0}c6-4 ${hw * 2 + 12}-4 ${hw * 2 + 18} 0-7 5-${hw * 2 + 11} 5-${hw * 2 + 18} 0z`, hatD);
    o.push(
      `<rect x="${40 - hw - 0.5}" y="${24 + y0}" width="${hw * 2 + 1}" height="4.600" fill="${hatL}" opacity=".8"/>`,
    );
  }
  if (f.hat === 5) {
    P(`M${40 - hw} ${30 + y0}l-1-9c-6-2-4-12 4-11 3-7 13-7 16-1 9-3 13 8 5 12l-1 9z`, '#fff8ea');
    L(`M${40 - hw} ${26 + y0}h${hw * 2 - 1}`, 1.3, '#d9cbb0');
  }
  if (yeti) L('M34 24q6 3 12 0M30 62q4 4 8 2M46 65q4 0 6-3', 1.6, '#c5d2df');
  if (e === 'dog') {
    P('M52 84c-1-14 4-20 11-20s13 6 12 20z', '#c98f56');
    P('M52.500 64c-4 1-5 8-2 13 3-1 5-5 5-10zM74 64c4 1 5 8 2 13-3-1-5-5-5-10z', '#8a5a3a');
    C(59, 71, 1.5, ink);
    C(67.5, 71, 1.5, ink);
    P('M58 76c0-4 10.500-4 10.500 0 0 5-10.500 5-10.500 0z', '#fff3dc');
    C(63.2, 74.5, 1.9, ink);
    L('M63.200 76.500v2', 1.2);
  }
  return `<svg class="face" viewBox="0 0 80 80" width="${size}" height="${size}" aria-hidden="true"><defs><clipPath id="${id}"><rect width="80" height="80" rx="20"/></clipPath></defs><g clip-path="url(#${id})"><rect width="80" height="80" fill="${bg}"/>${o
    .join('')
    .replace(/(\.\d*?[1-9])0+(?=\D)/g, '$1')
    .replace(/\.0+(?=\D)/g, '')}</g></svg>`;
}
/** A face for a passer-by, from their seed and what they wear. */
export function anyone(seed: number, coat: number, hat: number, kind: string, sk: number): Face {
  const r = new Rng(seed ^ 0x3c5a),
    old = kind === 'veteran',
    young = kind === 'park' || kind === 'learner' ? r.chance(0.35) : r.chance(0.06),
    age = old ? 3 : young ? 0 : r.int(2) + 1,
    bare = kind === 'sightseer';
  void sk;
  return {
    skin: r.int(5),
    hair: old
      ? r.pick([0xe9e4da, 0xb8b0a4, 0xcfc6ba])
      : r.pick([0x2c2430, 0x5a3a2a, 0x8a4b2a, 0xd9a441, 0x4a3a3a, 0xb5432e, 0x2a2430]),
    cut: 1 + r.int(4),
    hat: bare ? r.pick([0, 4, 4, 3]) : r.pick([1, 2, 2, 1, 3]),
    color: hat,
    coat,
    beard: age > 1 && r.chance(0.28) ? r.pick([1, 1, 2, 3]) : 0,
    age,
    specs: r.chance(0.14),
    brow: r.chance(0.2) ? -1 : 0,
  };
}
