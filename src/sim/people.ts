import type { Game } from './game.ts';
import type { Kind } from './catalog.ts';
import type { Mods, Report } from './state.ts';

/** What a story step waits for: how far along it is, and how far it must go. */
export type Need = (g: Game, r: Report | null) => [number, number];
export interface Beat {
  ask: string;
  goal: string;
  need: Need;
  then: string;
  gift?: { cash?: number; hearts?: number; flag?: string };
}
export interface Face {
  skin: number;
  hair: number;
  cut: number;
  hat: number;
  color: number;
  coat: number;
  specs?: boolean;
  beard?: number;
  age?: number;
  brow?: number;
  extra?: string;
}
export interface Regular {
  id: string;
  name: string;
  kind: Kind;
  sk: number;
  board?: boolean;
  line: string;
  from: Need;
  face: Face;
  beats: Beat[];
}
const yes = (b: boolean): [number, number] => [b ? 1 : 0, 1];
const lift = (g: Game, k: string) => g.hill.s.lifts.some((l) => l.kind === k),
  has = (g: Game, k: string, lv = 1) => g.hill.s.builds.some((b) => b.kind === k && b.level >= lv),
  high = (g: Game, k: string) => g.hill.s.builds.some((b) => b.kind === k && b.y < g.hill.net.baseY - 20);
const runs = (g: Game, label: number, up = true) =>
  g.hill.s.runs.filter((r) => {
    const l = g.hill.net.geo.get(r.id)!.label;
    return !g.hill.net.loose.has(r.id) && (up ? l >= label : l === label);
  });
const longest = (g: Game, label: number) =>
  Math.max(0, ...runs(g, label, false).map((r) => g.hill.net.geo.get(r.id)!.len));
const opt = (g: Game, k: string, id: string) => yes(g.hill.opt(k as never) === id);
const lv =
    (n: number): Need =>
    (g) => [g.hill.s.level, n],
  part =
    (n: number): Need =>
    (g) => [g.hill.s.parts, n],
  F = (g: Game, k: string) => g.save.flags[k] ?? 0;

