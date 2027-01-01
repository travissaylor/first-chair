import type { Game } from './game.ts';
import { LIFT_KINDS, BUILD_KINDS, LIFTS, type BuildKind, type LiftKind } from './catalog.ts';
import type { Need } from './people.ts';

/** Something worth remembering. `line` says what it takes, `leaves` what it puts into the world. Hidden ones show only a hint. */
export interface Feat {
  id: string;
  group: FeatGroup;
  name: string;
  icon: string;
  line: string;
  need: Need;
  leaves?: string;
  hint?: string;
}
export type FeatGroup = 'hill' | 'days' | 'people' | 'weather' | 'range' | 'odd';
export const FEAT_GROUPS: Record<FeatGroup, string> = {
  hill: 'The mountain',
  days: 'Good days',
  people: 'People',
  weather: 'Snow and sky',
  range: 'The range',
  odd: 'Odd and secret',
};
const F =
    (k: string, n: number): Need =>
    (g) => [Math.min(n, g.save.flags[k] ?? 0), n],
  S =
    (k: keyof Game['save']['sum'], n: number): Need =>
    (g) => [Math.min(n, g.save.sum[k]), n],
  yes =
    (f: (g: Game) => boolean): Need =>
    (g) => [f(g) ? 1 : 0, 1];
const kinds = (g: Game) => new Set(g.save.hills.flatMap((h) => h.lifts.map((l) => l.kind))),
  sorts = (g: Game) => new Set(g.save.hills.flatMap((h) => h.builds.map((b) => b.kind))),
  lift = (k: LiftKind): Need => yes((g) => kinds(g).has(k));
const A = (
  group: FeatGroup,
  id: string,
  icon: string,
  name: string,
  line: string,
  need: Need,
  leaves?: string,
  hint?: string,
): Feat => ({ group, id, icon, name, line, need, leaves, hint });
const label = (g: Game, n: number) => g.hill.s.runs.filter((r) => g.hill.net.geo.get(r.id)!.label === n).length,
  longest = (g: Game) => Math.max(0, ...g.hill.s.runs.map((r) => g.hill.net.geo.get(r.id)!.len)),
  upgraded =
    (n: number): Need =>
    (g) => [Math.min(n, g.hill.s.builds.filter((b) => b.level >= 3).length), n];
const home = (g: Game) => g.save.hills[0];

