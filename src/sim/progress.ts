import { BUILDS, LIFTS, type BuildKind, type LiftKind } from './catalog.ts';
import type { Game } from './game.ts';
import type { Report } from './state.ts';
import { num } from './words.ts';

/** What the hill's good name brings. Every level opens something to buy, use or meet. */
export type Gift = { id: string; icon: string; name: string; line: string };
const L = (k: LiftKind): Gift => ({ id: k, icon: 'lift', name: LIFTS[k].name, line: LIFTS[k].line }),
  B = (k: BuildKind): Gift => ({ id: k, icon: 'house', name: BUILDS[k].name, line: BUILDS[k].line }),
  T = (id: string, icon: string, name: string, line: string): Gift => ({ id, icon, name, line });
export const LEVELS: Gift[][] = [
  [],
  [L('rope'), B('cocoa')],
  [B('rental')],
  [B('fire')],
  [T('wide', 'width', 'Wide runs', 'More room for everyone. Families love them, and the snow lasts longer.')],
  [B('garage')],
  [L('carpet')],
  [B('pump'), T('guns', 'gun', 'Snow guns', 'Fit them along a run. They need a cold night.')],
  [B('school')],
  [L('tbar')],
  [B('patrol')],
  [B('waffle')],
  [T('week', 'flag', 'Weekly plans', 'Every week, choose what the hill is about.')],
  [T('up2', 'up', 'Better buildings', 'Any building can grow a level.')],
  [L('double')],
  [B('garden')],
  [B('mast')],
  [B('view')],
  [B('wax')],
  [T('narrow', 'width', 'Tree runs', 'Narrow lines between the trunks. Fresh snow lasts longer in there.')],
  [B('race')],
  [B('bus')],
  [B('lodge')],
  [T('paint', 'spark', 'Lift paint', 'Your lifts, your colour.')],
  [L('quad')],
  [B('band')],
  [T('up3', 'up', 'Grand buildings', 'Buildings can grow to their third and last level.')],
  [B('park')],
  [B('lamps'), T('lights', 'lamp', 'Lit runs', 'Put lamps along a run and ski after dark.')],
  [T('posters', 'letter', 'Posters', 'Strangers hear about you from two valleys further away.')],
  [L('six')],
  [B('inn')],
  [T('pass', 'tag', 'Season passes', 'Every regular pays a little on the first day of the season.')],
  [B('sauna')],
  [L('gondola')],
  [T('crew3', 'hat', 'Old crew', 'People who have worked here three seasons know things nobody taught them.')],
  [T('film', 'eye', 'A film about you', 'Everyone wants to see the place for themselves.')],
  [L('tram')],
  [
    T(
      'bell',
      'bell',
      'The summit bell',
      'It rings when the first chair of the day reaches the top, and everyone on the hill smiles.',
    ),
  ],
  [T('book', 'book', 'A guidebook', 'You are in it. Page one. Strangers arrive with the corner folded down.')],
  [
    T(
      'star40',
      'star',
      'A star on the map',
      'Every good day is talked about a little more. Sailors use it, they say. There is no sea.',
    ),
  ],
];
export const TOP = 60;
export const giftsAt = (l: number): Gift[] =>
  LEVELS[l] ??
  (l % 5 === 0
    ? [T(`fame${l}`, 'star', 'Wider fame', 'More people, from further off, with more in their pockets.')]
    : [T(`fame${l}`, 'heart', 'Better known', 'A few more people hear about you.')]);
const AT = new Map<string, number>();
LEVELS.forEach((g, i) => g.forEach((x) => AT.set(x.id, i)));
export const levelOf = (id: string): number => AT.get(id) ?? 1;
/** Hearts needed to reach a level. Tuned with the computer players. The last ten on the first mountain are a longer climb. */
export const heartsFor = (l: number): number => {
  const n = l - 1,
    climb = 42 * Math.pow(Math.max(0, n - 28), 2);
  return n <= 0 ? 0 : Math.round((24 * Math.pow(n, 1.18) + 0.07 * Math.pow(n, 3.5) + climb) / 5) * 5;
};

