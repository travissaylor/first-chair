import type { Kind } from './catalog.ts';
import type { Game } from './game.ts';
import { Rng, mix } from './rng.ts';
import type { Mods } from './state.ts';
import type { Shape } from './terrain.ts';

/** What makes a peak itself. Each twist breaks a habit that worked at home. */
export interface Twist {
  id: string;
  name: string;
  icon: string;
  line: string;
  plan: string;
  from: number;
  shape?: (s: Shape, r: Rng) => void;
  mod: (m: Mods) => void;
  star: { text: string; have: (g: Game) => [number, number] };
  prop?: string;
}
const flag =
    (k: string, n: number) =>
    (g: Game): [number, number] => [Math.min(n, g.hill.s.flags[k] ?? 0), n],
  T = (g: Game) => g.hill.s.totals;
export const TWISTS: Twist[] = [
  {
    id: 'sunny',
    name: 'Faces the sun',
    icon: 'sun',
    line: 'The sun never leaves this side. Snow turns to slush by lunch.',
    plan: 'Spread out to the shady gullies, make snow whenever it freezes, and sell the view.',
    from: 0,
    shape: (s) => {
      s.sun = 1;
    },
    mod: (m) => {
      m.sun = 0.9;
      m.temp = 2;
      m.fare = 1.12;
      m.draw = { sightseer: 1.8, cruiser: 1.5, powder: 0.6 };
    },
    star: { text: 'Keep every run off bare ground for 8 days', have: flag('nobare', 8) },
  },
  {
    id: 'windy',
    name: 'The windy ridge',
    icon: 'wind',
    line: 'It blows here most days. Chairs hang still while T-bars hum.',
    plan: 'Low lifts, sheltered lines, and somewhere warm to wait.',
    from: 0,
    mod: (m) => {
      m.wind = 2.6;
      m.lift = 0.85;
      m.draw = { sightseer: 0.5, veteran: 1.6 };
    },
    star: { text: 'Carry 200 rides on a day the wind passes 6', have: flag('windrides', 200) },
  },
  {
    id: 'dry',
    name: 'The dry cold',
    icon: 'cold',
    line: 'It never snows. It is always freezing. All the snow here is yours.',
    plan: 'The pump house comes first. Everything else waits for water.',
    from: 1,
    mod: (m) => {
      m.noSnow = true;
      m.temp = -6;
      m.guns = 0.55;
      m.start = 10;
      m.draw = { powder: 0.1, racer: 1.8 };
    },
    star: { text: 'Make snow on 20 nights', have: flag('gunnights', 20) },
  },
  {
    id: 'powder',
    name: 'The snow trap',
    icon: 'snowing',
    line: 'Storms stop here and cannot find the way out. Steep slopes load up overnight.',
    plan: 'Leave runs unsmoothed, hire patrol early, and ring the powder list.',
    from: 0,
    mod: (m) => {
      m.snowfall = 1.8;
      m.temp = -3;
      m.start = 40;
      m.draw = { powder: 2.4, veteran: 1.4, learner: 0.6, family: 0.7 };
    },
    star: { text: 'Give 300 people fresh snow', have: flag('freshfed', 300) },
  },
  {
    id: 'old',
    name: 'The old forest',
    icon: 'tree',
    line: 'These trees were here before the valley had a name. The village will not let you fell many.',
    plan: 'Read the gaps. Every bend you draw saves a tree.',
    from: 1,
    shape: (s) => {
      s.forest = 0.98;
      s.treeline = 0.85;
      s.gully = 1.3;
    },
    mod: (m) => {
      m.noTrees = 420;
      m.love = 1.25;
      m.draw = { veteran: 1.8, park: 0.6 };
    },
    star: {
      text: 'Have 8 runs with fewer than 260 trees felled',
      have: (g) => [T(g).trees < 260 ? Math.min(8, g.hill.s.runs.length) : 0, 8],
    },
    prop: 'elder',
  },
  {
    id: 'night',
    name: 'The polar night',
    icon: 'moon',
    line: 'The sun left in November. Every run needs lamps, all day.',
    plan: 'Light your runs first, then build them. Warmth sells.',
    from: 2,
    mod: (m) => {
      m.dark = true;
      m.temp = -5;
      m.food = 1.25;
      m.warm = 1.2;
      m.draw = { park: 1.6, sightseer: 1.5 };
    },
    star: { text: 'Light 6 runs', have: (g) => [g.hill.s.runs.filter((r) => r.lamps).length, 6] },
  },
  {
    id: 'glacier',
    name: 'The glacier',
    icon: 'flake',
    line: 'Snow all year, blue ice underneath, and crowds who think they know best.',
    plan: 'Hold the top. The good snow is high, and so are the people.',
    from: 1,
    shape: (s) => {
      s.treeline = 0.25;
      s.forest = 0.4;
      s.rough = 0.6;
      s.peak = 0.3;
    },
    mod: (m) => {
      m.temp = -4;
      m.start = 60;
      m.fare = 1.15;
      m.run = 1.3;
      m.draw = { racer: 1.6, powder: 1.3, learner: 0.5 };
    },
    star: {
      text: 'Have 6 runs that start in the top half',
      have: (g) => [g.hill.s.runs.filter((r) => r.pts[0][1] < g.hill.t.len * 0.45).length, 6],
    },
    prop: 'icearch',
  },
  {
    id: 'boats',
    name: 'The island',
    icon: 'swap',
    line: 'The ferry comes three times a day. Everybody arrives at once.',
    plan: 'Lifts that swallow a crowd, and things to do for whoever waits.',
    from: 1,
    mod: (m) => {
      m.boats = true;
      m.reach = 1.25;
      m.wind = 0.8;
      m.draw = { family: 1.5, sightseer: 1.5 };
    },
    star: { text: 'A day of 120 people with waits under 8 seconds', have: flag('smoothboat', 1) },
    prop: 'boat',
  },
  {
    id: 'narrow',
    name: 'The narrow valley',
    icon: 'width',
    line: 'There is room for five buildings at the bottom. The rest must live on the mountain.',
    plan: 'Choose the five with care, then build upward.',
    from: 0,
    shape: (s) => {
      s.base = 200;
      s.gully = 1.5;
    },
    mod: (m) => {
      m.baseLots = 5;
      m.build = 0.8;
    },
    star: {
      text: 'Have 7 buildings up on the mountain',
      have: (g) => [g.hill.s.builds.filter((b) => b.y < g.hill.net.baseY - 20).length, 7],
    },
  },
  {
    id: 'steep',
    name: 'The steep one',
    icon: 'fierce',
    line: 'There is almost nothing easy here. Beginners look up once and go home.',
    plan: 'Long traverses make gentle runs. Teach, or cater to the brave.',
    from: 1,
    shape: (s) => {
      for (const p of s.parts) p.slope *= 1.32;
      s.gully = 1.2;
    },
    mod: (m) => {
      m.learn = 1.4;
      m.draw = { learner: 0.6, family: 0.7, racer: 1.8, veteran: 1.6, powder: 1.4 };
    },
    star: {
      text: 'Have 2 easy runs all the same',
      have: (g) => [g.hill.s.runs.filter((r) => g.hill.net.geo.get(r.id)!.label === 0).length, 2],
    },
  },
  {
    id: 'gentle',
    name: 'The soft hills',
    icon: 'easy',
    line: 'Wide, low and round. Nothing here could frighten a duck.',
    plan: 'Families by the hundred. Keep them fed and moving. A park gives the young ones something to do.',
    from: 0,
    shape: (s) => {
      for (const p of s.parts) p.slope *= 0.66;
      s.peak = 0.12;
      s.cliffs = [];
      s.gully = 0.7;
    },
    mod: (m) => {
      m.draw = { family: 1.8, learner: 1.7, racer: 0.4, powder: 0.5 };
      m.fare = 0.92;
      m.reach = 1.2;
    },
    star: { text: 'Sell 600 meals', have: (g) => [T(g).meals, 600] },
  },
  {
    id: 'fog',
    name: 'The cloud shelf',
    icon: 'fog',
    line: 'It sits inside a cloud. On the ten clear days, it is the best view in the world.',
    plan: 'Earn on the clear days, and be cosy on the rest.',
    from: 2,
    mod: (m) => {
      m.draw = { sightseer: 1.4, veteran: 1.3 };
      m.warm = 1.3;
      m.food = 1.2;
      m.sure = -0.1;
    },
    star: { text: 'Take $4,000 on one clear day', have: flag('clearday', 4000) },
  },
  {
    id: 'spring',
    name: 'The hot springs',
    icon: 'warm',
    line: 'Warm water runs under the snow. People come to bathe, and stay to ski.',
    plan: 'Sauna, inn, long lunches. The lower runs will always melt.',
    from: 2,
    mod: (m) => {
      m.temp = 1.5;
      m.warm = 1.6;
      m.fare = 1.18;
      m.draw = { cruiser: 1.7, sightseer: 1.6, park: 0.6 };
    },
    star: {
      text: 'Have an inn and a sauna, both improved',
      have: (g) => [(g.hill.level('inn') >= 2 ? 1 : 0) + (g.hill.level('sauna') >= 2 ? 1 : 0), 2],
    },
    prop: 'spring',
  },
  {
    id: 'far',
    name: 'The far one',
    icon: 'map',
    line: 'Two days by sled. Few come. Those who do have saved up for years.',
    plan: 'Small crowds who pay well and expect everything to be right.',
    from: 2,
    mod: (m) => {
      m.reach = 0.5;
      m.fare = 1.75;
      m.build = 1.15;
      m.love = 1.3;
    },
    star: { text: 'Send people home with a joy of 74', have: (g) => [Math.min(74, g.hill.s.flags.joybest ?? 0), 74] },
    prop: 'dome',
  },
];
export const TWIST = Object.fromEntries(TWISTS.map((t) => [t.id, t])) as Record<string, Twist>;

