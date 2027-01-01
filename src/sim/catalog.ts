/** Everything that can be built, met or chosen, with its numbers and its words. */
export type Kind = 'learner' | 'family' | 'cruiser' | 'racer' | 'powder' | 'park' | 'veteran' | 'sightseer';
export const KINDS: Kind[] = ['learner', 'family', 'cruiser', 'racer', 'powder', 'park', 'veteran', 'sightseer'];
export interface KindInfo {
  name: string;
  many: string;
  line: string;
  skill: [number, number];
  purse: number;
  eats: number;
  chill: number;
  fuss: number;
  pace: number;
  likes: { smooth: number; fresh: number; bumps: number; view: number; crowd: number };
  group: number;
  color: string;
}
/** `fuss` is how much queues and price sting. `likes` weigh what a run is like: smooth, fresh snow, bumps, the view, and being crowded (always a cost). */
export const KIND: Record<Kind, KindInfo> = {
  learner: {
    name: 'Beginner',
    many: 'Beginners',
    line: 'Wants a short, smooth, easy run and somewhere warm to sit down.',
    skill: [0, 0.7],
    purse: 0.85,
    eats: 1,
    chill: 1.35,
    fuss: 0.9,
    pace: 62,
    likes: { smooth: 1.2, fresh: -0.7, bumps: -1.6, view: 0.2, crowd: 1.2 },
    group: 1,
    color: '#e9a23b',
  },
  family: {
    name: 'Family',
    many: 'Families',
    line: 'Comes as a pack. Wants wide easy runs, short queues and plenty to eat.',
    skill: [0.4, 1.3],
    purse: 1.1,
    eats: 1.7,
    chill: 1.2,
    fuss: 1.25,
    pace: 76,
    likes: { smooth: 1, fresh: -0.2, bumps: -1.2, view: 0.4, crowd: 1.1 },
    group: 3,
    color: '#d85c7b',
  },
  cruiser: {
    name: 'Rambler',
    many: 'Ramblers',
    line: 'Likes long smooth runs, a good view and an unhurried lunch.',
    skill: [1, 2.1],
    purse: 1.3,
    eats: 1.5,
    chill: 1,
    fuss: 0.8,
    pace: 98,
    likes: { smooth: 1.1, fresh: 0.2, bumps: -0.8, view: 1.1, crowd: 0.8 },
    group: 2,
    color: '#3f8fb5',
  },
  racer: {
    name: 'Racer',
    many: 'Racers',
    line: 'Wants it steep, firm and freshly smoothed. Hates waiting.',
    skill: [2, 3.3],
    purse: 1.15,
    eats: 0.6,
    chill: 0.6,
    fuss: 1.35,
    pace: 144,
    likes: { smooth: 1.5, fresh: -0.4, bumps: -0.9, view: 0, crowd: 1.6 },
    group: 1,
    color: '#d5453b',
  },
  powder: {
    name: 'Powder hound',
    many: 'Powder hounds',
    line: 'Turns up after a storm and leaves when the fresh snow is gone.',
    skill: [1.8, 3.4],
    purse: 1.35,
    eats: 0.8,
    chill: 0.6,
    fuss: 0.7,
    pace: 116,
    likes: { smooth: -0.9, fresh: 2.4, bumps: 0.3, view: 0.6, crowd: 1 },
    group: 1,
    color: '#6b63c9',
  },
  park: {
    name: 'Park kid',
    many: 'Park kids',
    line: 'Came to jump off things. Cheap snacks and late nights help.',
    skill: [1.1, 2.6],
    purse: 0.75,
    eats: 1.2,
    chill: 0.7,
    fuss: 1,
    pace: 104,
    likes: { smooth: 0.4, fresh: 0.3, bumps: 0.5, view: 0, crowd: 0.5 },
    group: 2,
    color: '#4ba65c',
  },
  veteran: {
    name: 'Old hand',
    many: 'Old hands',
    line: 'Has skied here since before you. Loves bumps, notices everything, tells everyone.',
    skill: [2, 3.2],
    purse: 0.8,
    eats: 1.1,
    chill: 0.8,
    fuss: 0.8,
    pace: 118,
    likes: { smooth: 0.2, fresh: 0.8, bumps: 1.2, view: 0.6, crowd: 1 },
    group: 1,
    color: '#8a6a4f',
  },
  sightseer: {
    name: 'Sightseer',
    many: 'Sightseers',
    line: 'No skis at all. Rides up in a cabin, looks, eats cake, rides down.',
    skill: [0, 0],
    purse: 1.5,
    eats: 2.2,
    chill: 1.2,
    fuss: 0.7,
    pace: 34,
    likes: { smooth: 0, fresh: 0, bumps: 0, view: 2, crowd: 0.4 },
    group: 2,
    color: '#c27db0',
  },
};
export const GRADES = ['Easy', 'Middling', 'Hard', 'Fierce'] as const;
export const GRADE_AT = [0.27, 0.43, 0.66, 0.95];
/** Steepness of the ground as a skier feels it: 0 to 1 is easy, 1 to 2 middling, 2 to 3 hard, above 3 fierce. */
export function gradeOf(slope: number): number {
  let a = 0;
  for (let i = 0; i < 4; i++) {
    const b = GRADE_AT[i];
    if (slope < b) return i + (slope - a) / (b - a);
    a = b;
  }
  return Math.min(4.4, 4 + (slope - a));
}