/** The five parts of a mountain. Finish what one is about, and the way to the next opens. */
export interface Part {
  cost: number;
  ask: { text: string; have: (g: Game) => [number, number] }[];
  done: string;
  gift: number;
}
const best = (n: number) => ({
    text: `Welcome ${n} people in one day`,
    have: (g: Game): [number, number] => [g.hill.s.totals.best, n],
  }),
  lev = (n: number) => ({ text: `Reach renown ${n}`, have: (g: Game): [number, number] => [g.hill.s.level, n] }),
  runs = (n: number, part: number) => ({
    text: `Have ${n} runs that people can reach`,
    have: (g: Game): [number, number] => [
      g.hill.s.runs.filter((r) => !g.hill.net.loose.has(r.id) && g.hill.partOf(r) >= part).length,
      n,
    ],
  });
export const PARTS: Part[] = [
  {
    cost: 0,
    ask: [{ ...runs(3, 0), text: 'Have 3 runs' }, best(38), lev(6)],
    done: 'The nursery slope is a proper little ski hill. People have started to say its name.',
    gift: 200,
  },
  {
    cost: 1100,
    ask: [
      {
        text: 'Have a run 600 metres long',
        have: (g) => [
          Math.round(Math.min(600, Math.max(0, ...g.hill.s.runs.map((r) => g.hill.net.geo.get(r.id)!.len)))),
          600,
        ],
      },
      best(85),
      lev(13),
    ],
    done: 'The larches are full of voices, and there is a queue for waffles. It is a good queue.',
    gift: 900,
  },
  {
    cost: 11000,
    ask: [
      { ...runs(4, 2), text: 'Have 4 runs from the Shoulder up' },
      best(150),
      { text: 'Average a joy of 68 in one day', have: (g) => [Math.min(68, g.hill.s.flags.joybest ?? 0), 68] },
    ],
    done: 'From the Shoulder you can see four valleys. In all four, somebody is looking back.',
    gift: 5000,
  },
  {
    cost: 52000,
    ask: [
      {
        text: 'Hold a race or a parade with a mark of 60',
        have: (g) => [Math.min(60, Math.max(g.hill.s.flags.racebest ?? 0, g.hill.s.flags.paradeBest ?? 0)), 60],
      },
      best(210),
      lev(29),
    ],
    done: 'They used to say nobody would ever ski the Bowl. They say it now while queueing to ski the Bowl.',
    gift: 16000,
  },
  {
    cost: 165000,
    ask: [
      { text: 'Join the Summit to the village without a break', have: (g) => [g.topToBottom() ? 1 : 0, 1] },
      best(300),
      lev(40),
    ],
    done: 'One rope tow, a cocoa shack, and a hill nobody had heard of. Look at it now.',
    gift: 60000,
  },
];

/** Small jobs for the next few minutes, picked to suit how the hill is doing. `base` is what the count stood at when it was set. */
export interface Task {
  id: string;
  base: number;
  want: number;
  day: number;
}
export interface TaskKind {
  id: string;
  icon: string;
  text: (n: number, g: Game) => string;
  can: (g: Game) => number;
  have: (g: Game, r: Report | null) => number;
  weight: (g: Game) => number;
  keep?: boolean;
  go?: string;
}
const day = (
  id: string,
  icon: string,
  text: (n: number) => string,
  can: (g: Game) => number,
  have: (r: Report, g: Game) => number,
  weight: (g: Game) => number,
): TaskKind => ({ id, icon, text, can, have: (g, r) => (r ? have(r, g) : 0), weight });
const count = (
  id: string,
  icon: string,
  text: (n: number) => string,
  can: (g: Game) => number,
  have: (g: Game) => number,
  weight: (g: Game) => number,
  go?: string,
): TaskKind => ({ id, icon, text, can, have, weight, keep: true, go });
const last = (g: Game) => g.hill.s.last,
  usual = (g: Game, k: 'g' | 'n' | 'j') => {
    const H = g.hill.s.history.slice(-3);
    return H.length ? H.reduce((a, b) => a + b[k], 0) / H.length : 0;
  },
  step = (n: number): number =>
    n < 20
      ? Math.ceil(n)
      : n < 100
        ? Math.ceil(n / 5) * 5
        : n < 1000
          ? Math.ceil(n / 10) * 10
          : Math.ceil(n / 100) * 100,
  hasAll = (g: Game, k: BuildKind) => g.hill.s.builds.some((b) => b.kind === k);