export interface Perk {
  id: string;
  name: string;
  icon: string;
  line: string;
  max: number;
  mod: (m: Mods, n: number) => void;
}
/** Things you have learned. They go with you to every mountain, including the ones you already have. */
export const PERKS: Perk[] = [
  {
    id: 'saws',
    name: 'Sharp saws',
    icon: 'tree',
    line: 'Runs cost 12% less',
    max: 3,
    mod: (m, n) => {
      m.run *= 1 - 0.12 * n;
    },
  },
  {
    id: 'cable',
    name: 'A cable deal',
    icon: 'lift',
    line: 'Lifts cost 10% less',
    max: 3,
    mod: (m, n) => {
      m.lift *= 1 - 0.1 * n;
    },
  },
  {
    id: 'nozzle',
    name: 'Clever nozzles',
    icon: 'gun',
    line: 'Making snow costs 20% less, and works a degree warmer',
    max: 2,
    mod: (m, n) => {
      m.guns *= 1 - 0.2 * n;
    },
  },
  {
    id: 'recipes',
    name: 'Grandmother’s recipes',
    icon: 'food',
    line: 'Food earns 10% more',
    max: 3,
    mod: (m, n) => {
      m.food *= 1 + 0.1 * n;
    },
  },
  {
    id: 'name',
    name: 'A good name',
    icon: 'letter',
    line: '12% more strangers come',
    max: 3,
    mod: (m, n) => {
      m.reach *= 1 + 0.12 * n;
    },
  },
  {
    id: 'teach',
    name: 'Patient teachers',
    icon: 'book',
    line: 'Everyone improves 15% faster',
    max: 2,
    mod: (m, n) => {
      m.learn *= 1 + 0.15 * n;
    },
  },
  {
    id: 'eyes',
    name: 'Bram’s notebooks',
    icon: 'eye',
    line: 'The forecast is surer everywhere',
    max: 2,
    mod: (m, n) => {
      m.sure += 0.05 * n;
    },
  },
  {
    id: 'grease',
    name: 'Better grease',
    icon: 'gear',
    line: 'Lifts run 6% faster',
    max: 3,
    mod: (m, n) => {
      m.speed *= 1 + 0.06 * n;
    },
  },
  {
    id: 'night',
    name: 'One more machine',
    icon: 'groom',
    line: 'One more run smoothed a night',
    max: 3,
    mod: (m, n) => {
      m.groom += n;
    },
  },
  {
    id: 'warm',
    name: 'Wool blankets',
    icon: 'warm',
    line: 'People warm up 20% faster',
    max: 2,
    mod: (m, n) => {
      m.warm *= 1 + 0.2 * n;
    },
  },
  {
    id: 'fond',
    name: 'Handwritten notes',
    icon: 'heart',
    line: '8% more hearts',
    max: 3,
    mod: (m, n) => {
      m.hearts *= 1 + 0.08 * n;
    },
  },
  {
    id: 'thrift',
    name: 'A sharp pencil',
    icon: 'coin',
    line: 'Wages are 10% lower. Nobody is sure how',
    max: 2,
    mod: (m, n) => {
      m.wages *= 1 - 0.1 * n;
    },
  },
];
export const PERK = Object.fromEntries(PERKS.map((p) => [p.id, p])) as Record<string, Perk>;
export interface Offer {
  n: number;
  seed: number;
  name: string;
  twists: string[];
  parts: number;
  fund: number;
}
const A = [
    'Grey',
    'Little',
    'Black',
    'Lost',
    'Broken',
    'Silver',
    'Old',
    'Sleeping',
    'Hollow',
    'Red',
    'Quiet',
    'Crooked',
    'White',
    'Far',
    'Laughing',
    'Iron',
    'Honey',
    'Thunder',
    'Salt',
    'Two-Coat',
  ],
  B = [
    'Tooth',
    'Ladle',
    'Widow',
    'Anvil',
    'Sister',
    'Lantern',
    'Shepherd',
    'Goose',
    'Button',
    'Needle',
    'Bishop',
    'Kettle',
    'Bear',
    'Thumb',
    'Pillow',
    'Crown',
    'Elbow',
    'Fiddler',
    'Candle',
    'Hat',
  ];
