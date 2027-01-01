// Plays with a computer player and writes the saved game to a file: vite-node tools/bots/save.ts -- out.txt style seed days
import { writeFileSync } from 'node:fs';
import { Game } from '../../src/sim/game.ts';
import { write } from '../../src/sim/save.ts';
import { Player, type Style } from './player.ts';
const [out, who, seed, days] = process.argv.slice(2).filter((a) => a !== '--');
const g = Game.fresh(+seed),
  p = new Player(g, who as Style, +seed);
const want = +days;
while (g.save.days < want) p.play();
g.save.seen = { opened: 1, confirm: 1, tapday: 1 };
writeFileSync(out, write(g));
console.log(
  out,
  'day',
  g.save.days,
  'level',
  g.hill.s.level,
  'parts',
  g.hill.s.parts,
  'phase',
  g.save.phase,
  'cash',
  g.hill.s.cash,
);
