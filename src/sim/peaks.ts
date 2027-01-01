import type { Shape } from './terrain.ts';

/** The first mountain. Its shape is drawn by hand, so the early lessons fall in the right places. */
export const HOME: Shape = {
  seed: 4127,
  base: 250,
  parts: [
    { name: 'Nursery Slope', len: 390, slope: 0.21 },
    { name: 'Larch Wood', len: 420, slope: 0.33 },
    { name: 'The Shoulder', len: 420, slope: 0.4 },
    { name: 'Cold Bowl', len: 400, slope: 0.5 },
    { name: 'The Summit', len: 330, slope: 0.62 },
  ],
  gully: 1,
  rough: 1,
  peak: 0.72,
  lean: 0.16,
  treeline: 0.7,
  forest: 0.92,
  sun: 0,
  cliffs: [
    { x: 890, y: 960, w: 190, drop: 46, tilt: 0.12 },
    { x: 330, y: 1240, w: 170, drop: 52, tilt: -0.2 },
    { x: 800, y: 1610, w: 130, drop: 60, tilt: 0.25 },
    { x: 520, y: 1880, w: 120, drop: 54, tilt: -0.1 },
  ],
  bowls: [{ x: 640, y: 1500, r: 240, deep: 44 }],
  knolls: [{ x: 250, y: 860, r: 150, high: 26 }],
};
