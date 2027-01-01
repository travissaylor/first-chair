import { FEATS } from '../../src/sim/feats.ts';
import { Game } from '../../src/sim/game.ts';
import type { Report } from '../../src/sim/state.ts';
import { Player, type Style } from './player.ts';

/** Plays whole games and prints how they went. For example: npm run bots -- --days=100 --who=sensible --seeds=1,2 --why=3 */
const arg = (k: string, d: string): string => process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=')[1] ?? d;
const days = Number(arg('days', '48')),
  styles = arg('who', 'careless,sensible,expert,repeater').split(',') as Style[],
  seeds = arg('seeds', '1').split(',').map(Number);
const full = arg('log', '') !== '',
  every = Number(arg('every', '4')),
  why = Number(arg('why', '0'));

const explain = (g: Game, r: Report): string =>
  `  s${r.season}d${r.day} ${r.wx.sky} ${r.wx.temp} g${r.guests} (${r.mix.join(' ')}) turned ${r.turned} joy ${r.joy} h${r.hearts} $${r.price} tix ${r.tickets} food ${r.food} oth ${r.other} wage ${r.wages} pow ${r.power} snow ${r.snow} q${r.queue} falls ${r.falls} good ${r.good} bad ${r.bad} | ${g.hill.s.runs.map((x) => g.hill.cond(x).word[0]).join('')}`;

for (const style of styles)
  for (const seed of seeds) {
    const g = Game.fresh(seed),
      p = new Player(g, style, seed),
      t0 = performance.now();
    let fails = 0;
    while (g.save.days < days && fails < 5) {
      const r = p.play();
      if (!r) fails++;
      else if (why && g.save.days % why === 0) console.log(explain(g, r));
    }
    const s = g.hill.s;
    console.log(
      `\n== ${style} seed ${seed}: ${g.save.days} days, ${(p.secs / 3600).toFixed(1)} h, renown ${s.level} (${s.hearts}), parts ${s.parts}, runs ${s.runs.length} lifts ${s.lifts.map((l) => l.kind).join(' ')} builds ${s.builds.length}, cash ${s.cash | 0} debt ${s.debt | 0}, feats ${Object.keys(g.save.feats).length}/${FEATS.length}, beats ${g.save.flags.beats ?? 0}, tasks ${g.save.tasksDone}, peaks ${g.save.range.peaks.length} ${((performance.now() - t0) / 1000).toFixed(1)} s`,
    );
    if (fails) console.log('STUCK', g.ready());
    for (const [i, r] of p.rows.entries())
      if (i % every === 0 || i === p.rows.length - 1)
        console.log(
          `d${String(r.day).padStart(3)} ${r.min.toFixed(0).padStart(4)}m  R${String(r.level).padStart(2)} p${r.parts} guests ${String(r.guests).padStart(3)} joy ${r.joy} net ${String(r.net | 0).padStart(6)} cash ${String(r.cash | 0).padStart(7)} worth ${r.worth | 0}`,
        );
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
    console.log(`longest gap without news in 5 h: ${gap.toFixed(1)} min, from minute ${where.toFixed(0)}`);
    if (full) for (const m of p.marks) console.log(`  ${m.min.toFixed(0)}m d${m.day} ${m.text}`);
  }
