import { expect, it } from 'vitest';
import { Game } from '../src/sim/game.ts';
import { Player } from '../tools/bots/player.ts';

it('the first mountain lasts a sensible player close to five hours, with something new all the way', () => {
  // This seed is the quickest of the six that were measured. The middle one takes nearly six hours.
  const g = Game.fresh(2),
    p = new Player(g, 'sensible', 2);
  while (!g.save.hills[0].done.includes('part5') && g.save.days < 180) if (!p.play()) throw new Error('stuck');
  const minutes = p.secs / 60;
  expect(g.save.hills[0].done).toContain('part5');
  expect(minutes).toBeGreaterThan(270);
  let last = 0,
    quiet = 0;
  for (const m of p.marks) {
    quiet = Math.max(quiet, m.min - last);
    last = m.min;
  }
  expect(quiet).toBeLessThan(10);
});