export type LiftKind = 'rope' | 'carpet' | 'tbar' | 'double' | 'quad' | 'six' | 'gondola' | 'tram';
export interface LiftInfo {
  name: string;
  line: string;
  cost: number;
  per: number;
  run: number;
  speed: number;
  seats: number;
  gap: number;
  comfort: number;
  wind: number;
  max: number;
  min: number;
  foot?: boolean;
  walk?: boolean;
  crew: number;
  skill: number;
}
/** `gap` is seconds between carriers. `wind` is the strongest wind, 0 to 10, it can run in. `foot` carries people without skis and brings them down again. `skill` is what it takes to ride without a tumble. */
export const LIFTS: Record<LiftKind, LiftInfo> = {
  rope: {
    name: 'Rope tow',
    line: 'Hold on tight. Slow, cheap, and hard on the mittens.',
    cost: 240,
    per: 0.45,
    run: 12,
    speed: 62,
    seats: 1,
    gap: 0.62,
    comfort: -0.7,
    wind: 9,
    max: 430,
    min: 90,
    crew: 1,
    skill: 0,
  },
  carpet: {
    name: 'Snow carpet',
    line: 'A moving belt with a roof. Beginners love it, but it cannot go far.',
    cost: 620,
    per: 1.1,
    run: 18,
    speed: 52,
    seats: 1,
    gap: 0.55,
    comfort: 0.7,
    wind: 10,
    max: 280,
    min: 70,
    crew: 1,
    skill: 0,
  },
  tbar: {
    name: 'T-bar',
    line: 'Drags two at a time and laughs at the wind. Boarders and beginners fall off.',
    cost: 1150,
    per: 1.7,
    run: 30,
    speed: 92,
    seats: 2,
    gap: 1.15,
    comfort: -0.4,
    wind: 9,
    max: 760,
    min: 140,
    crew: 1,
    skill: 1,
  },
  double: {
    name: 'Two-seat chair',
    line: 'A proper chairlift. Not quick, but you can chat.',
    cost: 2600,
    per: 4.2,
    run: 60,
    speed: 84,
    seats: 2,
    gap: 1.05,
    comfort: 0.1,
    wind: 6,
    max: 900,
    min: 160,
    crew: 2,
    skill: 0.4,
  },
  quad: {
    name: 'Four-seat chair',
    line: 'Twice the seats, and it shrugs off a busy morning.',
    cost: 10500,
    per: 13,
    run: 150,
    speed: 94,
    seats: 4,
    gap: 1.2,
    comfort: 0.25,
    wind: 6,
    max: 1000,
    min: 180,
    crew: 2,
    skill: 0.4,
  },
  six: {
    name: 'Bubble express',
    line: 'Six seats, a windshield and real speed. Dislikes a gale.',
    cost: 36000,
    per: 36,
    run: 380,
    speed: 150,
    seats: 6,
    gap: 1.35,
    comfort: 0.8,
    wind: 5,
    max: 1200,
    min: 240,
    crew: 3,
    skill: 0.4,
  },
  gondola: {
    name: 'Gondola',
    line: 'Warm cabins, up and down. Sightseers ride it for the cake at the top.',
    cost: 78000,
    per: 62,
    run: 700,
    speed: 135,
    seats: 8,
    gap: 1.6,
    comfort: 1.3,
    wind: 5,
    max: 1700,
    min: 320,
    foot: true,
    crew: 4,
    skill: 0,
  },
  tram: {
    name: 'Summit tram',
    line: 'Two great cabins on one long cable. Leaps over anything, waits for calm air.',
    cost: 150000,
    per: 85,
    run: 1100,
    speed: 205,
    seats: 40,
    gap: 9,
    comfort: 1,
    wind: 4,
    max: 2600,
    min: 500,
    foot: true,
    crew: 4,
    skill: 0,
  },
};
export const LIFT_KINDS = Object.keys(LIFTS) as LiftKind[];