export const TASKS: TaskKind[] = [
  day(
    'guests',
    'people',
    (n) => `Welcome ${n} people in one day`,
    (g) => step(Math.max(20, usual(g, 'g') * 1.12)),
    (r) => r.guests,
    () => 1.1,
  ),
  day(
    'hearts',
    'heart',
    (n) => `Earn ${n} hearts in one day`,
    (g) => step(Math.max(30, (last(g)?.hearts ?? 20) * 1.12)),
    (r) => r.hearts,
    () => 1,
  ),
  day(
    'joy',
    'glad',
    (n) => `Send people home with a joy of ${n}`,
    (g) => {
      const j = usual(g, 'j') || 55;
      return j > 74 ? 0 : Math.max(55, Math.min(76, Math.round(j + 3)));
    },
    (r) => r.joy,
    () => 1,
  ),
  day(
    'queue',
    'queue',
    (n) => `Keep the average wait under ${n} seconds`,
    (g) => {
      const q = last(g)?.queue ?? 0;
      return q < 5 ? 0 : Math.max(4, Math.floor(q * 0.75));
    },
    (r, g) => (r.queue < (g.save.task?.want ?? 0) ? g.save.task!.want : 0),
    (g) => ((last(g)?.queue ?? 0) > 9 ? 3 : 0.8),
  ),
  day(
    'net',
    'coin',
    (n) => `Clear $${num(n)} in one day`,
    (g) => step(Math.max(80, usual(g, 'n') * 1.15)),
    (r) => r.net,
    () => 0.9,
  ),
  day(
    'meals',
    'food',
    (n) => `Sell food worth $${num(n)} in one day`,
    (g) => ((last(g)?.food ?? 0) < 15 ? 0 : step(last(g)!.food * 1.12)),
    (r) => r.food,
    () => 0.8,
  ),
  day(
    'falls',
    'bandage',
    (n) => `A day with fewer than ${n} falls`,
    (g) => {
      const f = last(g)?.falls ?? 0;
      return f < 9 ? 0 : Math.floor(f * 0.8);
    },
    (r, g) => (r.falls < (g.save.task?.want ?? 0) ? g.save.task!.want : 0),
    (g) => ((last(g)?.falls ?? 0) > 20 ? 1.6 : 0.4),
  ),
  day(
    'new',
    'letter',
    (n) => `Welcome ${n} people who are new here`,
    (g) => step(Math.max(12, (last(g)?.newcomers ?? 10) * 1.08)),
    (r) => r.newcomers,
    () => 0.5,
  ),
  day(
    'grew',
    'up',
    (n) => `Send ${n} people home better skiers`,
    (g) => {
      const v = last(g)?.grew ?? 0;
      return v < 4 ? 0 : step(v * 1.1);
    },
    (r) => r.grew,
    () => 0.8,
  ),
  count(
    'runs',
    'run',
    (n) => `Draw ${n === 1 ? 'your first run' : `run number ${n}`}`,
    (g) => g.hill.s.runs.length + 1,
    (g) => g.hill.s.runs.length,
    (g) => (g.hill.s.runs.length < g.hill.s.parts * 4 ? 1.5 : 0.4),
    'run',
  ),
  count(
    'lift',
    'lift',
    (n) => `Build lift number ${n}`,
    (g) => (g.hill.s.lifts.length < g.hill.s.parts * 2 + 1 ? g.hill.s.lifts.length + 1 : 0),
    (g) => g.hill.s.lifts.length,
    (g) => ((last(g)?.queue ?? 0) > 10 ? 2 : 0.7),
    'lift',
  ),
  count(
    'build',
    'house',
    (n) => `Have ${n} buildings`,
    (g) => (g.hill.s.builds.length < 26 ? g.hill.s.builds.length + 1 : 0),
    (g) => g.hill.s.builds.length,
    () => 1.3,
    'build',
  ),
  count(
    'up',
    'up',
    () => 'Improve a building',
    (g) => (g.has('up2') && g.hill.s.builds.some((b) => b.level < (g.has('up3') ? 3 : 2)) ? g.levels() + 1 : 0),
    (g) => g.levels(),
    () => 0.9,
    'build',
  ),
  count(
    'saved',
    'pick',
    (n) => `Help ${n} fallen skiers up yourself`,
    () => 3,
    (g) => g.save.sum.saved,
    (g) => (g.save.sum.saved < 1 ? 1.6 : 0.3),
  ),
  count(
    'groom',
    'groom',
    (n) => `Smooth ${n} runs overnight`,
    () => 6,
    (g) => g.save.flags.groomed ?? 0,
    () => 0.5,
    'tonight',
  ),
  count(
    'guns',
    'gun',
    (n) => `Make snow on ${n} nights`,
    (g) => (g.hill.s.runs.some((r) => r.guns) ? 2 : 0),
    (g) => g.save.sum.guns,
    () => 0.8,
    'tonight',
  ),
  count(
    'fit',
    'gun',
    () => 'Fit snow guns along a run',
    (g) =>
      hasAll(g, 'pump') && g.hill.s.runs.some((r) => !r.guns) ? g.hill.s.runs.filter((r) => r.guns).length + 1 : 0,
    (g) => g.hill.s.runs.filter((r) => r.guns).length,
    (g) => (g.hill.s.runs.some((r) => r.guns) ? 0.4 : 2.4),
    'build',
  ),
  count(
    'light',
    'lamp',
    () => 'Put lamps along a run',
    (g) =>
      hasAll(g, 'lamps') && g.hill.s.runs.some((r) => !r.lamps) ? g.hill.s.runs.filter((r) => r.lamps).length + 1 : 0,
    (g) => g.hill.s.runs.filter((r) => r.lamps).length,
    (g) => (g.hill.s.runs.some((r) => r.lamps) ? 0.4 : 2.4),
    'build',
  ),
  count(
    'lessons',
    'book',
    (n) => `Teach ${n} lessons`,
    (g) => (hasAll(g, 'school') ? 12 : 0),
    (g) => g.save.sum.lessons,
    () => 0.6,
  ),
  count(
    'talk',
    'eye',
    (n) => `Ask ${n} people how it is going`,
    () => 5,
    (g) => g.save.sum.tapped,
    (g) => (g.save.sum.tapped < 2 ? 1.4 : 0.15),
  ),
  count(
    'hire',
    'hat',
    () => 'Hire somebody',
    (g) => (g.save.crew.length < g.places() ? g.save.crew.length + 1 : 0),
    (g) => g.save.crew.length,
    () => 1.8,
    'people',
  ),
];
export const TASK = Object.fromEntries(TASKS.map((t) => [t.id, t])) as Record<string, TaskKind>;
/** The first jobs, in order. They teach the loop one step at a time, by doing it. */
export const FIRST: Omit<Task, 'base' | 'day'>[] = [
  { id: 'runs', want: 1 },
  { id: 'guests', want: 14 },
  { id: 'runs', want: 2 },
  { id: 'saved', want: 1 },
  { id: 'build', want: 2 },
  { id: 'runs', want: 3 },
  { id: 'hearts', want: 40 },
];