export const FEATS: Feat[] = [
  A('hill', 'run1', 'run', 'First tracks', 'Draw your first run', (g) => [Math.min(1, g.hill.s.runs.length), 1]),
  A('hill', 'run5', 'run', 'A choice of ways', 'Have 6 runs on one mountain', (g) => [
    Math.min(6, g.hill.s.runs.length),
    6,
  ]),
  A(
    'hill',
    'run12',
    'run',
    'You need a map',
    'Have 15 runs on one mountain',
    (g) => [Math.min(15, g.hill.s.runs.length), 15],
    'A map board by the lift',
  ),
  A('hill', 'run24', 'run', 'You need two maps', 'Have 40 runs on one mountain', (g) => [
    Math.min(40, g.hill.s.runs.length),
    40,
  ]),
  A('hill', 'grades', 'swap', 'Something for everyone', 'Have an easy, a middling, a hard and a fierce run', (g) => [
    [0, 1, 2, 3].filter((n) => label(g, n) > 0).length,
    4,
  ]),
  A('hill', 'long1', 'width', 'Long enough to sing', 'Draw a run of 900 metres', (g) => [
    Math.min(900, Math.round(longest(g))),
    900,
  ]),
  A('hill', 'long2', 'width', 'Bring a sandwich', 'Draw a run of 1,500 metres', (g) => [
    Math.min(1500, Math.round(longest(g))),
    1500,
  ]),
  A('hill', 'join', 'swap', 'Fork in the road', 'Have 3 runs that begin on another run', (g) => [
    Math.min(3, [...g.hill.net.begins.values()].filter((b) => b.run !== undefined).length),
    3,
  ]),
  A('hill', 'chair', 'lift', 'Sit down', 'Build a two-seat chair', lift('double')),
  A('hill', 'cabin', 'lift', 'A box with a window', 'Build a gondola', lift('gondola')),
  A('hill', 'tram', 'lift', 'One long cable', 'Build the Summit tram', lift('tram')),
  A(
    'hill',
    'lifts',
    'gear',
    'One of each',
    'Have owned every kind of lift',
    (g) => [kinds(g).size, LIFT_KINDS.length],
    'An old rope tow handle, framed in brass',
  ),
  A('hill', 'builds6', 'house', 'A small village', 'Have 8 buildings', (g) => [Math.min(8, g.hill.s.builds.length), 8]),
  A(
    'hill',
    'builds',
    'house',
    'A proper village',
    'Have built every kind of building',
    (g) => [sorts(g).size, BUILD_KINDS.length],
    'Bunting across the square',
  ),
  A('hill', 'grand', 'up', 'Nothing left to add', 'Bring 5 buildings to their last level', upgraded(5)),
  A('hill', 'larch', 'peak', 'Into the trees', 'Open Larch Wood', (g) => [Math.min(2, home(g).parts), 2]),
  A('hill', 'shoulder', 'peak', 'Above the trees', 'Open the Shoulder', (g) => [Math.min(3, home(g).parts), 3]),
  A('hill', 'bowl', 'peak', 'Where the cold lives', 'Open the Cold Bowl', (g) => [Math.min(4, home(g).parts), 4]),
  A(
    'hill',
    'summit',
    'peak',
    'The top',
    'Open the Summit',
    (g) => [Math.min(5, home(g).parts), 5],
    'A statue in the village. Oona chose the pose',
  ),
  A(
    'hill',
    'all',
    'flag',
    'All the way down',
    'Join the Summit to the village without a break',
    F('topbottom', 1),
    'A carved arch at the village gate',
  ),

  A('days', 'g25', 'people', 'A little crowd', 'Welcome 25 people in one day', F('guestbest', 25)),
  A('days', 'g60', 'people', 'Standing room', 'Welcome 75 people in one day', F('guestbest', 75)),
  A('days', 'g120', 'people', 'More coats than hooks', 'Welcome 220 people in one day', F('guestbest', 220)),
  A('days', 'g250', 'people', 'The road is full', 'Welcome 280 people in one day', F('guestbest', 280)),
  A('days', 'g400', 'people', 'You can see it from space', 'Welcome 400 people in one day', F('guestbest', 400)),
  A('days', 'joy65', 'glad', 'Rosy cheeks', 'A day with a joy of 70', F('joybest', 70)),
  A('days', 'joy75', 'glad', 'Nobody wants to leave', 'A day with a joy of 78', F('joybest', 78)),
  A(
    'days',
    'joy85',
    'glad',
    'The best day there ever was',
    'A day with a joy of 85',
    F('joybest', 85),
    'A snowman who looks like you',
  ),
  A('days', 'net500', 'coin', 'Heavy pockets', 'Clear $1,000 in one day', F('daybest', 1000)),
  A('days', 'net5k', 'coin', 'The bank says hello', 'Clear $10,000 in one day', F('daybest', 10000)),
  A('days', 'net25k', 'coin', 'The bank says sir', 'Clear $25,000 in one day', F('daybest', 25000)),
  A('days', 'smooth', 'queue', 'Straight on', 'A day of 220 people with waits under 5 seconds', F('noqueue', 1)),
  A('days', 'nofall', 'boot', 'Everyone upright', 'A day of 40 people and not one fall', F('nofalls', 1)),
  A('days', 'season', 'sun', 'One whole winter', 'Finish a season', F('seasons', 1)),
  A('days', 'season5', 'sun', 'Five winters', 'Finish five seasons', F('seasons', 5)),
  A('days', 'race', 'trophy', 'On your marks', 'Hold a race', F('races', 1)),
  A(
    'days',
    'race80',
    'trophy',
    'Fast and fair',
    'Hold a race with a mark of 90',
    F('racebest', 90),
    'Flags along the race course',
  ),
  A('days', 'parade', 'torch', 'A river of fire', 'Hold a torchlight parade', F('parades', 1)),
  A(
    'days',
    'parade85',
    'torch',
    'They saw it in the next valley',
    'Hold a parade with a mark of 85',
    F('paradeBest', 85),
    'Two great braziers by the gate',
  ),
  A('days', 'party', 'party', 'Who hung the tuba up there?', 'A closing party for 260 people', F('partybest', 260)),

  A('people', 'help1', 'pick', 'Up you get', 'Help somebody who has fallen', S('saved', 1)),
  A('people', 'help50', 'pick', 'A hand for everyone', 'Help 400 people up', S('saved', 400)),
  A('people', 'ask20', 'eye', 'A good listener', 'Ask 20 people how it is going', S('tapped', 20)),
  A('people', 'teach', 'book', 'Bend your knees', 'Teach 250 lessons', S('lessons', 250)),
  A('people', 'teach600', 'book', 'A valley that can ski', 'Teach 600 lessons', S('lessons', 600)),
  A('people', 'eat', 'food', 'Second breakfast', 'Sell 500 meals', S('meals', 500)),
  A('people', 'eat5k', 'food', 'Third supper', 'Sell 5,000 meals', S('meals', 5000)),
  A('people', 'post5', 'letter', 'Dear Hill', 'Answer 10 letters', F('letters', 10)),
  A('people', 'post25', 'letter', 'Please write again', 'Answer 25 letters', F('letters', 25)),
  A('people', 'crew1', 'hat', 'Help wanted', 'Hire somebody', (g) => [Math.min(1, g.save.crew.length), 1]),
  A('people', 'crew6', 'hat', 'A full crew', 'Have somebody in all six jobs', (g) => [g.save.crew.length, 6]),
  A('people', 'met5', 'people', 'Familiar faces', 'Meet 5 regulars', (g) => [
    Math.min(5, Object.keys(g.save.reg).length),
    5,
  ]),
  A('people', 'beats10', 'heart', 'Good neighbours', 'Finish 24 requests', F('beats', 24)),
  A('people', 'story1', 'heart', 'The end of a story', 'See one regular’s story to its end', F('stories', 1)),
  A(
    'people',
    'story8',
    'heart',
    'Old friends',
    'See 8 stories to their end',
    F('stories', 8),
    'A long table in the village, always set',
  ),
  A('people', 'kinds', 'people', 'All sorts', 'Every kind of guest on one day', F('kinds', 8)),
  A('people', 'total10k', 'letter', 'Ten thousand mittens', 'Welcome 10,000 people in all', S('guests', 10000)),

  A('weather', 'guns', 'gun', 'Your own weather', 'Make snow for the first time', S('guns', 1)),
  A('weather', 'guns50', 'gun', 'White by hand', 'Make snow on a run 50 times', S('guns', 50)),
  A('weather', 'groom', 'groom', 'Corduroy', 'Smooth 10 runs', F('groomed', 10)),
  A('weather', 'groom8', 'groom', 'Every last stripe', 'Smooth 8 runs in one night', F('groomnight', 8)),
  A('weather', 'reads', 'cloud', 'A nose for it', 'Read the weather right 15 mornings', F('reads', 15)),
  A(
    'weather',
    'reads20',
    'cloud',
    'The sky asks you',
    'Read the weather right 30 mornings',
    F('reads', 30),
    'A brass weathercock',
  ),
  A('weather', 'storm', 'storm', 'Open anyway', 'A joy of 58 on a stormy day', F('stormjoy', 1)),
  A('weather', 'patrol', 'bandage', 'Worth the wait', 'Let patrol clear 5 loaded slopes', F('cleared', 5)),
  A('weather', 'lamps', 'lamp', 'Skiing in the dark', 'Run the lifts after dark', F('nights', 1)),

  A(
    'range',
    'range',
    'map',
    'More where that came from',
    'See what lies behind the Summit',
    yes((g) => g.save.range.open),
  ),
  A('range', 'peak1', 'peak', 'Start again, wiser', 'Found a second mountain', (g) => [
    Math.min(1, g.save.range.peaks.length),
    1,
  ]),
  A('range', 'star1', 'star', 'A second star', 'Finish a peak in the range', F('peaks', 1)),
  A('range', 'star3', 'star', 'Three stars', 'Finish 3 peaks', F('peaks', 3)),
  A(
    'range',
    'star6',
    'star',
    'A sky of your own',
    'Finish 6 peaks',
    F('peaks', 6),
    'A gold star over the first village',
  ),
  A('range', 'perks6', 'spark', 'Old hand', 'Learn 6 things worth knowing', (g) => [
    Math.min(
      6,
      Object.values(g.save.range.perks).reduce((a, b) => a + b, 0),
    ),
    6,
  ]),

  A(
    'odd',
    'cheap',
    'tag',
    'Practically a charity',
    'Welcome 20 people at a ticket price of $1',
    F('nearlyfree', 1),
    undefined,
    'What if it cost almost nothing?',
  ),
  A(
    'odd',
    'fog',
    'fog',
    'Large bare footprints',
    'Meet the Tall Guest',
    yes((g) => !!g.save.reg.tall),
    undefined,
    'Somebody only comes in the fog.',
  ),
  A(
    'odd',
    'falls',
    'bandage',
    'Gravity works',
    '100 falls in one day. Nobody hurt, everybody snowy',
    F('mostfalls', 100),
    undefined,
    'Nobody gets hurt here. They do fall over.',
  ),
  A(
    'odd',
    'ropeonly',
    'lift',
    'Purist',
    'Welcome 45 people in one day with nothing but rope tows',
    yes(
      (g) =>
        (g.hill.s.last?.guests ?? 0) >= 45 &&
        g.hill.s.lifts.length > 0 &&
        g.hill.s.lifts.every((l) => l.kind === 'rope'),
    ),
    undefined,
    'Bram would call it a proper ski hill.',
  ),
  A(
    'odd',
    'cocoa',
    'cup',
    'The great cocoa route',
    'Have 7 cocoa shacks at once',
    (g) => [Math.min(7, g.hill.s.builds.filter((b) => b.kind === 'cocoa').length), 7],
    undefined,
    'There is no such thing as too much cocoa.',
  ),
  A(
    'odd',
    'spag',
    'swap',
    'Knitting',
    'Have 6 places where runs cross',
    (g) => {
      let n = 0;
      for (const f of g.hill.net.forks.values()) for (const x of f) if (x.to !== undefined && x.ts! > 0) n++;
      return [Math.min(6, Math.floor(n / 2)), 6];
    },
    undefined,
    'From above, it looks like something a cat did.',
  ),
  A(
    'odd',
    'hands',
    'hat',
    'Tea with your feet up',
    'Let 5 days run without lifting a finger',
    F('handsoff', 5),
    undefined,
    'What would happen if you just watched?',
  ),
  A(
    'odd',
    'warm',
    'sun',
    'Snow in shirtsleeves',
    'A happy day on nothing but snow you made',
    F('gunjoy', 3),
    undefined,
    'The sky does not have to help.',
  ),
  A(
    'odd',
    'bank',
    'coin',
    'Never in doubt',
    'Pay back the bank, down to the last coin',
    F('repaid', 1),
    undefined,
    'Everybody starts somewhere. Some start again.',
  ),
  A(
    'odd',
    'mast',
    'wind',
    'A long way for a waffle',
    'Sell waffles at the very top',
    yes((g) => g.hill.s.builds.some((b) => b.kind === 'waffle' && g.hill.t.part(b.x, b.y) >= 4)),
    undefined,
    'The higher the kitchen, the better the smell.',
  ),
  A(
    'odd',
    'match',
    'spark',
    'Matching outfits',
    'Paint 6 lifts the same colour, and not red',
    (g) => {
      const n: Record<number, number> = {};
      for (const l of g.hill.s.lifts) if (l.paint) n[l.paint] = (n[l.paint] ?? 0) + 1;
      return [Math.min(6, Math.max(0, ...Object.values(n))), 6];
    },
    undefined,
    'A mountain ought to have a favourite colour.',
  ),
];
export const FEAT = Object.fromEntries(FEATS.map((f) => [f.id, f])) as Record<string, Feat>;
export const liftName = (k: LiftKind): string => LIFTS[k].name;
export type { BuildKind };