export type BuildKind =
  | 'cocoa'
  | 'rental'
  | 'school'
  | 'patrol'
  | 'waffle'
  | 'garage'
  | 'pump'
  | 'lodge'
  | 'mast'
  | 'park'
  | 'fire'
  | 'race'
  | 'lamps'
  | 'wax'
  | 'garden'
  | 'inn'
  | 'view'
  | 'band'
  | 'bus'
  | 'sauna';
export interface BuildInfo {
  name: string;
  line: string;
  cost: number;
  run: number;
  size: number;
  where: 'base' | 'hill' | 'any';
  max?: number;
  serve?: number;
  ask?: string;
  opts: { id: string; name: string; line: string }[];
  up: [string, string];
}
export const BUILDS: Record<BuildKind, BuildInfo> = {
  cocoa: {
    name: 'Cocoa shack',
    line: 'Warms cold hands and sells a cup.',
    cost: 160,
    run: 6,
    size: 38,
    where: 'any',
    serve: 3,
    ask: 'How do you make it?',
    opts: [
      { id: 'thin', name: 'Thin', line: 'Cheap to make. Nobody writes home.' },
      { id: 'good', name: 'Proper', line: 'Fair price, fair cup.' },
      { id: 'rich', name: 'The works', line: 'Cream and marshmallows. Dear to make, long remembered.' },
    ],
    up: ['A second hatch: serves twice as many.', 'A porch with a stove: warms people twice as fast.'],
  },
  rental: {
    name: 'Boot room',
    line: 'Lends skis and boots to people who arrive without.',
    cost: 340,
    run: 10,
    size: 50,
    where: 'base',
    max: 2,
    serve: 4,
    ask: 'What is on the racks?',
    opts: [
      { id: 'soft', name: 'Soft and safe', line: 'Beginners fall less.' },
      { id: 'lively', name: 'Lively', line: 'People improve faster, and fall more on the way.' },
      { id: 'fancy', name: 'This year’s best', line: 'Dear, and good skiers want it.' },
    ],
    up: ['More racks: serves twice as many.', 'Boot warmers: everyone starts the day cosy.'],
  },
  school: {
    name: 'Ski school',
    line: 'Lessons turn beginners into regulars.',
    cost: 520,
    run: 25,
    size: 55,
    where: 'base',
    max: 2,
    serve: 6,
    ask: 'Who gets the lessons?',
    opts: [
      { id: 'first', name: 'First steps', line: 'For people who cannot stop yet.' },
      { id: 'turns', name: 'Better turns', line: 'Easy skiers learn to like middling runs.' },
      { id: 'steep', name: 'Steep and deep', line: 'Good skiers get ready for the top.' },
    ],
    up: ['Twice the pupils.', 'Three times the pupils, and they learn faster.'],
  },
  patrol: {
    name: 'Patrol hut',
    line: 'Gets people back on their skis, and decides when a snowy run is safe to open.',
    cost: 620,
    run: 25,
    size: 48,
    where: 'any',
    max: 4,
    ask: 'How careful are they?',
    opts: [
      { id: 'slow', name: 'Careful', line: 'Shuts a loaded slope all morning. Nobody grumbles about safety.' },
      { id: 'bold', name: 'Brisk', line: 'Opens loaded slopes early, but smooths out less fresh snow to do it.' },
    ],
    up: ['A sled: help arrives twice as fast.', 'A good dog: people cheer up when patrol arrives.'],
  },
  waffle: {
    name: 'Waffle hut',
    line: 'You can smell it from the lift. Best halfway up, where people are hungry.',
    cost: 850,
    run: 14,
    size: 42,
    where: 'any',
    serve: 3,
    ask: 'What goes on top this week?',
    opts: [
      { id: 'sugar', name: 'Butter and sugar', line: 'Everyone likes it. Nobody travels for it.' },
      { id: 'berry', name: 'Hot berries', line: 'Families and ramblers. Best on cold days.' },
      { id: 'cheese', name: 'Brown cheese', line: 'Old hands and powder hounds swear by it.' },
    ],
    up: ['A second iron: serves twice as many.', 'Window seats: people stay, rest and spend.'],
  },
  garage: {
    name: 'Groomer shed',
    line: 'The crew smooths runs overnight. A bigger shed smooths more of them.',
    cost: 700,
    run: 25,
    size: 65,
    where: 'any',
    max: 1,
    ask: 'What finish?',
    opts: [
      { id: 'silk', name: 'Silky', line: 'Soft corduroy. Families and ramblers sigh.' },
      { id: 'firm', name: 'Race firm', line: 'Hard and fast. Racers grin, beginners slide.' },
      { id: 'roll', name: 'Little rollers', line: 'Bumps shaped for fun. Kids and boarders want another go.' },
    ],
    up: ['A second machine.', 'A winch machine that can climb anything.'],
  },
  pump: {
    name: 'Pump house',
    line: 'Feeds the snow guns. Needs a cold night.',
    cost: 820,
    run: 15,
    size: 55,
    where: 'base',
    max: 1,
    ask: 'What kind of snow?',
    opts: [
      { id: 'wet', name: 'Heavy and wet', line: 'Builds a deep base fast, and freezes hard.' },
      { id: 'dry', name: 'Light and dry', line: 'Lovely to ski. Slower to build, and wants real cold.' },
    ],
    up: ['Twice the water.', 'Works two degrees warmer, with three times the water.'],
  },
  lodge: {
    name: 'Lodge',
    line: 'A big warm room with a kitchen. People stay all day if there is a fire.',
    cost: 7200,
    run: 60,
    size: 92,
    where: 'any',
    max: 4,
    serve: 12,
    ask: 'What is for lunch?',
    opts: [
      { id: 'soup', name: 'Soup and bread', line: 'Quick and cheap. Queues move.' },
      { id: 'stew', name: 'Mountain stew', line: 'Slower, warmer, worth more.' },
      { id: 'feast', name: 'Three courses', line: 'Ramblers linger and pay. Everyone else goes elsewhere.' },
    ],
    up: ['A sun terrace: twice the tables.', 'A great hall with a fire you can see from outside.'],
  },
  mast: {
    name: 'Weather mast',
    line: 'Reads the sky. The forecast becomes surer.',
    cost: 1900,
    run: 8,
    size: 30,
    where: 'any',
    max: 1,
    ask: 'What should it watch?',
    opts: [
      { id: 'near', name: 'Tomorrow', line: 'Much surer about the next day.' },
      { id: 'far', name: 'The week', line: 'Sees two days further, a little less surely.' },
    ],
    up: ['Sharper dials: surer still.', 'A person who has watched this sky for forty years.'],
  },
  park: {
    name: 'Park workshop',
    line: 'Builds jumps and rails on one run you choose. Park kids come from miles away.',
    cost: 14000,
    run: 40,
    size: 58,
    where: 'any',
    max: 1,
    ask: 'How big?',
    opts: [
      { id: 'small', name: 'Friendly', line: 'Small jumps. Families try them too.' },
      { id: 'big', name: 'Enormous', line: 'Only for people who know how. Everyone else watches.' },
    ],
    up: ['More features, shorter queues.', 'A line worth filming.'],
  },
  fire: {
    name: 'Fire pit',
    line: 'Benches, blankets and sparks. Warms whoever stops.',
    cost: 380,
    run: 5,
    size: 32,
    where: 'any',
    serve: 8,
    ask: 'What sort of evening?',
    opts: [
      { id: 'quiet', name: 'Quiet', line: 'Old hands and ramblers settle in.' },
      { id: 'songs', name: 'Songs', line: 'Families and park kids join in.' },
    ],
    up: ['More benches.', 'Baked apples on sticks.'],
  },
  race: {
    name: 'Start hut',
    line: 'A gate, a clock and a bell. Racers train here, and race day pays far more.',
    cost: 4800,
    run: 45,
    size: 42,
    where: 'hill',
    max: 1,
    ask: 'Who may race?',
    opts: [
      { id: 'open', name: 'Anyone', line: 'Silly hats welcome. A big crowd and small prizes.' },
      { id: 'club', name: 'The club', line: 'Fair racing. Fair money.' },
      { id: 'cup', name: 'The cup', line: 'The best come, if the course is firm. If it is not, they say so.' },
    ],
    up: ['A covered stand for the crowd.', 'A photo finish.'],
  },
  lamps: {
    name: 'Lamp shed',
    line: 'Lets you light a run, and ski after dark.',
    cost: 9500,
    run: 30,
    size: 50,
    where: 'base',
    max: 1,
    ask: 'Which nights?',
    opts: [
      { id: 'weekend', name: 'Fridays and Saturdays', line: 'Two good nights a week.' },
      { id: 'every', name: 'Every night', line: 'More people and more wages. Runs get less rest.' },
      { id: 'never', name: 'Not this week', line: 'The lamps stay off, and it costs nothing.' },
    ],
    up: ['Brighter lamps: people feel safer.', 'Coloured lamps. Pointless, and worth it.'],
  },
  wax: {
    name: 'Wax bench',
    line: 'Quick skis are happy skis, if the wax suits the day.',
    cost: 2600,
    run: 12,
    size: 38,
    where: 'base',
    max: 1,
    ask: 'Which wax tomorrow?',
    opts: [
      { id: 'cold', name: 'Blue, for cold', line: 'Best below minus six.' },
      { id: 'warm', name: 'Red, for warm', line: 'Best above minus two.' },
      { id: 'any', name: 'The all-rounder', line: 'Never wrong, never quite right.' },
    ],
    up: ['A second bench.', 'Secret recipe: works on a wider range.'],
  },
  garden: {
    name: 'Snow garden',
    line: 'Sledges and snowmen for the smallest. Parents get a morning off.',
    cost: 2900,
    run: 25,
    size: 58,
    where: 'base',
    max: 1,
    serve: 8,
    ask: 'What do they do?',
    opts: [
      { id: 'sledge', name: 'Sledges', line: 'Loud and joyful. Tired children leave early.' },
      { id: 'snowman', name: 'Snowmen', line: 'Calmer. Families stay to the end.' },
    ],
    up: ['Room for twice as many.', 'A tiny ski lift of its own.'],
  },
  inn: {
    name: 'Mountain inn',
    line: 'Guests who sleep here are first on the lift, and stay for days.',
    cost: 42000,
    run: 180,
    size: 105,
    where: 'base',
    max: 2,
    ask: 'What sort of inn?',
    opts: [
      { id: 'cosy', name: 'Cosy', line: 'Families and ramblers. Fair rates.' },
      { id: 'bunk', name: 'Bunk beds', line: 'Park kids and powder hounds, packed in.' },
      { id: 'grand', name: 'Grand', line: 'A few guests who pay a lot and complain well.' },
    ],
    up: ['Another floor.', 'A tower room with a view.'],
  },
  view: {
    name: 'Lookout',
    line: 'A railing, a bench and the whole valley. Better the higher it is.',
    cost: 700,
    run: 3,
    size: 32,
    where: 'hill',
    serve: 10,
    ask: 'What is there?',
    opts: [
      { id: 'scope', name: 'A telescope', line: 'A coin a look.' },
      { id: 'frame', name: 'A picture frame', line: 'Everyone takes a photo, and friends ask where that is.' },
    ],
    up: ['A bigger deck.', 'A glass floor. Some people crawl.'],
  },
  band: {
    name: 'Bandstand',
    line: 'Music carries up the hill. What you play decides who turns up.',
    cost: 11000,
    run: 70,
    size: 58,
    where: 'base',
    max: 1,
    ask: 'What do they play?',
    opts: [
      { id: 'brass', name: 'Brass', line: 'Families and old hands.' },
      { id: 'fiddle', name: 'Fiddles', line: 'Ramblers and sightseers.' },
      { id: 'loud', name: 'Something loud', line: 'Park kids and powder hounds.' },
    ],
    up: ['A better roof: heard from the second lift.', 'A famous band, now and then.'],
  },
  bus: {
    name: 'Bus stop',
    line: 'Brings people who have no car. You choose where it goes.',
    cost: 3600,
    run: 30,
    size: 42,
    where: 'base',
    max: 1,
    ask: 'Where does it go?',
    opts: [
      { id: 'town', name: 'The town', line: 'A few of everyone.' },
      { id: 'school', name: 'The schools', line: 'Beginners and park kids, with pocket money.' },
      { id: 'station', name: 'The station', line: 'Ramblers and sightseers from far away.' },
    ],
    up: ['A second bus.', 'A night bus: people stay late.'],
  },
  sauna: {
    name: 'Sauna',
    line: 'Tired legs come out new. People ski more the next day.',
    cost: 38000,
    run: 60,
    size: 50,
    where: 'base',
    max: 1,
    serve: 10,
    ask: 'How hot?',
    opts: [
      { id: 'warm', name: 'Pleasant', line: 'Everyone comes out smiling.' },
      { id: 'hot', name: 'Ferocious', line: 'Old hands and racers only. They swear by it.' },
    ],
    up: ['A plunge pool.', 'A window facing the mountain.'],
  },
};
export const BUILD_KINDS = Object.keys(BUILDS) as BuildKind[];

