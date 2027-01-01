import type { Game } from './game.ts';
import { TWIST } from './range.ts';
import { Rng, mix } from './rng.ts';

/** Things left on other mountains by whoever was there before. They come to light as a peak gets better known, and stay where they were found. */
export interface Find {
  id: string;
  pic: string;
  name: string;
  text: string;
  cash?: number;
  hearts?: number;
}
export const FINDS: Find[] = [
  {
    id: 'light',
    pic: 'lighthouse',
    name: 'A lighthouse',
    text: 'It was buried to the lamp. The lamp still works. It has been waiting for a ship, and will settle for skiers.',
    hearts: 1.4,
  },
  {
    id: 'boat',
    pic: 'boat',
    name: 'A rowing boat',
    text: 'Under the first big drift, with both its oars. The sea is two days away. There is half a sandwich in it.',
    cash: 0.6,
  },
  {
    id: 'abbey',
    pic: 'abbey',
    name: 'A very small abbey',
    text: 'Room for one monk and his hat. The note on the door says “Back soon”. It is dated 1704.',
    hearts: 1.5,
  },
  {
    id: 'stars',
    pic: 'dome',
    name: 'A stargazer’s dome',
    text: 'Somebody counted the stars from here and wrote every one of them down. They missed two. You have added them.',
    hearts: 1.3,
  },
  {
    id: 'ice',
    pic: 'icearch',
    name: 'An arch of ice',
    text: 'It was not here yesterday. Nobody will admit to anything.',
    hearts: 1.2,
  },
  {
    id: 'gate',
    pic: 'arch',
    name: 'Somebody else’s gate',
    text: 'WELCOME, it says, in very old paint. So somebody had the same idea, long before you.',
    cash: 0.7,
  },
  {
    id: 'hat',
    pic: 'bighat',
    name: 'A very large hat',
    text: 'Too large for anybody you know. It is damp, and it smells of fog.',
    hearts: 1.2,
  },
  {
    id: 'tree',
    pic: 'elder',
    name: 'The oldest tree',
    text: 'There is a swing on it. The tree is six hundred years old. The rope is new.',
    hearts: 1.4,
  },
  {
    id: 'post',
    pic: 'letterbox',
    name: 'A letterbox with no house',
    text: 'You posted a letter to yourself, to see. It came on Tuesday, with corrections.',
    cash: 0.5,
  },
  {
    id: 'tuba',
    pic: 'tuba',
    name: 'Another tuba',
    text: 'It plays the same three notes, a little lower. There must have been a duet.',
    hearts: 1.3,
  },
  {
    id: 'last',
    pic: 'snowman2',
    name: 'A snowman from last year',
    text: 'He stood in a shady corner all summer. He has opinions about this winter.',
    hearts: 1.1,
  },
  {
    id: 'bath',
    pic: 'spring',
    name: 'A warm puddle',
    text: 'Always the heat of a good bath. Somebody has left a duck in it. Somebody always has.',
    hearts: 1.3,
  },
  {
    id: 'star',
    pic: 'star',
    name: 'A fallen star',
    text: 'It is made of tin, and fell off the top of a tree in some village. It must have been quite a tree.',
    cash: 0.6,
  },
  {
    id: 'film',
    pic: 'screen',
    name: 'The highest picture house',
    text: 'Four seats and a sheet. The film is still in it. It is eleven minutes of a goose.',
    hearts: 1.3,
  },
  {
    id: 'street',
    pic: 'lamp',
    name: 'One street lamp',
    text: 'There is no street. It comes on at dusk all the same, and people have begun to meet under it.',
    hearts: 1.2,
  },
  {
    id: 'bench',
    pic: 'oona',
    name: 'A bench facing the wrong way',
    text: 'It looks straight at the rock. You sat down to see why. After a while you did see why.',
    hearts: 1.4,
  },
];
export const FIND = Object.fromEntries(FINDS.map((f) => [f.id, f])) as Record<string, Find>;
/** How well known a peak must be before each thing comes to light. */
export const FIND_AT = [3, 6, 9, 13, 17];
const SPOTS: [number, number][] = [
  [-250, -96],
  [262, -112],
  [-392, -34],
  [398, -52],
  [-120, -196],
];

/** Where the things found on this mountain stand. */
export function foundOn(g: Game): { find: Find; x: number; y: number }[] {
  const s = g.hill.s;
  return FINDS.filter((f) => s.flags[`find:${f.id}`]).map((find) => {
    const [dx, dy] = SPOTS[(s.flags[`find:${find.id}`] - 1) % SPOTS.length];
    return { find, x: 600 + dx, y: g.hill.t.len - 60 + dy };
  });
}
/** The next thing to turn up, if the peak is well enough known. Nothing repeats until everything has been seen. */
export function nextFind(g: Game): Find | null {
  const s = g.hill.s,
    n = FINDS.filter((f) => s.flags[`find:${f.id}`]).length;
  if (!s.peak || n >= FIND_AT.length || s.level < FIND_AT[n]) return null;
  const props = (g.peak?.twists ?? []).map((t) => TWIST[t].prop),
    here = FINDS.filter((f) => !s.flags[`find:${f.id}`] && !props.includes(f.pic)),
    least = Math.min(...here.map((f) => g.save.flags[`found:${f.id}`] ?? 0)),
    f = new Rng(mix(s.seed, n, 71)).pick(here.filter((x) => (g.save.flags[`found:${x.id}`] ?? 0) === least));
  s.flags[`find:${f.id}`] = n + 1;
  g.save.flags[`found:${f.id}`] = least + 1;
  return f;
}
