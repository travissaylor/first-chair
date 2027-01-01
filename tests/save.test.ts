import { describe, expect, it } from 'vitest';
import { Game } from '../src/sim/game.ts';
import { Keeper, read, write, type Shelf } from '../src/sim/save.ts';
import { finish, saved, started, state } from './help.ts';

const shelf = (full = false): Shelf & { m: Map<string, string> } => {
  const m = new Map<string, string>();
  return {
    m,
    get: (k) => m.get(k) ?? null,
    set: (k, v) => {
      if (full) return false;
      m.set(k, v);
      return true;
    },
  };
};
describe('saved games', () => {
  it('come back exactly as they were', () => {
    const g = started();
    g.openDay();
    finish(g);
    const b = new Game(read(write(g))!.save);
    expect(state(b)).toBe(state(g));
    // Closing the game before the evening's news has been read must not lose it.
    expect(g.news.length).toBeGreaterThan(0);
    expect(b.news).toEqual(g.news);
  });
  for (const name of ['early', 'mid', 'late'])
    it(`from the first version still open and play on (${name})`, () => {
      const r = read(saved(name))!;
      expect(r).toBeTruthy();
      const g = new Game(r.save),
        day = g.save.days;
      for (let i = 0; i < 2; i++) {
        if (g.hill.s.summer) g.startSeason();
        expect(g.openDay()).toBe(true);
        finish(g);
      }
      expect(g.save.days).toBe(day + 2);
      expect(g.goals()).toHaveLength(3);
      expect(read(write(g))).toBeTruthy();
    });
  it('are refused when damaged, cut short, or from the future', () => {
    const t = write(started());
    expect(read(t.slice(0, -40))).toBeNull();
    expect(read(t.replace('"cash":', '"cash":9'))).toBeNull();
    expect(read(t.replace('FC1.', 'FC9.'))).toBeNull();
    expect(read('')).toBeNull();
    expect(read('{}')).toBeNull();
    expect(read(null)).toBeNull();
  });
  it('fall back to the last good copy when the newest is damaged', () => {
    const s = shelf(),
      k = new Keeper(s),
      g = started();
    k.keep(write(g, 1000));
    g.openDay();
    finish(g);
    k.keep(write(g, 2000));
    expect(s.m.size).toBe(2);
    const newest = [...s.m].find(([, v]) => v.includes('.2000.'))![0];
    s.m.set(newest, s.m.get(newest)!.slice(0, 500));
    const r = new Keeper(s).load()!;
    expect(r.hurt).toBe(true);
    expect(r.at).toBe(1000);
    expect(new Game(r.save).save.days).toBe(0);
    // The next save goes over the damaged copy, never over the good one.
    const again = new Keeper(s);
    again.keep(write(g, 3000));
    expect(read(s.m.get(newest))!.at).toBe(3000);
  });
  it('say so when there is no room', () => {
    const k = new Keeper(shelf(true));
    expect(k.keep(write(started()))).toBe(false);
    expect(k.failed).toBe(true);
  });
  it('stay small enough for a phone, even late', () => {
    expect(saved('late').length).toBeLessThan(400_000);
  });
});