/** What stands in the first village because of what you have done: feats and finished stories leave things behind. */
export interface Keepsake {
  pic: string;
  dx: number;
  dy: number;
  scale?: number;
  name: string;
  from: string;
  flag?: string;
  feat?: string;
}
export const KEEPSAKES: Keepsake[] = [
  {
    pic: 'oona',
    dx: 58,
    dy: -96,
    name: 'Oona’s bench',
    from: 'Oona Pell sat here on her seventy-fifth birthday, facing the Summit.',
    flag: 'oonabench',
  },
  {
    pic: 'letterbox',
    dx: 188,
    dy: -20,
    name: 'The 1961 letterbox',
    from: 'Three letters, and room for more.',
    flag: 'letterbox',
  },
  {
    pic: 'screen',
    dx: 318,
    dy: -60,
    scale: 1,
    name: 'Pim’s screen',
    from: 'The film runs four minutes. Pim speaks at the end.',
    flag: 'screen',
  },
  { pic: 'tuba', dx: -330, dy: -70, name: 'The tuba', from: 'Nobody will say how it got up there.', flag: 'tuba' },
  {
    pic: 'bighat',
    dx: -232,
    dy: -118,
    name: 'A very large hat',
    from: 'It is damp on foggy mornings.',
    flag: 'bighat',
  },
  {
    pic: 'fish',
    dx: 0,
    dy: -250,
    name: 'Signe’s fish',
    from: 'Drawn with a groomer. You can see it from the Shoulder.',
    flag: 'bertha',
  },
  {
    pic: 'statue',
    dx: 6,
    dy: 4,
    name: 'The statue',
    from: 'It holds a rope handle and a cup of cocoa. Oona chose the pose.',
    feat: 'summit',
  },
  { pic: 'star', dx: 420, dy: -30, name: 'The gold star', from: 'For six peaks, finished.', feat: 'star6' },
  {
    pic: 'snowman2',
    dx: -66,
    dy: -92,
    name: 'Your snowman',
    from: 'Everyone says it looks just like you.',
    feat: 'joy85',
  },
  { pic: 'sign3', dx: -34, dy: -40, name: 'The map board', from: 'You are here. So is everyone else.', feat: 'run12' },
];