export type Sky = 'clear' | 'cloud' | 'snow' | 'storm' | 'wind' | 'cold' | 'fog' | 'thaw';
export const SKY: Record<Sky, { name: string; line: string; gloom: number }> = {
  clear: { name: 'Clear', line: 'Blue sky. People come out.', gloom: 0 },
  cloud: { name: 'Cloudy', line: 'Grey and still.', gloom: 0.45 },
  snow: { name: 'Snow', line: 'Steady snowfall.', gloom: 0.65 },
  storm: { name: 'Storm', line: 'Heavy snow and wind. Chairs may stop, and loaded slopes may shut.', gloom: 0.95 },
  wind: { name: 'Windy', line: 'Clear, but the high lifts may stop.', gloom: 0.2 },
  cold: { name: 'Bitter cold', line: 'Perfect for making snow. People need to warm up often.', gloom: 0.05 },
  fog: { name: 'Fog', line: 'Nobody can see the view.', gloom: 0.8 },
  thaw: { name: 'Thaw', line: 'Warm and wet. Snow melts, and freezes to ice overnight.', gloom: 0.3 },
};

export interface Week {
  id: string;
  name: string;
  line: string;
  needs: string;
  draw: Partial<Record<Kind, number>>;
  price?: number;
  snow?: number;
  groom?: number;
  rest?: number;
  love?: number;
  from?: number;
}
/** What the hill is about this week. Asking the same crowd twice running works less well: they have only just been. */
export const WEEKS: Week[] = [
  {
    id: 'family',
    name: 'Call the families',
    line: 'Posters at the school gate.',
    needs: 'Easy runs, food, short queues',
    draw: { family: 1.9, learner: 1.4 },
  },
  {
    id: 'learn',
    name: 'Learn to ski week',
    line: 'Half-price lessons for anyone brave enough.',
    needs: 'Ski school, boot room, gentle snow',
    draw: { learner: 2.4 },
    love: 0.25,
  },
  {
    id: 'local',
    name: 'Locals’ week',
    line: 'Cheap tickets for the valley. Little money now, more friends later.',
    needs: 'Nothing much',
    draw: { veteran: 1.7, family: 1.3, cruiser: 1.2 },
    price: 0.72,
    love: 0.6,
  },
  {
    id: 'rest',
    name: 'Rest the hill',
    line: 'No posters. Fewer people, and the snow recovers.',
    needs: 'Tired runs, or a big week coming',
    draw: {
      learner: 0.6,
      family: 0.55,
      cruiser: 0.65,
      racer: 0.7,
      powder: 0.8,
      park: 0.6,
      veteran: 0.9,
      sightseer: 0.7,
    },
    rest: 0.5,
    groom: 2,
  },
  {
    id: 'powder',
    name: 'Ring the powder list',
    line: 'The moment it snows, they come. If it does not snow, they do not.',
    needs: 'A storm, and steep runs left alone',
    draw: { powder: 2.8, veteran: 1.2 },
    from: 1,
  },
  {
    id: 'race',
    name: 'Race training',
    line: 'Clubs from three valleys, up at dawn.',
    needs: 'Hard runs, smoothed every night',
    draw: { racer: 2.7 },
    from: 1,
  },
  {
    id: 'long',
    name: 'The long lunch',
    line: 'Ramblers and sightseers, with time and money.',
    needs: 'Views, clear sky, a lodge up high',
    draw: { cruiser: 2, sightseer: 2 },
    from: 1,
  },
  {
    id: 'jam',
    name: 'Park jam',
    line: 'Loud, late and hungry.',
    needs: 'A park, cheap waffles',
    draw: { park: 2.7 },
    from: 2,
  },
  {
    id: 'guns',
    name: 'Big push on snow',
    line: 'All hands to the guns. Making snow costs half.',
    needs: 'Cold nights and thin runs',
    draw: {},
    snow: 0.5,
  },
];
export const WEEK = Object.fromEntries(WEEKS.map((w) => [w.id, w])) as Record<string, Week>;

