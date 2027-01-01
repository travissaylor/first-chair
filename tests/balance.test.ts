import { describe, expect, it } from 'vitest';
import { Game } from '../src/sim/game.ts';
import { Player, type Style } from '../tools/bots/player.ts';

/** A small version of what tools/bots measures over whole games. Each game is played once and read many times. */
const SEEDS = [1, 2, 3, 4],
  DAYS = 44,
  played = new Map<string, Player>();
function play(style: Style, seed: number): Player {
  const key = `${style}${seed}`,
    before = played.get(key);
  if (before) return before;
  const g = Game.fresh(seed),
    p = new Player(g, style, seed);
  let stuck = 0;
  while (g.save.days < DAYS && stuck < 5) if (!p.play()) stuck++;
  expect(stuck, `${style} ${seed} got stuck`).toBeLessThan(5);
  played.set(key, p);
  return p;
}
const worth = (s: Style, day: number): number =>
  SEEDS.reduce((sum, q) => sum + play(s, q).rows[day - 1].worth, 0) / SEEDS.length;
/** The longest stretch, in minutes, without anything new before a given minute. */
const quiet = (p: Player, until: number): number => {
  let last = 0,
    gap = 0;
  for (const m of p.marks) {
    if (m.min > until) break;
    gap = Math.max(gap, m.min - last);
    last = m.min;
  }
  return gap;
};

describe('computer players', () => {
  it('who repeat one plan fall behind those who adapt, more so the longer they do it', () => {
    for (const [day, good, best] of [
      [18, 1.25, 1.35],
      [44, 1.35, 1.6],
    ]) {
      const same = worth('repeater', day);
      expect(worth('sensible', day), `sensible on day ${day}`).toBeGreaterThan(same * good);
      expect(worth('expert', day), `expert on day ${day}`).toBeGreaterThan(same * best);
    }
  });
  it('who take no care still get on, more slowly', () => {
    for (const q of SEEDS) {
      const s = play('careless', q).g.hill.s;
      expect(s.parts).toBeGreaterThanOrEqual(2);
      expect(s.debt).toBeLessThan(5000);
    }
  });
  it('meet something new at least every ten minutes of the first ninety', () => {
    for (const s of ['sensible', 'expert'] as Style[])
      for (const q of SEEDS) expect(quiet(play(s, q), 90), `${s} ${q}`).toBeLessThan(10);
  });
});
