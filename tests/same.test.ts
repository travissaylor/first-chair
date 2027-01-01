import { describe, expect, it } from 'vitest';
import { Game } from '../src/sim/game.ts';
import { DO } from '../src/sim/day.ts';
import { read, write } from '../src/sim/save.ts';
import { finish, saved, started, state } from './help.ts';

const load = (name: string): Game => new Game(read(saved(name))!.save);
describe('the same game gives the same day', () => {
  it('twice from the same start', () => {
    const [a, b] = [load('mid'), load('mid')];
    a.openDay();
    b.openDay();
    finish(a);
    finish(b);
    expect(state(a)).toBe(state(b));
  });
  it('at any speed', () => {
    const out = [1, 2, 4, 26].map((n) => {
      const g = load('mid');
      g.openDay();
      finish(g, n);
      return state(g);
    });
    expect(new Set(out).size).toBe(1);
  });
  it('when the same people are helped at the same moments', () => {
    const play = (n: number) => {
      const g = load('early');
      g.openDay();
      const d = g.day!;
      while (!d.over) {
        for (let i = 0; i < n && !d.over; i++) {
          if (d.t % 60 === 0) {
            const k = d.sk.find((q) => q.st === DO.down);
            if (k) g.act('help', k.id);
          }
          d.step();
        }
      }
      g.closeDay();
      return state(g);
    };
    expect(play(1)).toBe(play(5));
  });
});

describe('leaving in the middle of a day', () => {
  for (const at of [40, 700, 1290])
    it(`carries on from step ${at} and ends the same`, () => {
      const a = load('mid');
      a.openDay();
      while (a.day!.t < at) {
        a.day!.step();
        if (a.day!.t % 200 === 0) {
          const k = a.day!.sk.find((q) => q.st === DO.queue);
          if (k) a.act('wave', k.id);
        }
      }
      const b = new Game(read(write(a))!.save);
      expect(b.day!.t).toBe(at);
      finish(a);
      finish(b);
      expect(state(b)).toBe(state(a));
    });
  it('works on the very first day', () => {
    const a = started();
    a.openDay();
    while (a.day!.t < 333) a.day!.step();
    const b = new Game(read(write(a))!.save);
    finish(a);
    finish(b);
    expect(state(b)).toBe(state(a));
  });
});
