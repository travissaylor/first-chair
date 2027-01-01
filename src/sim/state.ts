import { EVENTS, KINDS, SEASON, SKY, WEEK, eventOn, type Kind, type Sky } from './catalog.ts';
import type { Build, Lift, Run } from './layout.ts';
import { Rng, mix } from './rng.ts';
import { clamp } from './terrain.ts';

/** One person who has skied here. `s` seeds their face, name and clothes. `sk` is skill from 0 to 4, `lo` how fond they are of the hill from 0 to 1, `v` how often they have come. */
export interface Person {
  s: number;
  k: number;
  sk: number;
  lo: number;
  v: number;
}
export interface Wx {
  sky: Sky;
  temp: number;
  wind: number;
  snow: number;
}
export interface Guess extends Wx {
  sure: number;
  right?: boolean;
}
export type SnowOrder = 'hand' | 'thin' | 'cold' | 'deep';
export type GroomOrder = 'hand' | 'busy' | 'easy' | 'steep' | 'worn';
export type FareOrder = 'hand' | 'fair' | 'dear' | 'cheap';
export interface Orders {
  snow: SnowOrder;
  wait: boolean;
  groom: GroomOrder;
  leave: boolean;
  fare: FareOrder;
  wind: 'safe' | 'brave';
}
export interface Totals {
  guests: number;
  days: number;
  joy: number;
  runs: number;
  falls: number;
  cups: number;
  meals: number;
  lessons: number;
  money: number;
  trees: number;
  guns: number;
  storms: number;
  races: number;
  rides: number;
  saved: number;
  tapped: number;
  best: number;
  bestDay: number;
  night: number;
  grew: number;
}
export interface Report {
  day: number;
  season: number;
  guests: number;
  joy: number;
  hearts: number;
  tickets: number;
  food: number;
  other: number;
  wages: number;
  power: number;
  snow: number;
  net: number;
  good: [string, number][];
  bad: [string, number][];
  tip: string;
  tipGo?: string;
  mix: number[];
  grew: number;
  newcomers: number;
  falls: number;
  level: number;
  opened: string[];
  notes: string[];
  wx: Wx;
  price: number;
  rides: number;
  queue: number;
  busiest: string;
  turned: number;
  night: boolean;
}
export interface HillState {
  peak: number;
  name: string;
  seed: number;
  parts: number;
  cash: number;
  debt: number;
  day: number;
  season: number;
  days: number;
  summer: boolean;
  hearts: number;
  level: number;
  runs: Run[];
  lifts: Lift[];
  builds: Build[];
  next: number;
  pool: Person[];
  price: number;
  snow: number[];
  groom: number[];
  shut: number[];
  week: string;
  weekPast: string[];
  orders: Orders;
  crew: string[];
  course: number;
  torch: number;
  cover: number;
  opts: Record<string, string>;
  totals: Totals;
  last: Report | null;
  history: { g: number; n: number; j: number }[];
  flags: Record<string, number>;
  done: string[];
  goals: string[];
  stars: number;
}
export const zero = (): Totals => ({
  guests: 0,
  days: 0,
  joy: 0,
  runs: 0,
  falls: 0,
  cups: 0,
  meals: 0,
  lessons: 0,
  money: 0,
  trees: 0,
  guns: 0,
  storms: 0,
  races: 0,
  rides: 0,
  saved: 0,
  tapped: 0,
  best: 0,
  bestDay: 0,
  night: 0,
  grew: 0,
});

/** Everything that bends the rules: the peak's own nature, lasting perks, the crew and the week. All start at 1 or 0. */
export interface Mods {
  temp: number;
  snowfall: number;
  wind: number;
  sun: number;
  build: number;
  lift: number;
  run: number;
  trees: number;
  guns: number;
  wages: number;
  fare: number;
  reach: number;
  love: number;
  learn: number;
  food: number;
  queue: number;
  groom: number;
  sure: number;
  warm: number;
  hearts: number;
  speed: number;
  falls: number;
  draw: Partial<Record<Kind, number>>;
  noSnow?: boolean;
  noTrees?: number;
  dark?: boolean;
  baseLots?: number;
  boats?: boolean;
  lodge?: boolean;
  bell?: boolean;
  start: number;
  crowdCap: number;
}
export const plain = (): Mods => ({
  temp: 0,
  snowfall: 1,
  wind: 0,
  sun: 0,
  build: 1,
  lift: 1,
  run: 1,
  trees: 1,
  guns: 1,
  wages: 1,
  fare: 1,
  reach: 1,
  love: 1,
  learn: 1,
  food: 1,
  queue: 1,
  groom: 0,
  sure: 0,
  warm: 1,
  hearts: 1,
  speed: 1,
  falls: 1,
  draw: {},
  start: 0,
  crowdCap: 1,
});

