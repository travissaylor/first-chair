import { FIND } from '../sim/finds.ts';
import { FEAT } from '../sim/feats.ts';
import type { News } from '../sim/game.ts';
import { REG } from '../sim/people.ts';
import type { App } from './app.ts';
import { btn, h, ic, type Kid } from './dom.ts';
import { face } from './faces.ts';
import { giftPic } from './panels.ts';
import { thumb } from './thumbs.ts';

export interface Slide {
  cls: string;
  body: () => Kid;
  letter?: boolean;
  /** What it tells, so that it can be told again if the game is closed before it is read. */
  news?: News[];
  sound?: string;
}
export const portrait = (who: string, size: number, mood = 0.8): HTMLElement =>
  h('i.face', { html: face(REG[who].face, size, mood) });
export const medal = (icon: string, on: boolean, size = 64): HTMLElement =>
  h(`i.medal${on ? '.on' : ''}`, { style: `--m:${size}px` }, ic(icon, Math.round(size * 0.5)));
/** Turns what happened into as few cards as will do. */
export function slidesFor(app: App, news: News[]): Slide[] {
  const out: Slide[] = [],
    next = (text = 'Good') => btn('go', text, () => app.nextSlide()),
    add = (cls: string, sound: string, news: News[], body: () => Kid) => out.push({ cls, sound, news, body }),
    of = (k: News['kind']) => news.filter((n) => n.kind === k);
  for (const n of of('bank'))
    add('plain', 'evening', [n], () => [ic(n.icon, 64), h('h2', null, n.title), h('p', null, n.text), next()]);
  const lv = of('level');
  if (lv.length)
    add('level', 'level', lv, () => [
      h('div.bigring', null, ic('heart', 74), h('b', null, app.game.hill.s.level)),
      h('h2', null, 'Renown'),
      h('p.dim', null, 'Word is getting round. You can now have:'),
      ...lv.map((n) =>
        h('div.gift', null, giftPic(n.id!, n.icon, 74), h('div', null, h('b', null, n.title), h('span', null, n.text))),
      ),
      next(),
    ]);
  for (const n of of('part'))
    add('part', 'fanfare', [n], () => [
      ic('peak', 84),
      h('h2', null, n.title),
      h('p', null, n.text),
      n.gift ? h('p.reward', null, n.gift) : null,
      next(),
    ]);
  for (const n of of('find'))
    add('part', 'meet', [n], () => [
      h('p.kick', null, 'Look what was here'),
      thumb(FIND[n.id!].pic, 132),
      h('h2', null, n.title),
      h('p', null, n.text),
      n.gift ? h('p.reward', null, n.gift) : null,
      next(),
    ]);
  for (const n of of('race'))
    add('plain', 'fanfare', [n], () => [
      ic(n.icon, 72),
      h('h2', null, n.title),
      h('p', null, n.text),
      n.gift ? h('p.reward', null, n.gift) : null,
      next(),
    ]);
  for (const n of [...of('beat'), ...of('meet')])
    add(`who.${n.kind}`, n.kind === 'meet' ? 'meet' : 'heart', [n], () => [
      n.kind === 'meet' ? h('p.kick', null, 'Someone new') : null,
      portrait(n.who!, 116),
      h('h2', null, n.title),
      n.kind === 'meet' ? h('p.dim', null, n.gift) : null,
      h('blockquote', null, n.text),
      n.kind === 'beat' && n.gift ? h('p.reward', null, n.gift) : null,
      next(n.kind === 'meet' ? 'Welcome' : 'Good'),
    ]);
  const ft = of('feat');
  if (ft.length)
    add('feat', 'badge', ft, () => [
      h('p.kick', null, ft.length > 1 ? 'Achievements' : 'Achievement'),
      ...ft.map((n) =>
        h(
          'div.won',
          null,
          medal(FEAT[n.id!].icon, true, ft.length > 1 ? 76 : 104),
          h('b', null, n.title),
          h('span', null, n.text),
          n.gift ? h('p.reward', null, `In the village: ${n.gift}`) : null,
        ),
      ),
      next(),
    ]);
  for (const n of [...of('star'), ...of('season'), ...of('peak')])
    add('plain', 'fanfare', [n], () => [
      ic(n.icon, 84),
      h('h2', null, n.title),
      h('p', null, n.text),
      n.gift ? h('p.reward', null, n.gift) : null,
      next(),
    ]);
  return out;
}
