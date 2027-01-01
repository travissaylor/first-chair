import { BUILDS, EVENTS, SEASON, eventOn } from './catalog.ts';
import type { Day, Why } from './day.ts';
import type { Game } from './game.ts';
import type { Report } from './state.ts';

export interface Tip {
  id: string;
  text: string;
  go: string;
}
/** One useful thing learned from the day, chosen by what cost the most joy and what can be done about it now. */
export function tipFor(g: Game, r: Report, d: Day): Tip {
  const h = g.hill,
    s = h.s,
    out: (Tip & { w: number })[] = [],
    bad = (w: Why): number => -(d.whys[w]?.v ?? 0) / Math.max(1, r.guests),
    add = (w: number, id: string, text: string, go = ''): void => {
      if (w > 0) out.push({ id, text, go, w: w * (g.save.tips.includes(id) ? 0.35 : 1) });
    };
  const worst = [...d.lifts.values()].sort((a, b) => b.rides - a.rides)[0],
    fair = Math.round(h.fairAll(r.day, r.wx)),
    have = (k: Parameters<typeof h.has>[0]) => !!h.has(k),
    can = (k: string) => g.has(k);
  if (bad('queue') > 0.25 || r.queue > 9)
    add(
      bad('queue') * 2 + r.queue * 0.12,
      'queue',
      worst
        ? `People waited ${Math.round(r.queue)} seconds on average. Another lift beside the busy one would share the load, and so would a run that starts somewhere else.`
        : '',
      'lift',
    );
  if (r.turned > 4)
    add(
      1 + r.turned * 0.05,
      'turned',
      `${r.turned} people saw the queue from the road and went home. The lifts are full, so more lift seats now mean more guests.`,
      'lift',
    );
  add(
    bad('cold') * 2.4,
    'cold',
    have('fire')
      ? 'Cold hands today. A warm place halfway up would keep people out longer.'
      : 'Cold hands today. Cocoa or a fire pit where people pass by would keep them out longer.',
    'build',
  );
  add(
    bad('hungry') * 2.4,
    'hungry',
    can('waffle')
      ? 'People went hungry. Put food where they already are: up on the hill, beside a lift.'
      : 'People went hungry. A second cocoa shack would help until you can sell waffles.',
    'build',
  );
  add(
    bad('hard') * 2.2,
    'hard',
    'Some were in over their heads. A longer, gentler way round the steep part would suit them.',
    'run',
  );
  add(
    bad('dull') * 2.4,
    'dull',
    'Your better skiers were bored. Draw something steeper: straight down is steeper than across.',
    'run',
  );
  add(
    bad('ice') * 2.6,
    'ice',
    have('garage')
      ? 'Ice again. Smoothing breaks it up overnight, so pick the icy runs tonight.'
      : 'The snow froze to ice. A groomer shed breaks it up overnight.',
    have('garage') ? 'tonight' : 'build',
  );
  add(
    bad('thin') * 2.6,
    'thin',
    have('pump')
      ? 'Rocks are showing. Make snow on the thin runs the next cold night.'
      : 'Rocks are showing. Wide runs wear more slowly, and a pump house can make snow.',
    have('pump') ? 'tonight' : 'build',
  );
  add(
    bad('rough') * 2,
    'rough',
    'Bumps shook people about. Smooth the busiest run overnight, and leave one bumpy for those who like it.',
    'tonight',
  );
  add(
    bad('slush') * 2,
    'slush',
    'Slush by the afternoon. Shady runs hold up better, and slush smoothed tonight will not freeze into ruts.',
    'tonight',
  );
  add(
    bad('dear') * 2.6,
    'dear',
    `Many thought $${r.price} was too much. About $${fair} would have felt fair on a day like this.`,
    'tonight',
  );
  if (r.price < fair * 0.8 && r.guests > 12)
    add(
      0.9 + (fair / Math.max(1, r.price) - 1.2) * 0.8,
      'cheap',
      `You could have asked more. About $${fair} would have felt fair on a day like this.`,
      'tonight',
    );
  add(
    bad('crowd') * 2.2,
    'crowd',
    'The runs were crowded. A second way down from the same lift spreads people out.',
    'run',
  );
  add(
    bad('kit') * 2.6,
    'kit',
    have('rental')
      ? 'The boot room ran out of time for everyone. A second one, or a bigger one, would pay.'
      : can('rental')
        ? 'Some came without skis and went home. A boot room would lend them a pair.'
        : 'Some came without skis. A boot room will be yours soon.',
    can('rental') ? 'build' : '',
  );
  add(
    bad('full') * 2.4,
    'full',
    'The kitchens were full. A second hatch, or a second place, would earn well.',
    'build',
  );
  add(
    bad('same') * 2.4,
    'same',
    'People skied the same run again and again. Even a short new branch gives them something else to try.',
    'run',
  );
  add(bad('shut') * 2.4, 'shut', 'Wind stopped a lift. Rope tows and T-bars keep going when chairs cannot.', 'lift');
  add(
    bad('stuck') * 2,
    'stuck',
    'Some found nothing they could ski. Check that every lift top has a way down that is easy enough.',
    'run',
  );
  add(bad('tow') * 1.4, 'tow', 'Arms are tired. A chair costs more, and people ski longer for it.', 'lift');
  add(bad('wrongwax') * 2, 'wax', 'Slow skis. Match the wax to tomorrow’s temperature.', 'build');
  // Looking ahead matters as much as looking back.
  const next = EVENTS.find((e) => e.from > r.day && e.from <= r.day + 2);
  if (next && r.day < SEASON) {
    const T: Record<string, [string, string]> = {
      crush: [
        'The holiday crush is about to start. Families will fill every lift, so get snow down and add seats.',
        'lift',
      ],
      deep: ['Midwinter is near. Storms will load the steep runs, and powder hounds will come for them.', 'tonight'],
      race: [
        have('race') || s.runs.length
          ? 'Race day is close. Pick a course on a hard run, and smooth it the night before.'
          : '',
        'tonight',
      ],
      night: [can('lamps') ? 'Lamplight week is coming. Lit runs draw a crowd.' : '', 'build'],
      parade: ['The torchlight parade is close. Choose a long, smooth run for it.', 'tonight'],
      slush: ['Spring is close. Build up snow on the sunny runs while the nights are still cold.', 'tonight'],
      party: ['The closing party is close. Everyone comes, so keep something white to ski on.', 'tonight'],
    };
    const t = T[next.id];
    if (t?.[0]) add(1.5, `next-${next.id}`, t[0], t[1]);
  }
  const guess = h.wx[Math.min(SEASON - 1, r.day)];
  if (guess && have('pump') && s.runs.some((x) => x.guns && h.cond(x).depth < 16))
    add(1.1, 'base', 'Some runs are nearly bare. A cold night is worth paying for.', 'tonight');
  if (s.runs.length && !s.groom.length && r.day > 2 && !g.hasCrew('groom') && !(s.flags.toldgroom ?? 0)) {
    add(1.4, 'groom', 'Pick a run to smooth tonight. Families notice in the morning.', 'tonight');
    s.flags.toldgroom = 1;
  }
  const idle = s.builds.filter((b) => b.level < 2).length;
  if (g.has('up2') && idle > 4 && s.cash > 1500)
    add(
      0.7,
      'up',
      `${BUILDS[s.builds.filter((b) => b.level < 2)[0].kind].name}: a better one is cheaper than a second one.`,
      'build',
    );
  if (s.cash > 900 + s.level * 260 && s.level > 4)
    add(0.8, 'spend', 'Money in the drawer keeps nobody warm. Put some of it back into the hill.', 'build');
  const same = g.save.tips.length;
  add(
    0.3 + same * 0,
    'good',
    eventOn(r.day).id === 'crush'
      ? 'A busy day, and it held together. The people who left happy will be back.'
      : r.joy > 62
        ? 'People left happy. Happy people come back and bring a friend.'
        : 'Every new run gives people a reason to stay another hour.',
    'run',
  );
  out.sort((a, b) => b.w - a.w || (a.id < b.id ? -1 : 1));
  return out[0];
}