/** The shape of every season, by day. */
export const SEASON = 24;
export type EventId = 'open' | 'crush' | 'deep' | 'race' | 'night' | 'parade' | 'slush' | 'party';
export const EVENTS: { id: EventId; from: number; to: number; name: string; line: string }[] = [
  {
    id: 'open',
    from: 1,
    to: 4,
    name: 'Thin start',
    line: 'Little snow and few people. Make a base, or wait for a storm.',
  },
  {
    id: 'crush',
    from: 5,
    to: 8,
    name: 'Holiday crush',
    line: 'Everyone comes at once, mostly families. Queues and thin snow cost you friends.',
  },
  {
    id: 'deep',
    from: 9,
    to: 13,
    name: 'Deep midwinter',
    line: 'Storms and bitter cold. Powder hounds are listening for the phone.',
  },
  { id: 'race', from: 14, to: 14, name: 'Race day', line: 'Pick a course and get it firm.' },
  { id: 'night', from: 15, to: 17, name: 'Lamplight week', line: 'Early dark and a full moon. Lit runs draw a crowd.' },
  {
    id: 'parade',
    from: 18,
    to: 18,
    name: 'Torchlight parade',
    line: 'Pick a run. After dark, everyone skis down it carrying fire.',
  },
  {
    id: 'slush',
    from: 19,
    to: 23,
    name: 'Spring slush',
    line: 'Warm sun, soft snow, short sleeves. Keep the sunny runs alive.',
  },
  {
    id: 'party',
    from: 24,
    to: 24,
    name: 'Closing party',
    line: 'The last day. Silly hats, wet skis, everyone welcome.',
  },
];
export const eventOn = (day: number): (typeof EVENTS)[number] =>
  EVENTS.find((e) => day >= e.from && day <= e.to) ?? EVENTS[EVENTS.length - 1];
