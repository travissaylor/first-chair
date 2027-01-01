import { describe, expect, it } from 'vitest';
import { Game } from '../src/sim/game.ts';
import { Player, type Style } from '../tools/bots/player.ts';

/** A small version of what tools/bots measures over whole games. */
const play = (style: Style, seed: number, days: number): Player => { const g = Game.fresh(seed), p = new Player(g, style, seed); let stuck = 0; while (g.save.days < days && stuck < 5) if (!p.play()) stuck++; expect(stuck, `${style} ${seed} got stuck`).toBeLessThan(5); return p; };
const mean = (a: number[]): number => a.reduce((x, y) => x + y, 0) / a.length, SEEDS = [1, 2, 3, 4];
const quiet = (p: Player, until: number): number => { let last = 0, gap = 0; for (const m of p.marks) { if (m.min > until) break; gap = Math.max(gap, m.min - last); last = m.min; } return gap; };

describe('computer players', () => {
  const end = (s: Style, days: number) => mean(SEEDS.map((q) => play(s, q, days).worth()));
  it('who repeat one plan fall well behind those who adapt', () => { const same = end('repeater', 44), good = end('sensible', 44), best = end('expert', 44); expect(good).toBeGreaterThan(same * 1.25); expect(best).toBeGreaterThan(same * 1.45); });
  it('who take no care still get on, more slowly', () => { for (const q of SEEDS) { const p = play('careless', q, 44); expect(p.g.hill.s.parts).toBeGreaterThanOrEqual(2); expect(p.g.hill.s.debt).toBeLessThan(5000); } });
  it('meet something new at least every ten minutes of the first ninety', () => { for (const s of ['sensible', 'expert'] as Style[]) for (const q of SEEDS) expect(quiet(play(s, q, 44), 90), `${s} ${q}`).toBeLessThan(10); });
});