/** The people who keep coming back. Each has a small story that moves when the hill does. */
export const REGULARS: Regular[] = [
  {
    id: 'oona',
    name: 'Oona Pell',
    kind: 'learner',
    sk: 0,
    line: 'Seventy-one. Has decided to learn to ski, and has told everyone.',
    from: lv(1),
    face: { skin: 1, hair: 0xe9e4da, cut: 2, hat: 0, color: 0x8b5fbf, coat: 0xf2b441, specs: true, age: 3 },
    beats: [
      {
        ask: 'I am seventy-one and I have never slid on purpose. Have you something short and kind?',
        goal: 'Have an easy run',
        need: (g) => yes(runs(g, 0, false).length > 0),
        then: 'I fell eleven times. It was marvellous. I shall be back tomorrow.',
        gift: { cash: 40 },
      },
      {
        ask: 'My nephew says old bones need proper boots. He means it kindly.',
        goal: 'Build a boot room',
        need: (g) => yes(has(g, 'rental')),
        then: 'They fit! I only fell six times.',
        gift: { cash: 80 },
      },
      {
        ask: 'I would like somebody patient to shout at me.',
        goal: 'Build a ski school',
        need: (g) => yes(has(g, 'school')),
        then: 'I can stop. Watch. No, watch again, I was talking.',
        gift: { hearts: 25 },
      },
      {
        ask: 'The children say Larch Wood is not for grandmothers. I should like a long gentle way through it.',
        goal: 'An easy or middling run of 600 metres',
        need: (g) => [Math.min(600, Math.max(longest(g, 0), longest(g, 1))), 600],
        then: 'Six hundred metres! I sang the whole way. Nobody asked me to stop.',
        gift: { hearts: 60 },
      },
      {
        ask: 'I can see the top from my kitchen. I look at it every morning now.',
        goal: 'Open the Summit',
        need: part(5),
        then: 'So that is what is up there. More of you to look after, I expect.',
        gift: { hearts: 120 },
      },
      {
        ask: 'I am seventy-five next week. I know which present I want.',
        goal: 'An unbroken way down from the Summit',
        need: (g) => yes(F(g, 'topbottom') > 0),
        then: 'All the way down. I stopped twice, for the view and not for my knees. Thank you, dear.',
        gift: { hearts: 200, flag: 'oonabench' },
      },
    ],
  },
  {
    id: 'bram',
    name: 'Bram Knapp',
    kind: 'veteran',
    sk: 2.6,
    line: 'Has skied this valley for fifty winters. Preferred all of the others.',
    from: lv(2),
    face: { skin: 1, hair: 0xb8b0a4, cut: 1, hat: 3, color: 0x6b4a3a, coat: 0x5c6b4a, beard: 2, age: 3, brow: -1 },
    beats: [
      {
        ask: 'A rope tow. In my day we walked. I will give you a week.',
        goal: 'Have 3 runs',
        need: (g) => [g.hill.s.runs.length, 3],
        then: 'Hm. That one on the left is not stupid.',
        gift: { cash: 60 },
      },
      {
        ask: 'You smooth everything flat. Leave me something with a bit of character.',
        goal: 'A bumpy run at the end of a day',
        need: (g) => yes(g.hill.s.runs.some((r) => g.hill.cond(r).bumps > 0.34)),
        then: 'My knees hurt. Good. That is what they are for.',
        gift: { hearts: 40 },
      },
      {
        ask: 'I have written down the weather every day since I was nineteen. Nobody has ever asked to see it.',
        goal: 'Build a weather mast',
        need: (g) => yes(has(g, 'mast')),
        then: 'You put it exactly where I would have. I will bring the notebooks over.',
        gift: { hearts: 60, flag: 'notebooks' },
      },
      {
        ask: 'There is a slope up in the Bowl I have not skied since my wife was alive. Steep. She was faster than me.',
        goal: 'A hard run in the Cold Bowl',
        need: (g) => yes(g.hill.s.runs.some((r) => g.hill.partOf(r) >= 3 && g.hill.net.geo.get(r.id)!.label >= 2)),
        then: 'She would have beaten me again. Thank you for clearing it.',
        gift: { hearts: 120 },
      },
      {
        ask: 'You do not need my advice any more. I plan to keep giving it.',
        goal: 'Read the weather right 12 mornings',
        need: (g) => [F(g, 'reads'), 12],
        then: 'Fifty-four winters. This one I would do again.',
        gift: { hearts: 180, flag: 'bramflag' },
      },
    ],
  },
  {
    id: 'june',
    name: 'Juniper Vail',
    kind: 'racer',
    sk: 1.7,
    line: 'Twelve years old and very fast. Not good at waiting.',
    from: lv(5),
    face: { skin: 2, hair: 0x8a4b2a, cut: 4, hat: 1, color: 0xd5453b, coat: 0xd5453b, age: 0 },
    beats: [
      {
        ask: 'I timed myself. Then the run ended. Can you make it longer AND harder?',
        goal: 'A middling run of 450 metres',
        need: (g) => [Math.min(450, Math.max(longest(g, 1), longest(g, 2))), 450],
        then: 'Thirty-one seconds! I am going again. I am going again right now.',
        gift: { cash: 150 },
      },
      {
        ask: 'You know when the snow is all new and stripy? I need it like that. Every day. Please.',
        goal: 'Smooth a hard run',
        need: (g) => yes(runs(g, 2).some((r) => g.hill.cond(r).groomed > 0.4)),
        then: 'It HUMS. The skis hum. Did you know that?',
        gift: { hearts: 50 },
      },
      {
        ask: 'Real racers have a clock. I have been using my dad.',
        goal: 'Build a start hut',
        need: (g) => yes(has(g, 'race')),
        then: 'Dad is relieved. He kept losing count.',
        gift: { hearts: 80 },
      },
      {
        ask: 'There is a race day. I am going to enter. I am not nervous. You are nervous.',
        goal: 'Hold a race with a mark of 60',
        need: (g) => [Math.min(60, F(g, 'racebest')), 60],
        then: 'Fourth! Out of everybody! Fourth is basically third.',
        gift: { hearts: 100 },
      },
      {
        ask: 'The Cup people came to watch. They asked if this hill could hold the real one.',
        goal: 'Hold the Cup with a mark of 85',
        need: (g) => [Math.min(85, F(g, 'cupbest')), 85],
        then: 'I won. I actually won. I have not stopped shaking. Can I go again?',
        gift: { hearts: 220, flag: 'junecup' },
      },
    ],
  },
  {
    id: 'quist',
    name: 'The Quists',
    kind: 'family',
    sk: 0.7,
    line: 'Two parents, three children, seven mittens.',
    from: lv(3),
    face: { skin: 1, hair: 0xd9a441, cut: 3, hat: 2, color: 0x2f8f83, coat: 0xd85c7b, age: 1 },
    beats: [
      {
        ask: 'One of ours is under a table. Do you have a table?',
        goal: 'Build a second place that sells food',
        need: (g) => [g.hill.s.builds.filter((b) => ['cocoa', 'waffle', 'lodge'].includes(b.kind)).length, 2],
        then: 'Found him. He had a waffle in each hand. One was not ours.',
        gift: { cash: 90 },
      },
      {
        ask: 'The smallest wants to ski exactly as far as a biscuit. Is there anything for him?',
        goal: 'Build a snow carpet',
        need: (g) => yes(lift(g, 'carpet')),
        then: 'He rode it nineteen times. He did not ski once. Best day of his life.',
        gift: { hearts: 40 },
      },
      {
        ask: 'We love them all very much. We would love them from slightly further away.',
        goal: 'Build a snow garden',
        need: (g) => yes(has(g, 'garden')),
        then: 'We had lunch. Sitting down. At the same time.',
        gift: { hearts: 60 },
      },
      {
        ask: 'Eighth mitten found! It is not ours. Whose is it?',
        goal: 'Welcome 150 people in one day',
        need: (g) => [g.hill.s.totals.best, 150],
        then: 'We asked everyone. It belongs to a man called Casper. He cried a little.',
        gift: { hearts: 90 },
      },
      {
        ask: 'The eldest skied off without us today. We could not keep up. When did that happen?',
        goal: 'A lodge with a sun terrace',
        need: (g) => yes(has(g, 'lodge', 2)),
        then: 'We watched her come down from the terrace. She waved with a pole. Very cool about it.',
        gift: { hearts: 160, flag: 'quistsledge' },
      },
    ],
  },
  {
    id: 'dov',
    name: 'Dov Marrow',
    kind: 'cruiser',
    sk: 1.4,
    line: 'Eats slowly. Writes things in a small book and will not say what.',
    from: lv(7),
    face: { skin: 3, hair: 0x2c2430, cut: 1, hat: 4, color: 0x3a3f5c, coat: 0x3a3f5c, beard: 1, age: 2, specs: true },
    beats: [
      {
        ask: 'This cocoa is a brave attempt. Do you own any cream?',
        goal: 'Serve the works at a cocoa shack',
        need: (g) => opt(g, 'cocoa', 'rich'),
        then: 'Now that has shoulders. Hm. *writes something*',
        gift: { cash: 160 },
      },
      {
        ask: 'One should never have to go down in order to eat.',
        goal: 'A waffle hut up on the mountain',
        need: (g) => yes(high(g, 'waffle')),
        then: 'I could smell it from the lift. I may have pushed someone. *writes something*',
        gift: { hearts: 60 },
      },
      {
        ask: 'I find a place shows its character in the third course.',
        goal: 'Serve three courses at a lodge',
        need: (g) => opt(g, 'lodge', 'feast'),
        then: 'The pudding was a thunderstorm. In a good way. *writes for some time*',
        gift: { hearts: 80 },
      },
      {
        ask: 'I should be honest. I write about food for a living. People travel because of what I write.',
        goal: 'Sell 1,500 meals',
        need: (g) => [g.save.sum.meals, 1500],
        then: '“Go hungry,” I wrote. “Stay until they put the chairs up.” They tell me the station is busy.',
        gift: { hearts: 150, flag: 'review' },
      },
      {
        ask: 'I have been thinking about soup. I would like to stop writing about it and make it.',
        goal: 'Take on somebody for the kitchens',
        need: (g) => yes(g.save.crew.some((c) => CREW_BY[c]?.role === 'kitchen')),
        then: 'I burnt my hand on the first day. I have never been happier.',
        gift: { hearts: 160, flag: 'dovpot' },
      },
    ],
  },
  {
    id: 'tilda',
    name: 'Tilda Frost',
    kind: 'powder',
    sk: 2.9,
    line: 'Delivers the post on skis. Some of it arrives.',
    from: lv(9),
    face: { skin: 1, hair: 0xb5432e, cut: 4, hat: 2, color: 0x6b63c9, coat: 0x3f6fc4, age: 1 },
    beats: [
      {
        ask: 'When it dumps, leave one run alone. Just one. I will know.',
        goal: 'Ten centimetres of fresh snow on a middling run or harder',
        need: (g) => [Math.min(10, Math.round(Math.max(0, ...runs(g, 1).map((r) => g.hill.cond(r).fresh)))), 10],
        then: 'FIRST TRACKS! The post will be late. Sorry, Bram.',
        gift: { cash: 250 },
      },
      {
        ask: 'I have a letter for this hill with no name on it. Only a drawing of a tree. It is from 1961.',
        goal: 'Fell 250 trees',
        need: (g) => [g.save.sum.trees, 250],
        then: 'Behind the big larch there was a tin box nailed to the trunk. Another letter in it! This one says: higher.',
        gift: { hearts: 80 },
      },
      {
        ask: 'Higher, it says. How do you get up there without walking for a day?',
        goal: 'Open the Cold Bowl',
        need: part(4),
        then: 'A cairn, and in it a third letter. “If you found this, you built the lift. Good. She always said someone would.”',
        gift: { hearts: 120 },
      },
      {
        ask: 'It is signed. I asked my grandmother. She went very quiet, and then she asked what the snow was like.',
        goal: 'Three runs that start at the Summit',
        need: (g) => [g.hill.s.runs.filter((r) => g.hill.partOf(r) >= 4).length, 3],
        then: 'She wrote them. For him. They were going to build a rope tow, in 1961, with a cocoa shack. Imagine.',
        gift: { hearts: 220, flag: 'letterbox' },
      },
    ],
  },
  {
    id: 'twins',
    name: 'Moss and Pim',
    kind: 'park',
    sk: 1.6,
    board: true,
    line: 'Twins. One talks. The other films it.',
    from: lv(13),
    face: { skin: 3, hair: 0x2c2430, cut: 3, hat: 0, color: 0x4ba65c, coat: 0xf07a3c, age: 0 },
    beats: [
      {
        ask: 'So. Imagine a jump. Now imagine that jump, but it exists.',
        goal: 'Build a park workshop',
        need: (g) => yes(has(g, 'park')),
        then: 'Pim got it on film. Pim got the snow on film. I fell on Pim.',
        gift: { cash: 400 },
      },
      {
        ask: 'It is dark at four. That is when we wake up.',
        goal: 'Light a run',
        need: (g) => yes(g.hill.s.runs.some((r) => r.lamps)),
        then: 'It looks like a video game out here. Except cold. And good.',
        gift: { hearts: 90 },
      },
      {
        ask: 'We need it bigger. Pim has nodded. You know Pim never nods.',
        goal: 'An enormous park on a hard run',
        need: (g) =>
          yes(
            g.hill.opt('park') === 'big' && g.hill.s.runs.some((r) => r.park && g.hill.net.geo.get(r.id)!.label >= 2),
          ),
        then: 'I was in the air long enough to think about school.',
        gift: { hearts: 130 },
      },
      {
        ask: 'The film is nearly finished. It needs an ending. Pim says fire.',
        goal: 'A torchlight parade with a mark of 75',
        need: (g) => [Math.min(75, F(g, 'paradeBest')), 75],
        then: 'We showed it in the lodge. Pim spoke. Pim said: “Thanks.” That was the whole speech.',
        gift: { hearts: 200, flag: 'screen' },
      },
    ],
  },
  {
    id: 'signe',
    name: 'Signe Holm',
    kind: 'veteran',
    sk: 2.4,
    line: 'Mends machines. Talks to them more than to people.',
    from: lv(6),
    face: { skin: 2, hair: 0xe5c07a, cut: 2, hat: 0, color: 0xf2a93b, coat: 0x4a5270, age: 2 },
    beats: [
      {
        ask: 'You are flattening snow with a barrel. A BARREL. Get a shed and I will bring something with an engine.',
        goal: 'Build a groomer shed',
        need: (g) => yes(has(g, 'garage')),
        then: 'Her name is Bertha. She pulls left. So do I.',
        gift: { cash: 150 },
      },
      {
        ask: 'Bertha is lonely.',
        goal: 'A second machine for the shed',
        need: (g) => yes(has(g, 'garage', 2)),
        then: 'This one is called Also Bertha. They get on.',
        gift: { hearts: 60 },
      },
      {
        ask: 'I drew a fish on the hill last night, with the groomer. You can only see it from the Shoulder.',
        goal: 'Build a lookout',
        need: (g) => yes(has(g, 'view')),
        then: 'Somebody up there clapped. At a fish! I may do a horse.',
        gift: { hearts: 90 },
      },
      {
        ask: 'There is one slope Bertha cannot climb. I have not told her.',
        goal: 'A winch machine',
        need: (g) => yes(has(g, 'garage', 3)),
        then: 'She went up it backwards, on a cable, singing. I was singing. It is hard to tell.',
        gift: { hearts: 170, flag: 'bertha' },
      },
    ],
  },
  {
    id: 'ivo',
    name: 'Ivo Umber',
    kind: 'sightseer',
    sk: 0,
    line: 'Looks at stars. Has walked into three lift towers.',
    from: lv(17),
    face: { skin: 4, hair: 0x2a2430, cut: 1, hat: 4, color: 0x2b3a6b, coat: 0x2b3a6b, specs: true, beard: 1, age: 2 },
    beats: [
      {
        ask: 'From down here your sky is mostly mountain. Could I look from higher up?',
        goal: 'A lookout on the Shoulder or above',
        need: (g) => yes(g.hill.s.builds.some((b) => b.kind === 'view' && g.hill.t.part(b.x, b.y) >= 2)),
        then: 'Four hundred stars before supper. I counted twice, for pleasure.',
        gift: { cash: 500 },
      },
      {
        ask: 'I do not ski. I tried. I would like to be carried, please, in a box with a window.',
        goal: 'Build a gondola',
        need: (g) => yes(lift(g, 'gondola')),
        then: 'A box with a window! I bumped my head only on the way out.',
        gift: { hearts: 140 },
      },
      {
        ask: 'There is a comet due. The telescope at the university is booked. By me, but they lost the form.',
        goal: 'A lookout with a glass floor',
        need: (g) => yes(has(g, 'view', 3)),
        then: 'It came at 2:14 in the morning, green as an apple. Seven of us saw it. One was a fox.',
        gift: { hearts: 160 },
      },
      {
        ask: 'When you find something new up there, you may name it. I have filled in the form. They did not lose this one.',
        goal: 'Reach renown 40',
        need: lv(40),
        then: 'It is a very small star, and it is called First Chair.',
        gift: { hearts: 220, flag: 'star' },
      },
    ],
  },
  {
    id: 'edda',
    name: 'Edda Gable',
    kind: 'family',
    sk: 0.9,
    line: 'Leads the valley band. Eleven players, nine instruments.',
    from: lv(20),
    face: { skin: 2, hair: 0x5a3a2a, cut: 4, hat: 3, color: 0xc0392b, coat: 0x8a2f3b, age: 2 },
    beats: [
      {
        ask: 'We practise in a barn. The cow has asked us to stop.',
        goal: 'Build a bandstand',
        need: (g) => yes(has(g, 'band')),
        then: 'The echo joined in. We are twelve now.',
        gift: { hearts: 90 },
      },
      {
        ask: 'I wrote a march for people going downhill in the dark. It speeds up.',
        goal: 'Hold 2 torchlight parades',
        need: (g) => [Math.min(2, F(g, 'parades')), 2],
        then: 'Everyone finished before the tune did. We will write a faster ending.',
        gift: { hearts: 130 },
      },
      {
        ask: 'We want to play for the last day. All of it. Every song. Twice.',
        goal: 'A closing party for 220 people',
        need: (g) => [F(g, 'partybest'), 220],
        then: 'The tuba is in a tree. Nobody will say how. What a day.',
        gift: { hearts: 200, flag: 'tuba' },
      },
    ],
  },
  {
    id: 'casper',
    name: 'Casper Rusk',
    kind: 'learner',
    sk: 0.3,
    line: 'Inspects lifts for a living. Is afraid of heights.',
    from: lv(11),
    face: { skin: 1, hair: 0x7a5b3f, cut: 1, hat: 4, color: 0x7d8a99, coat: 0x9aa4b5, specs: true, age: 2, brow: 1 },
    beats: [
      {
        ask: 'Good morning. I am here to inspect the chair. I will do it from here, with binoculars.',
        goal: 'Build a two-seat chair',
        need: (g) => yes(lift(g, 'double')),
        then: 'It passed. I shut my eyes for some of the inspection. For all of it.',
        gift: { cash: 300 },
      },
      {
        ask: 'The form says I must ride one “in a brisk wind”. The form has never been outside.',
        goal: 'Run a T-bar',
        need: (g) => yes(lift(g, 'tbar')),
        then: 'My skis never left the ground! What a civilised machine.',
        gift: { hearts: 60 },
      },
      {
        ask: 'I am told there are lifts with a lid.',
        goal: 'Build a bubble express',
        need: (g) => yes(lift(g, 'six')),
        then: 'I opened one eye. There was a whole valley. Nobody had mentioned it.',
        gift: { hearts: 120 },
      },
      {
        ask: 'There is one box on the form that nobody has ever ticked. “Summit, by cable.”',
        goal: 'Build the Summit tram',
        need: (g) => yes(lift(g, 'tram')),
        then: 'I ticked it. Then I looked down, on purpose, for quite a while.',
        gift: { hearts: 220, flag: 'plaque' },
      },
    ],
  },
  {
    id: 'hattie',
    name: 'Hattie Oake',
    kind: 'cruiser',
    sk: 1.7,
    line: 'Used to run an inn. Still folds other people’s napkins.',
    from: lv(23),
    face: { skin: 4, hair: 0x4a3a3a, cut: 2, hat: 0, color: 0xc27db0, coat: 0x7a4fa3, age: 2 },
    beats: [
      {
        ask: 'You send everyone home at four. They are only just warm!',
        goal: 'Build the mountain inn',
        need: (g) => yes(has(g, 'inn')),
        then: 'Eleven beds, eleven guests, and one cat I did not invite.',
        gift: { hearts: 120 },
      },
      {
        ask: 'A good inn has one room people argue over.',
        goal: 'An inn with a tower room',
        need: (g) => yes(has(g, 'inn', 3)),
        then: 'Booked until the year after next. The cat sleeps in it.',
        gift: { hearts: 170 },
      },
      {
        ask: 'My mother kept the guest book for the old place. There is one page left in it.',
        goal: 'Average a joy of 78 in a day',
        need: (g) => [Math.min(78, F(g, 'joybest')), 78],
        then: 'I had them all sign the last page. It took until midnight. There is a paw print.',
        gift: { hearts: 200, flag: 'guestbook' },
      },
    ],
  },
  {
    id: 'viggo',
    name: 'Viggo Thorn',
    kind: 'racer',
    sk: 2.8,
    line: 'Owns the next hill over. Visits in a false moustache.',
    from: lv(15),
    face: { skin: 1, hair: 0x2a2430, cut: 1, hat: 4, color: 0x2a2430, coat: 0x2a2430, beard: 3, age: 2, brow: -1 },
    beats: [
      {
        ask: 'I am a perfectly ordinary customer. How much did you pay for that lift?',
        goal: 'Take 4,000 in one day',
        need: (g) => [F(g, 'daybest'), 4000],
        then: 'Interesting. For an ordinary customer. I am going to go and lie down.',
        gift: { cash: 600 },
      },
      {
        ask: 'My moustache came off in the soup. I suppose you know. My hill has more hard runs than yours, you know.',
        goal: 'Have 6 hard runs',
        need: (g) => [runs(g, 2).length, 6],
        then: 'Mine has five. I counted at night, so you would not see me counting.',
        gift: { hearts: 110 },
      },
      {
        ask: 'I will race you for it. My best against your best. If I lose, I will tell you a secret.',
        goal: 'Hold a race with a mark of 80',
        need: (g) => [Math.min(80, F(g, 'racebest')), 80],
        then: 'The secret is that I am tired, and that there is a whole range behind your summit that nobody runs.',
        gift: { hearts: 150 },
      },
      {
        ask: 'I cannot do it alone. I do not think you can either. But you are more fun to lose to.',
        goal: 'Open the way to the range',
        need: (g) => yes(g.save.range.open),
        then: 'Partners, then. I have kept the moustache, in case.',
        gift: { hearts: 200, flag: 'moustache' },
      },
    ],
  },
  {
    id: 'nell',
    name: 'Nell Dahl and Button',
    kind: 'veteran',
    sk: 2.8,
    line: 'Ski patrol, and a very good dog.',
    from: lv(10),
    face: { skin: 3, hair: 0x2c2430, cut: 2, hat: 1, color: 0xd5453b, coat: 0xd5453b, age: 1, extra: 'dog' },
    beats: [
      {
        ask: 'People fall over. It is funny, and then they are cold. Give us a hut and we will pick them up.',
        goal: 'Build a patrol hut',
        need: (g) => yes(has(g, 'patrol')),
        then: 'Button found six people today. Four were not lost.',
        gift: { hearts: 50 },
      },
      {
        ask: 'Button would like a sled. I told her I would ask.',
        goal: 'A patrol hut with a sled',
        need: (g) => yes(has(g, 'patrol', 2)),
        then: 'She sits at the front. She thinks she is driving. She may be.',
        gift: { hearts: 80 },
      },
      {
        ask: 'A loaded slope is a closed slope. No arguments, no danger. You will lose a morning. You will keep the run.',
        goal: 'Let patrol clear 3 loaded slopes',
        need: (g) => [Math.min(3, F(g, 'cleared')), 3],
        then: 'We all stood and watched it settle. Button barked at it. It was a good morning.',
        gift: { hearts: 120 },
      },
      {
        ask: 'Button is getting old. She has picked who comes next. He is all ears.',
        goal: 'Help 60 people up yourself',
        need: (g) => [Math.min(60, g.save.sum.saved), 60],
        then: 'His name is Zip. He found you in your office. You were not lost either.',
        gift: { hearts: 180, flag: 'zip' },
      },
    ],
  },
  {
    id: 'tall',
    name: 'The Tall Guest',
    kind: 'sightseer',
    sk: 0,
    line: 'Very tall. Very quiet. Large bare footprints.',
    from: (g) => [F(g, 'fogdays') >= 3 && g.hill.s.parts >= 3 ? 1 : 0, 1],
    face: { skin: 5, hair: 0xdfe6ee, cut: 5, hat: 0, color: 0xe2483d, coat: 0xdfe6ee, beard: 4, age: 2, extra: 'yeti' },
    beats: [
      {
        ask: '...',
        goal: 'Keep a cocoa shack open in the fog',
        need: (g, r) => yes(r?.wx.sky === 'fog' && has(g, 'cocoa')),
        then: 'Somebody left a perfect snowflake on the counter, and forty years of coins.',
        gift: { cash: 900 },
      },
      {
        ask: '...mm.',
        goal: 'A quiet fire pit high on the mountain',
        need: (g) => yes(g.hill.s.builds.some((b) => b.kind === 'fire' && b.opt === 0 && g.hill.t.part(b.x, b.y) >= 2)),
        then: 'In the morning the benches had been moved further apart. And a third one was carved overnight.',
        gift: { hearts: 120 },
      },
      {
        ask: 'Hat?',
        goal: 'Reach 30 achievements',
        need: (g) => [Object.keys(g.save.feats).length, 30],
        then: 'The largest bobble hat ever knitted went missing from the lodge. The next foggy day, something waved.',
        gift: { hearts: 200, flag: 'bighat' },
      },
    ],
  },
];
export const REG = Object.fromEntries(REGULARS.map((r) => [r.id, r])) as Record<string, Regular>;

