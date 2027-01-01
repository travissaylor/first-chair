import { describe, expect, it } from 'vitest';
import { LIFTS } from '../src/sim/catalog.ts';
import { Game } from '../src/sim/game.ts';
import { wayDown } from '../src/sim/pathfind.ts';
import { levelOf } from '../src/sim/progress.ts';
import { finish, started } from './help.ts';

describe('building', () => {
  it('lets anybody afford the first run, however it is drawn', () => {
    for (const seed of [1, 2, 3]) {
      const g = Game.fresh(seed),
        q = g.hill.quoteRun(wayDown(g.hill, g.hill.s.lifts[0].b, 1.4)!, 2);
      expect(q.why).toBe('');
      expect(q.cost).toBeLessThanOrEqual(g.hill.s.cash);
    }
  });
  it('says the price and the difficulty before anything is spent', () => {
    const g = started(),
      cash = g.hill.s.cash,
      q = g.hill.quoteRun(wayDown(g.hill, g.hill.s.lifts[0].b, 1)!, 1);
    expect(q.cost).toBeGreaterThan(0);
    expect([0, 1, 2, 3]).toContain(q.label);
    expect(g.hill.s.cash).toBe(cash);
    expect(g.hill.s.runs).toHaveLength(1);
  });
  it('refuses a run that goes uphill, leaves the land, or ends nowhere, and charges nothing', () => {
    const g = started(),
      h = g.hill,
      [x, y] = h.s.lifts[0].b,
      cash = h.s.cash;
    const line = (pts: [number, number][]) => h.quoteRun(pts, 1);
    expect(
      line([
        [x, y],
        [x + 4, y - 60],
        [x + 8, y - 130],
        [x + 8, y - 180],
      ]).ok,
    ).toBe(false);
    expect(
      line([
        [x, y],
        [x - 90, y + 40],
        [x - 150, y + 90],
      ]).ok,
    ).toBe(false);
    expect(
      h.addRun(
        [
          [x, y],
          [x - 90, y + 40],
          [x - 150, y + 90],
        ],
        1,
      ),
    ).toBeNull();
    expect(h.s.cash).toBe(cash);
  });
  it('gives back the full price of a fresh mistake, and part of an old one', () => {
    const g = started(),
      h = g.hill;
    h.s.cash = 5000;
    const cash = h.s.cash,
      b = h.addBuild('cocoa', 420, h.t.len - 120)!;
    expect(b).toBeTruthy();
    expect(h.s.cash).toBeLessThan(cash);
    h.remove(b.id);
    expect(h.s.cash).toBe(cash);
    const c = h.addBuild('cocoa', 420, h.t.len - 120)!,
      after = h.s.cash;
    g.openDay();
    finish(g);
    const now = h.s.cash;
    h.remove(c.id);
    expect(h.s.cash - now).toBeGreaterThan(0);
    expect(h.s.cash - now).toBeLessThan(cash - after);
  });
  it('takes back anything done this evening, exactly', () => {
    const g = started(),
      before = JSON.stringify(g.hill.s),
      mark = g.mark();
    g.hill.s.cash += 0;
    g.hill.addRun(wayDown(g.hill, g.hill.s.lifts[0].b, 1.5)!, 0);
    g.hill.s.price = 3;
    g.restore(mark);
    expect(JSON.stringify(g.hill.s)).toBe(before);
  });
  it('trades a lift for a faster one on the same line', () => {
    const g = started(),
      h = g.hill,
      l = h.s.lifts[0];
    h.s.cash = 1e6;
    g.save.flags.known = 40;
    const to = g.swaps(l.id).find((x) => !x.why)!.kind;
    const a = l.a.slice();
    expect(g.swapLift(l.id, to)).toBeTruthy();
    const now = h.s.lifts.find((q) => q.a[0] === a[0] && q.a[1] === a[1])!;
    expect(now.kind).toBe(to);
    expect(LIFTS[now.kind].cost).toBeGreaterThan(0);
    // An old lift does not become new by being traded: taking it down still pays back only a part.
    now.born = -9;
    const other = g.swaps(now.id).find((x) => !x.why)!.kind;
    expect(g.swapLift(now.id, other)).toBeTruthy();
    expect(h.refund(now)).toBeLessThan(now.paid * 0.5);
  });
});

describe('a day', () => {
  it('will not open without a way down, and says so', () => {
    const g = Game.fresh(3);
    expect(g.openDay()).toBe(false);
    expect(g.ready()).toMatch(/run/i);
  });
  it('has somebody skiing within twelve seconds of play', () => {
    const g = started();
    g.openDay();
    let t = 0;
    while (!g.day!.sk.some((k) => k.st === 4) && t < 2000) {
      g.day!.step();
      t++;
    }
    expect(t / 20).toBeLessThan(12);
  });
  it('never leaves anybody stuck without money', () => {
    const g = started();
    for (let i = 0; i < 10; i++) {
      g.hill.s.cash = -500;
      g.openDay();
      finish(g);
      expect(g.hill.s.cash).toBeGreaterThan(0);
      if (g.hill.s.summer) g.startSeason();
      expect(g.ready()).toBe('');
    }
    expect(g.hill.s.debt).toBeGreaterThan(0);
    expect(g.hill.s.runs.length).toBe(1);
  });
  it('rings the summit bell once, and only on a hill that has earned it', () => {
    const rings = (known: number): number => {
      const g = started();
      g.save.flags.known = known;
      g.refresh();
      g.openDay();
      let n = 0;
      while (!g.day!.over) g.day!.step();
      for (const e of g.day!.log) if (e.id === 'bell') n++;
      return n;
    };
    expect(rings(levelOf('bell') - 1)).toBe(0);
    expect(rings(levelOf('bell'))).toBe(1);
  });
  it('sends everyone home in the end', () => {
    const g = started();
    g.openDay();
    const d = g.day!;
    while (!d.over) d.step();
    expect(d.sk.every((k) => k.st === 7 || k.st === 0)).toBe(true);
  });
  it('always keeps three goals in view', () => {
    const g = started();
    for (let i = 0; i < 6; i++) {
      expect(g.goals().map((x) => x.tier)).toEqual(['near', 'mid', 'dream']);
      g.openDay();
      finish(g);
    }
  });
  it('works a new theme at full strength and a repeated one at less', () => {
    const go = (past: string[]) => {
      const g = started(5);
      g.hill.s.weekPast = past;
      g.setWeek('family');
      let n = 0;
      for (let i = 0; i < 4; i++) {
        g.openDay();
        n += finish(g).mix[1];
      }
      return n;
    };
    expect(go(['local', 'learn'])).toBeGreaterThan(go(['family', 'family']));
  });
});