/** Three peaks to choose from. The further you have come, the more they have to say for themselves. */
export function offers(seed: number, n: number, seen: string[]): Offer[] {
  const r = new Rng(mix(seed, n, 911)),
    out: Offer[] = [],
    pool = TWISTS.filter((t) => t.from <= n),
    names = new Set<string>(),
    used = new Set<string>();
  for (let i = 0; i < 3; i++) {
    const fresh = pool.filter((t) => !seen.slice(-6).includes(t.id) && !used.has(t.id)),
      a = r.pick(fresh.length ? fresh : pool);
    used.add(a.id);
    const tw = [a.id];
    if (n >= 5 && r.chance(0.35 + n * 0.03)) {
      const b = r.pick(
        pool.filter(
          (t) =>
            t.id !== a.id &&
            !(a.id === 'dry' && t.id === 'powder') &&
            !(a.id === 'powder' && t.id === 'dry') &&
            !(a.id === 'steep' && t.id === 'gentle') &&
            !(a.id === 'gentle' && t.id === 'steep'),
        ),
      );
      tw.push(b.id);
    }
    let name = '';
    do name = `${r.pick(A)} ${r.pick(B)}`;
    while (names.has(name));
    names.add(name);
    out.push({
      n: n + 1,
      seed: mix(seed, n, i, 13) % 100000,
      name,
      twists: tw,
      parts: n < 2 ? 3 : 3 + r.int(3),
      fund: Math.round((5200 + 900 * Math.min(12, n)) / 100) * 100,
    });
  }
  return out;
}
const PARTNAMES = [
  ['Lower Meadow', 'The Apron', 'Bottom Field', 'The Porch'],
  ['The Middle', 'Fox Wood', 'The Long Side', 'Stone Shelf'],
  ['The Shelf', 'High Pasture', 'Raven Ledge', 'The Saddle'],
  ['The Cirque', 'Upper Bowl', 'The Balcony', 'Cold Pantry'],
  ['The Top', 'The Crown', 'The Last Bit', 'The Roof'],
];
/** Builds the land of a peak from its seed, so an old mountain can always be drawn again. */
export function shapeOf(o: Offer): Shape {
  const r = new Rng(mix(o.seed, 3)),
    n = o.parts,
    slopes = [0.21, 0.32, 0.4, 0.49, 0.6],
    s: Shape = {
      seed: o.seed,
      base: 250,
      parts: Array.from({ length: n }, (_, i) => ({
        name: r.pick(PARTNAMES[i]),
        len: Math.round(r.range(360, 440)),
        slope: slopes[Math.min(4, Math.round((i * 4) / Math.max(3, n - 1)))] * r.range(0.92, 1.1),
      })),
      gully: r.range(0.8, 1.25),
      rough: r.range(0.8, 1.15),
      peak: r.range(0.35, 0.9),
      lean: r.range(-0.5, 0.5),
      treeline: r.range(0.55, 0.85),
      forest: r.range(0.75, 0.96),
      sun: r.range(-0.4, 0.4),
      cliffs: [],
      bowls: [],
      knolls: [],
    };
  for (const t of o.twists) TWIST[t]?.shape?.(s, r);
  let y = s.base;
  s.parts.forEach((p, i) => {
    if (i > 0 && !o.twists.includes('gentle') && r.chance(0.8))
      s.cliffs.push({
        x: r.range(250, 950),
        y: y + p.len * r.range(0.35, 0.75),
        w: r.range(110, 180),
        drop: r.range(40, 58),
        tilt: r.range(-0.25, 0.25),
      });
    if (i > 1 && r.chance(0.5))
      s.bowls.push({ x: r.range(350, 850), y: y + p.len * 0.5, r: r.range(170, 250), deep: r.range(28, 46) });
    if (r.chance(0.35))
      s.knolls.push({ x: r.range(250, 950), y: y + p.len * 0.5, r: r.range(110, 160), high: r.range(16, 28) });
    y += p.len;
  });
  return s;
}
export const draws = (o: Offer): Partial<Record<Kind, number>> => {
  const m = { draw: {} } as Mods;
  TWIST[o.twists[0]]?.mod(m);
  return m.draw;
};
