import { describe, expect, it } from 'vitest';
import { Game } from '../src/sim/game.ts';
import { Player } from '../tools/bots/player.ts';

describe('the whole journey', () => {
  it('leads over the Summit to a second mountain and on', () => {
    const g = Game.fresh(2),
      p = new Player(g, 'expert', 2);
    while (g.save.days < 125) if (!p.play()) throw new Error('stuck');
    expect(g.save.hills[0].done).toContain('part5');
    expect(g.save.range.peaks.length).toBeGreaterThanOrEqual(1);
    expect(g.hill.s.peak).toBeGreaterThan(0);
    expect(Object.keys(g.save.feats).length).toBeGreaterThan(45);
    expect(p.marks.some((m) => m.text.startsWith('find'))).toBe(true);
    // The first mountain is still there, just as it was left.
    const runs = g.save.hills[0].runs.length;
    g.go(0);
    expect(g.hill.s.runs).toHaveLength(runs);
    expect(g.openDay()).toBe(true);
    while (!g.day!.over) g.day!.step();
    expect(g.closeDay().guests).toBeGreaterThan(50);
  });
});
