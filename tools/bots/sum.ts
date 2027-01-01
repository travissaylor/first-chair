import { FEATS } from '../../src/sim/feats.ts';
import { Game } from '../../src/sim/game.ts';
import { Player, type Style } from './player.ts';

/** One line per game: when each part and level came, and what the game was worth at three points. Prints JSON so runs can be split over several processes. */
const [who, seed, days] = process.argv.slice(-1)[0].split(':'),
  g = Game.fresh(Number(seed)),
  p = new Player(g, who as Style, Number(seed)),
  at: Record<string, number> = {},
  lv: Record<string, number> = {};
let fails = 0;
while (g.save.days < Number(days) && fails < 5) {
  if (!p.play()) fails++;
  const s = g.save.hills[0],
    m = Math.round(p.secs / 60);
  at[`P${s.parts}`] ??= m;
  if (s.done.includes('part5')) at.done ??= m;
  if (process.env.PEAKS && g.hill.s.peak && g.save.days % 12 === 0) {
    const h = g.hill.s;
    console.log(
      `  ${h.name} ${g.peak!.twists} d${h.days} R${h.level} p${h.parts} cash ${h.cash} runs ${h.runs.length} lifts ${h.lifts.length} best ${h.totals.best} stars ${g
        .stars()
        .map((x) => `${x.have}/${x.want}`)
        .join(' ')}`,
    );
  }
  for (const l of [6, 13, 20, 29, 37, 40]) if (s.level >= l) lv[`L${l}`] ??= m;
  if (g.save.range.peaks.length) at[`peak${g.save.range.peaks.length}`] ??= m;
  if (g.save.flags.peaks) at[`star${g.save.flags.peaks}`] ??= m;
}
const row = (d: number) => {
  const r = p.rows[Math.min(p.rows.length, d) - 1],
    a = p.rows.slice(Math.max(0, d - 6), d);
  return `${d}: R${r.level} w${(r.worth / 1000).toFixed(1)}k n${Math.round(a.reduce((x, y) => x + y.net, 0) / a.length)} j${Math.round(a.reduce((x, y) => x + y.joy, 0) / a.length)} g${Math.round(a.reduce((x, y) => x + y.guests, 0) / a.length)}`;
};
let last = 0,
  gap = 0,
  where = 0;
for (const m of p.marks) {
  if (m.min > 300) break;
  if (m.min - last > gap) {
    gap = m.min - last;
    where = last;
  }
  last = m.min;
}
const early = Object.values(g.save.feats).filter((d) => (p.rows[d - 2]?.min ?? 0) < 120).length;
console.log(
  `${who.padEnd(9)}${seed} ${JSON.stringify(at)} ${JSON.stringify(lv)}\n   ${[8, 12, 18, 24, 36, 72, 108, Number(days)]
    .filter((d) => d <= p.rows.length)
    .map(row)
    .join(
      ' | ',
    )}\n   ${Math.round(p.secs / 60)} min, runs ${g.hill.s.runs.length} lifts ${g.hill.s.lifts.length} builds ${g.hill.s.builds.length} feats ${Object.keys(g.save.feats).length}/${FEATS.length} (${early} in 2 h) beats ${g.save.flags.beats ?? 0} stories ${g.save.flags.stories ?? 0} tasks ${g.save.tasksDone} joybest ${g.save.flags.joybest} gap ${gap.toFixed(1)}@${where.toFixed(0)} debt ${g.hill.s.debt} fails ${fails}`,
);