const CLIMATE: Record<string, { temp: number; w: Partial<Record<Sky, number>> }> = {
  open: { temp: -3, w: { clear: 3, cloud: 3, snow: 3, storm: 0.6, wind: 1, cold: 1, fog: 1, thaw: 1.4 } },
  crush: { temp: -4, w: { clear: 4, cloud: 3, snow: 2, storm: 0.7, wind: 1.2, cold: 1.4, fog: 0.8, thaw: 1 } },
  deep: { temp: -9, w: { clear: 2.4, cloud: 1.5, snow: 3.2, storm: 2.6, wind: 1.5, cold: 2.6, fog: 0.6, thaw: 0.3 } },
  race: { temp: -7, w: { clear: 4, cloud: 2, snow: 1.2, wind: 1, cold: 1.5 } },
  night: { temp: -6, w: { clear: 3.4, cloud: 2, snow: 2.2, storm: 1, wind: 1, cold: 1.6, fog: 0.8, thaw: 0.7 } },
  parade: { temp: -3, w: { clear: 4, cloud: 2, snow: 1.5 } },
  slush: { temp: 1.5, w: { clear: 4.4, cloud: 2, snow: 1.3, storm: 0.6, wind: 1, fog: 0.7, thaw: 3 } },
  party: { temp: 4, w: { clear: 5, cloud: 2, thaw: 2 } },
};
const settle = (sky: Sky, temp: number, r: Rng, m: Mods): Wx => {
  let t = temp,
    wind = r.range(0.5, 3.5),
    snow = 0;
  if (sky === 'storm') {
    wind = r.range(5.4, 8.6);
    snow = r.range(20, 46);
    t = Math.min(t, -2);
  }
  if (sky === 'snow') {
    snow = r.range(6, 17);
    wind += 1;
    t = Math.min(t, -0.5);
  }
  if (sky === 'wind') wind = r.range(5.4, 8.8);
  if (sky === 'cold') t -= r.range(6, 11);
  if (sky === 'thaw') t = Math.max(t + r.range(5, 9), 2.5);
  return {
    sky,
    temp: Math.round(t),
    wind: Math.round(clamp(wind + m.wind, 0, 10) * 10) / 10,
    snow: Math.round(m.noSnow ? 0 : snow * m.snowfall),
  };
};
/** The real weather of a whole season, fixed the moment the season begins. The player only ever sees a guess at it. */
export function seasonWeather(seed: number, season: number, m: Mods, first = false): Wx[] {
  const r = new Rng(mix(seed, season, 501)),
    out: Wx[] = [];
  let drift = 0,
    dry = 0;
  for (let d = 1; d <= SEASON; d++) {
    const c = CLIMATE[eventOn(d).id],
      keys = Object.keys(c.w) as Sky[],
      w = keys.map(
        (k) =>
          (c.w[k] ?? 0) *
          (dry > 3 && (k === 'snow' || k === 'storm') ? 3 : 1) *
          (d > 1 && out[d - 2].sky === k ? 0.45 : 1) *
          (m.noSnow && (k === 'snow' || k === 'storm') ? 0.35 : 1),
      );
    drift = drift * 0.6 + r.bell() * 2.4;
    const wx = settle(keys[r.weighted(w)], c.temp + drift + m.temp, r, m);
    dry = wx.snow > 0 ? 0 : dry + 1;
    out.push(wx);
  }
  if (first) {
    // The very first days teach one thing at a time.
    out[0] = { sky: 'clear', temp: -4, wind: 1, snow: 0 };
    out[1] = { sky: 'cloud', temp: -5, wind: 2, snow: 0 };
    out[2] = { sky: 'snow', temp: -6, wind: 2, snow: 14 };
    out[3] = { sky: 'clear', temp: -7, wind: 1, snow: 0 };
    out[6] = { sky: 'thaw', temp: 4, wind: 2, snow: 0 };
  }
  return out;
}
const NEAR: Record<Sky, Sky[]> = {
  clear: ['cloud', 'cold', 'wind'],
  cloud: ['clear', 'snow', 'fog'],
  snow: ['cloud', 'storm', 'thaw'],
  storm: ['snow', 'wind', 'cloud'],
  wind: ['storm', 'clear', 'cloud'],
  cold: ['clear', 'cloud', 'snow'],
  fog: ['cloud', 'thaw'],
  thaw: ['cloud', 'clear', 'snow'],
};
/** What the forecast says about a day, `ahead` days early. When it says it is 70 percent sure, it is right 70 times in 100. */
export function forecast(
  truth: Wx,
  seed: number,
  season: number,
  day: number,
  ahead: number,
  eye: number,
  m: Mods,
): Guess {
  const r = new Rng(mix(seed, season, day, ahead, 77)),
    sure = clamp(0.66 + eye + m.sure - (ahead - 1) * 0.13 + r.range(-0.1, 0.1), 0.35, 0.96),
    right = r.next() < sure;
  if (right)
    return {
      ...truth,
      temp: truth.temp + Math.round(r.range(-1.4, 1.4)),
      snow: truth.snow ? Math.max(2, Math.round(truth.snow * r.range(0.75, 1.25))) : 0,
      sure: Math.round(sure * 20) / 20,
      right,
    };
  const sky = r.pick(NEAR[truth.sky].filter((k) => !m.noSnow || (k !== 'snow' && k !== 'storm'))),
    g = settle(sky, truth.temp + r.range(-2, 2), r, m);
  return { ...g, sure: Math.round(sure * 20) / 20, right };
}
export const weekend = (day: number): boolean => day % 7 === 6 || day % 7 === 0;
/** How keen each kind of person is to come out, given the day and the sky. */
export function pull(k: Kind, day: number, wx: Wx, week: string, weekPast: string[], m: Mods): number {
  const e = eventOn(day).id,
    sky: Record<Sky, number> = {
      clear: 1.25,
      cloud: 1,
      snow: 0.92,
      storm: 0.45,
      wind: 0.8,
      cold: 0.72,
      fog: 0.62,
      thaw: 0.7,
    };
  let p = sky[wx.sky];
  if (k === 'powder') p = wx.sky === 'storm' ? 1.5 : wx.sky === 'snow' ? 1.6 : 0.62;
  if (k === 'veteran') p = p * 0.6 + 0.4;
  if (k === 'sightseer') p = wx.sky === 'clear' ? 1.6 : wx.sky === 'cloud' ? 0.8 : 0.25;
  if (k === 'racer') p = wx.sky === 'cold' ? 1.15 : wx.snow > 10 ? 0.5 : p;
  if (k === 'park') p = p * 0.7 + 0.35;
  const by: Partial<Record<string, Partial<Record<Kind | 'all', number>>>> = {
    open: { all: 0.8 },
    crush: { all: 1.35, family: 2.3, learner: 1.7, racer: 0.8, powder: 0.7 },
    deep: { all: 0.95, powder: 1.5, family: 0.8 },
    race: { all: 1.1, racer: 3, veteran: 1.4 },
    night: { all: 0.95, park: 1.6 },
    parade: { all: 1.35, family: 1.6, sightseer: 1.6, veteran: 1.5 },
    slush: { all: 0.92, park: 1.3, cruiser: 1.2, sightseer: 1.3, racer: 0.55, powder: 0.5 },
    party: { all: 1.7, park: 2, veteran: 2 },
  };
  p *= by[e]?.[k] ?? by[e]?.all ?? 1;
  if (weekend(day)) p *= 1.3;
  const w = WEEK[week]?.draw[k];
  if (w) {
    const n = weekPast.length,
      again = n > 1 && weekPast[n - 2] === week ? (weekPast[n - 3] === week ? 0.2 : 0.5) : 1;
    p *= w > 1 ? 1 + (w - 1) * again : w;
  }
  return p * (m.draw[k] ?? 1);
}
export { EVENTS, SKY, KINDS };
