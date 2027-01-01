import { readFileSync } from 'node:fs';
import { Game } from '../src/sim/game.ts';
import { wayDown } from '../src/sim/pathfind.ts';
import type { Report } from '../src/sim/state.ts';

/** A new game with its first run drawn. */
export function started(seed = 7): Game {
  const g = Game.fresh(seed),
    way = wayDown(g.hill, g.hill.s.lifts[0].b, 0.7);
  if (!way || !g.hill.addRun(way, 1)) throw new Error('no way down');
  return g;
}
/** Plays the open day to its end, `n` steps at a time. */
export function finish(g: Game, n = 1): Report {
  while (!g.day!.over) for (let i = 0; i < n && !g.day!.over; i++) g.day!.step();
  return g.closeDay();
}
export const saved = (name: string): string => readFileSync(`tests/saves/${name}.txt`, 'utf8');
/** Everything about a game except when it was written down. */
export const state = (g: Game): string => JSON.stringify(g.pack());