export type Role = 'snow' | 'groom' | 'lifts' | 'kitchen' | 'patrol' | 'tickets';
export const ROLES: Record<Role, { name: string; job: string; at: number }> = {
  groom: { name: 'Groomers', job: 'Chooses which runs to smooth each night', at: 8 },
  snow: { name: 'Snowmakers', job: 'Runs the guns to your standing order', at: 12 },
  lifts: { name: 'Lifts', job: 'Keeps the lifts turning', at: 16 },
  kitchen: { name: 'Kitchens', job: 'Changes the toppings before people tire of them', at: 19 },
  tickets: { name: 'Tickets', job: 'Sets the price each night to your standing order', at: 22 },
  patrol: { name: 'Patrol', job: 'Watches the steep runs', at: 26 },
};
export interface Crew {
  id: string;
  role: Role;
  name: string;
  line: string;
  wage: number;
  does: string;
  mod: (m: Mods, rank: number) => void;
  face: Face;
}
/** People to hire, two for each job. They grow with every season and come with you to the next mountain. */
export const CREW: Crew[] = [
  {
    id: 'gus',
    role: 'groom',
    name: 'Gus Cobble',
    line: 'Drives slowly. Has never missed a spot.',
    wage: 14,
    does: 'Two more runs smoothed a night',
    mod: (m, r) => {
      m.groom += 1 + r;
    },
    face: { skin: 2, hair: 0x6b4a3a, cut: 1, hat: 3, color: 0x4a7a5c, coat: 0xf2a93b, beard: 1, age: 2 },
  },
  {
    id: 'una',
    role: 'groom',
    name: 'Una Wick',
    line: 'Drives fast. Has missed a few spots, and one shed.',
    wage: 11,
    does: 'One more run a night, and building runs costs 10% less',
    mod: (m, r) => {
      m.groom += r;
      m.run *= 0.92 - r * 0.02;
    },
    face: { skin: 1, hair: 0xb5432e, cut: 4, hat: 2, color: 0xd5453b, coat: 0x3f6fc4, age: 1 },
  },
  {
    id: 'wim',
    role: 'snow',
    name: 'Wim Norling',
    line: 'Smells the frost coming. Will tell you about it.',
    wage: 16,
    does: 'Making snow costs 20% less',
    mod: (m, r) => {
      m.guns *= 0.85 - r * 0.05;
    },
    face: { skin: 1, hair: 0xe9e4da, cut: 1, hat: 0, color: 0x3f6fc4, coat: 0x2f5f9e, beard: 2, age: 3 },
  },
  {
    id: 'fern',
    role: 'snow',
    name: 'Fern Ember',
    line: 'Reads three forecasts and trusts none of them.',
    wage: 16,
    does: 'The forecast is surer',
    mod: (m, r) => {
      m.sure += 0.04 + r * 0.02;
    },
    face: { skin: 4, hair: 0x2c2430, cut: 4, hat: 0, color: 0x9bd1c5, coat: 0x2f8f83, specs: true, age: 1 },
  },
  {
    id: 'kit',
    role: 'lifts',
    name: 'Kit Birk',
    line: 'Oils everything. Including, once, the stew.',
    wage: 22,
    does: 'Lifts run 10% faster',
    mod: (m, r) => {
      m.speed *= 1.06 + r * 0.04;
    },
    face: { skin: 3, hair: 0x2c2430, cut: 3, hat: 3, color: 0x6b4a3a, coat: 0x5c7a99, age: 1 },
  },
  {
    id: 'maud',
    role: 'lifts',
    name: 'Maud Ives',
    line: 'Can load a chair with a look.',
    wage: 22,
    does: 'Queues move 12% quicker',
    mod: (m, r) => {
      m.queue *= 1.08 + r * 0.04;
    },
    face: { skin: 2, hair: 0xb8b0a4, cut: 2, hat: 0, color: 0xe2483d, coat: 0x8a2f3b, age: 3, brow: -1 },
  },
  {
    id: 'rosa',
    role: 'kitchen',
    name: 'Rosa Bloom',
    line: 'Feeds people until they lie down.',
    wage: 24,
    does: 'Kitchens warm people faster',
    mod: (m, r) => {
      m.warm *= 1.2 + r * 0.1;
      m.food *= 1.03;
    },
    face: { skin: 3, hair: 0x5a3a2a, cut: 2, hat: 5, color: 0xf7efe0, coat: 0xf7efe0, age: 2 },
  },
  {
    id: 'theo',
    role: 'kitchen',
    name: 'Theo Pell',
    line: 'Oona’s nephew. Puts a flower on every plate and charges for it.',
    wage: 24,
    does: 'Food earns 15% more',
    mod: (m, r) => {
      m.food *= 1.1 + r * 0.05;
    },
    face: { skin: 1, hair: 0xd9a441, cut: 3, hat: 5, color: 0xf7efe0, coat: 0x4ba65c, age: 1 },
  },
  {
    id: 'pip',
    role: 'tickets',
    name: 'Pip Sorrel',
    line: 'Remembers every name. Every single one.',
    wage: 26,
    does: 'People grow fond of the hill faster',
    mod: (m, r) => {
      m.love *= 1.12 + r * 0.06;
    },
    face: { skin: 5, hair: 0x2a2430, cut: 4, hat: 0, color: 0xf4d35e, coat: 0xf2b441, age: 0 },
  },
  {
    id: 'otto',
    role: 'tickets',
    name: 'Otto Zander',
    line: 'Can say “that will be forty” so that you thank him.',
    wage: 26,
    does: 'People accept prices 5% higher',
    mod: (m, r) => {
      m.fare *= 1.03 + r * 0.02;
    },
    face: { skin: 1, hair: 0x2c2430, cut: 1, hat: 4, color: 0x2a2430, coat: 0x3a3f5c, beard: 3, age: 2 },
  },
  {
    id: 'aksel',
    role: 'patrol',
    name: 'Aksel Crisp',
    line: 'Arrives before you have finished falling.',
    wage: 28,
    does: 'A fifth fewer falls',
    mod: (m, r) => {
      m.falls *= 0.86 - r * 0.06;
    },
    face: { skin: 2, hair: 0xe5c07a, cut: 1, hat: 1, color: 0xd5453b, coat: 0xd5453b, beard: 1, age: 1 },
  },
  {
    id: 'bodil',
    role: 'patrol',
    name: 'Bodil Yarrow',
    line: 'Teaches while she carries you.',
    wage: 28,
    does: 'Everyone improves 15% faster',
    mod: (m, r) => {
      m.learn *= 1.1 + r * 0.05;
    },
    face: { skin: 4, hair: 0x4a3a3a, cut: 3, hat: 1, color: 0xf07a3c, coat: 0xf07a3c, age: 2 },
  },
];
export const CREW_BY = Object.fromEntries(CREW.map((c) => [c.id, c])) as Record<string, Crew>;
/** Seasons of work make people better at it: rank 1, 2, then 3. */
export const rankOf = (days: number): number => (days >= 70 ? 3 : days >= 26 ? 2 : 1);
