import {
  BUILDS,
  BUILD_KINDS,
  EVENTS,
  GRADES,
  KIND,
  KINDS,
  LIFTS,
  LIFT_KINDS,
  SEASON,
  SKY,
  eventOn,
  type BuildKind,
  type LiftKind,
} from '../sim/catalog.ts';
import { GOOD, WHY, type Why } from '../sim/day.ts';
import { FEATS, FEAT_GROUPS, type Feat, type FeatGroup } from '../sim/feats.ts';
import type { Goal } from '../sim/game.ts';
import { money } from '../sim/hill.ts';
import { LETTER } from '../sim/letters.ts';
import { CREW, CREW_BY, REGULARS, ROLES, rankOf, type Role } from '../sim/people.ts';
import { FIRST, TOP, giftsAt, heartsFor, levelOf } from '../sim/progress.ts';
import { PERK, TWIST, draws } from '../sim/range.ts';
import type { Report } from '../sim/state.ts';
import { read, write } from '../sim/save.ts';
import { Game } from '../sim/game.ts';
import { keepSettings, mirror, settings } from '../store.ts';
import { WHY_ICON, ring, type App } from './app.ts';
import { snowStrip } from './cards.ts';
import { bar, btn, cash, h, ic, scroller, type Kid } from './dom.ts';
import { face } from './faces.ts';
import { medal, portrait } from './slides.ts';
import { thumb } from './thumbs.ts';
import { BuildTool, GRADE_ICON, LiftTool } from './tools.ts';

export interface Panel {
  title: string;
  body: Kid;
  foot?: Kid;
  side?: Kid;
  tabs?: [string, string, boolean, boolean?][];
  stay?: boolean;
}
const isLift = (id: string): id is LiftKind => id in LIFTS,
  isBuild = (id: string): id is BuildKind => id in BUILDS;
export const giftPic = (id: string, icon: string, size: number): HTMLElement =>
  isLift(id)
    ? thumb(id, size)
    : isBuild(id)
      ? thumb(`${id}1`, size)
      : id === 'guns'
        ? thumb('gun', size)
        : id === 'lights'
          ? thumb('lamp', size)
          : h('i.thumb.flat', { style: `width:${size}px;height:${size}px` }, ic(icon, size * 0.56));
const num = (n: number): string => Math.floor(n).toLocaleString('en-US'),
  sect = (title: string, ...kids: Kid[]) => h('section', null, h('h3', null, title), ...kids),
  cross = (n: number): string => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n)}°`;
const go = (label: string, icon: string, tap: () => void, off = false, cls = '') =>
  btn(`go${off ? ' off' : ''}${cls ? ` ${cls}` : ''}`, label, tap, icon ? ic(icon, 24) : null, h('span', null, label));
/** One goal with how far along it is, and a way to get to it. */
const goalRow = (app: App, g: Goal, more?: Kid): HTMLElement =>
  h(
    `div.goalrow.${g.tier}`,
    null,
    g.who ? portrait(g.who, 48) : ring(g.have / Math.max(1, g.want), 48, ic(g.icon, 24)),
    h(
      'div',
      null,
      h('b', null, g.text),
      g.line ? h('span', null, g.line) : g.day ? h('span', null, 'All in one day') : null,
      g.want > 1 && !g.day
        ? h('div.row', null, bar(g.have / g.want), h('em', null, `${num(g.have)} of ${num(g.want)}`))
        : null,
    ),
    g.go
      ? btn('small', 'Go', () => {
          app.closeSheet(true);
          app.go(g.go!);
        })
      : null,
    more ?? null,
  );
const seg = <T extends string>(app: App, now: T, all: [T, string][], set: (v: T) => void): HTMLElement =>
  h(
    'div.seg.wrap',
    null,
    ...all.map(([id, name]) =>
      btn(
        `sg${id === now ? ' on' : ''}`,
        name,
        () => {
          set(id);
          app.sound.play('tick');
          app.redraw();
          app.soon();
        },
        name,
      ),
    ),
  );
let answered = '',
  sureNew = 0,
  badge = '',
  openCrew = '';

export const PANELS: Record<string, (app: App, arg: unknown) => Panel> = {
  // ---- Buying ----

  lifts(app) {
    const g = app.game,
      H = g.hill,
      L = LIFT_KINDS.filter((k) => g.has(k)),
      next = LIFT_KINDS.filter((k) => !g.has(k)).slice(0, 2),
      first = !H.s.lifts.length;
    setTimeout(() => L.forEach((k) => app.touched(`new:${k}`)), 0);
    const row = (k: LiftKind) => {
      const i = LIFTS[k],
        n = H.s.lifts.filter((l) => l.kind === k).length,
        c =
          first && k === 'rope'
            ? 0
            : money((i.cost + i.per * i.min) * H.crowding(n, 1, 0.3) * H.mods.lift * H.mods.build);
      return btn(
        `thing${c > H.s.cash ? ' dear' : ''}`,
        `${i.name}, from ${cash(c)}`,
        () => app.setTool(new LiftTool(app, k)),
        thumb(k, 78),
        h(
          'div',
          null,
          h('b', null, i.name, app.isNew(k) ? h('i.new', null, 'New') : null),
          h('span', null, i.line),
          h(
            'div.row.dim',
            null,
            h('span', null, ic('people', 16), `${Math.round((60 / i.gap) * i.seats)}/min`),
            h('span', null, ic('fast', 14), i.speed >= 135 ? 'Fast' : i.speed >= 90 ? 'Brisk' : 'Slow'),
            h('span', null, ic('width', 16), `${i.max} m`),
            h('span', null, ic('wind', 16), i.wind >= 10 ? 'Any' : i.wind),
          ),
        ),
        h('b.price', null, c ? `${cash(c)}+` : 'Free'),
      );
    };
    return {
      title: 'Lifts',
      body: [
        ...L.map(row).reverse(),
        ...next.map((k) =>
          h(
            'div.thing.locked',
            null,
            thumb(k, 78),
            h('div', null, h('b', null, LIFTS[k].name), h('span', null, LIFTS[k].line)),
            h('em', null, ic('heart', 15), levelOf(k)),
          ),
        ),
      ],
    };
  },
  builds(app) {
    const g = app.game,
      H = g.hill,
      known = BUILD_KINDS.filter((k) => g.has(k)).sort(
        (a, b) => Number(app.isNew(b)) - Number(app.isNew(a)) || levelOf(b) - levelOf(a),
      ),
      next = BUILD_KINDS.filter((k) => !g.has(k))
        .sort((a, b) => levelOf(a) - levelOf(b))
        .slice(0, 2),
      fresh = new Set(known.filter((k) => app.isNew(k)));
    setTimeout(() => known.forEach((k) => app.touched(`new:${k}`)), 0);
    const cell = (k: BuildKind) => {
      const B = BUILDS[k],
        n = H.s.builds.filter((b) => b.kind === k).length,
        full = !!B.max && n >= B.max,
        c = H.buildCost(k);
      return btn(
        `cell${full ? ' full' : c > H.s.cash ? ' dear' : ''}`,
        `${B.name}, ${full ? 'built' : cash(c)}`,
        () =>
          full
            ? app.say(B.max === 1 ? 'One is enough. Tap it to make it better' : 'There are enough of these')
            : app.setTool(new BuildTool(app, k)),
        thumb(`${k}1`, 92),
        h('b', null, B.name),
        h('span', null, B.line),
        h(
          'div.row',
          null,
          full ? h('em', null, ic('check', 16), 'Built') : h('b.price', null, cash(c)),
          h('span.fill'),
          fresh.has(k) ? h('i.new', null, 'New') : !full && n ? h('em', null, `Have ${n}`) : null,
        ),
      );
    };
    return {
      title: 'Buildings',
      body: h(
        'div.grid',
        null,
        ...known.map(cell),
        ...next.map((k) =>
          h(
            'div.cell.locked',
            null,
            thumb(`${k}1`, 92),
            h('b', null, BUILDS[k].name),
            h('span', null, BUILDS[k].line),
            h('em', null, ic('heart', 15), `Renown ${levelOf(k)}`),
          ),
        ),
      ),
    };
  },
  part(app) {
    const g = app.game,
      s = g.hill.s,
      shape = g.hill.t.shape,
      o = g.canOpen(),
      here = shape.parts[s.parts - 1],
      asks = g.part.ask.map((a) => {
        const [x, w] = a.have(g);
        return { text: a.text, x, w };
      }),
      done = g.partDone();
    if (!o)
      return {
        title: here.name,
        body: [
          h('p', null, 'The whole mountain is open.'),
          ...g
            .stars()
            .map((x) => goalRow(app, { tier: 'mid', icon: 'star', text: x.text, have: x.have, want: x.want })),
        ],
      };
    return {
      title: o.name,
      body: [
        h(
          'p.lead',
          null,
          done
            ? `Everything ${here.name} asked for is done. The way to ${o.name} is clear.`
            : `The way up opens when ${here.name} has what it needs.`,
        ),
        ...asks.map((a) =>
          h(
            `div.askrow${a.x >= a.w || done ? '.done' : ''}`,
            null,
            a.x >= a.w || done ? h('i.tickbox.on', null, ic('check', 18)) : h('i.tickbox'),
            h(
              'div',
              null,
              h('b', null, a.text),
              a.w > 1 && !done ? h('div.row', null, bar(a.x / a.w), h('em', null, `${num(a.x)} of ${num(a.w)}`)) : null,
            ),
          ),
        ),
        done && s.cash < o.cost
          ? h('div.row', null, bar(s.cash / o.cost), h('em', null, `${cash(s.cash)} of ${cash(o.cost)}`))
          : null,
      ],
      foot: go(
        done ? `Open ${o.name} for ${cash(o.cost)}` : `${cash(o.cost)} when ready`,
        'peak',
        () => {
          if (!o.ok) {
            app.sound.play('no');
            return app.say(o.why);
          }
          if (app.buy(`open ${o.name}`, () => g.openPart())) {
            app.closeSheet(true);
            app.sound.play('fanfare');
            app.say(`${o.name} is open`);
            const t = g.hill.t,
              y = ((t.edge[s.parts] ?? 0) + t.edge[s.parts - 1]) / 2;
            app.fly(600, y, Math.max(app.scene.least, app.scene.w / 1200));
          }
        },
        !o.ok,
      ),
    };
  },

  // ---- The night before ----

  tonight(app) {
    const g = app.game,
      H = g.hill,
      s = H.s,
      q = H.guess(1),
      ev = eventOn(s.day),
      body: Kid[] = [],
      sky = (i: number) => {
        const w = H.guess(i);
        if (!w) return null;
        const S = SKY[w.sky];
        return i === 1
          ? h(
              'div.sky',
              null,
              ic(app.skyIcon(w.sky), 62),
              h(
                'div',
                null,
                h('b', null, S.name),
                h('span', null, S.line),
                h(
                  'div.row',
                  null,
                  h('span', null, ic('cold', 18), cross(w.temp)),
                  w.snow ? h('span', null, ic('flake', 17), `${w.snow} cm`) : null,
                  h('span', null, ic('wind', 18), Math.round(w.wind)),
                  h('span.sure', null, `${Math.round(w.sure * 100)}% sure`),
                ),
              ),
            )
          : h(
              'div.later',
              null,
              h('em', null, `Day ${s.day + i - 1}`),
              ic(app.skyIcon(w.sky), 28),
              h('span', null, `${cross(w.temp)}${w.snow ? `, ${w.snow} cm` : ''}`),
            );
      };
    if (ev.from === s.day || ev.from === ev.to)
      body.push(
        h(
          'div.banner',
          null,
          ic(
            (
              {
                open: 'snow',
                crush: 'people',
                deep: 'storm',
                race: 'race',
                night: 'moon',
                parade: 'torch',
                slush: 'thaw',
                party: 'party',
              } as Record<string, string>
            )[ev.id],
            34,
          ),
          h('div', null, h('b', null, ev.name), h('span', null, ev.line)),
        ),
      );
    if (g.weekDue())
      body.push(
        sect(
          'What is this week about?',
          scroller(
            h(
              'div.weeks',
              null,
              ...g.weekChoices().map((w) =>
                btn(
                  'week',
                  w.name,
                  () => {
                    g.setWeek(w.id);
                    app.sound.play('stamp');
                    app.redraw();
                    app.soon();
                  },
                  h('b', null, w.name, s.weekPast.at(-1) === w.id ? h('i.new.tired', null, 'Again') : null),
                  h('span', null, w.line),
                  h('em', null, w.needs),
                ),
              ),
            ),
            'x',
          ),
        ),
      );
    else if (s.week) {
      const w = g.weekChoices().find((x) => x.id === s.week);
      if (w)
        body.push(
          h(
            'div.row.weekis',
            null,
            ic('flag', 22),
            h('b', null, w.name),
            h('span.dim', null, `to day ${Math.min(SEASON, Math.ceil(s.day / 7) * 7)}`),
          ),
        );
    }
    body.push(
      sect(`Day ${s.day}`, sky(1), h('div.laters', null, ...Array.from({ length: H.sight - 1 }, (_, i) => sky(i + 2)))),
    );
    if (ev.id === 'race' || ev.id === 'parade') {
      const key = ev.id === 'race' ? 'course' : 'torch',
        list = s.runs.filter(
          (r) => r.open && !H.net.loose.has(r.id) && (ev.id === 'parade' || H.net.geo.get(r.id)!.hard >= 1),
        );
      body.push(
        sect(
          ev.id === 'race' ? 'Which run is the course?' : 'Which run for the parade?',
          h(
            'p.dim',
            null,
            ev.id === 'race'
              ? 'Long, steep and smooth. Fresh or bumpy snow slows everyone down.'
              : 'Long and smooth, with good snow. After dark, everyone skis it carrying fire.',
          ),
          h(
            'div.picks',
            null,
            ...list.map((r) => {
              const G = H.net.geo.get(r.id)!,
                c = H.cond(r);
              return btn(
                `pickrun${s[key] === r.id ? ' on' : ''}`,
                r.name,
                () => {
                  s[key] = s[key] === r.id ? 0 : r.id;
                  app.sound.play('tick');
                  app.redraw();
                  app.soon();
                },
                ic(GRADE_ICON[G.label], 22),
                h('b', null, r.name),
                h('span', null, `${Math.round(G.len / 10) * 10} m. ${c.word}`),
              );
            }),
          ),
          list.length ? null : h('p.note', null, 'No run suits it yet.'),
        ),
      );
    }
    const fair = q ? H.fairAll(s.day, q) : 6,
      f = s.price / fair,
      word = f < 0.6 ? 'Nearly free' : f < 0.87 ? 'Cheap' : f < 1.12 ? 'Fair' : f < 1.4 ? 'Dear' : 'Much too dear',
      step = s.price >= 60 ? 5 : s.price >= 30 ? 2 : 1,
      set = (d: number) => {
        s.price = Math.max(1, Math.min(400, s.price + d * step));
        app.sound.play('tick');
        app.redraw();
        app.soon();
      },
      sets = g.hasCrew('tickets') && s.orders.fare !== 'hand';
    body.push(
      sect(
        'Ticket',
        h(
          'div.fare',
          null,
          btn('round', 'Lower the price', () => set(-1), ic('minus', 26)),
          h('div.ticket', null, h('b', null, cash(s.price)), h('span', null, word)),
          btn('round', 'Raise the price', () => set(1), ic('plus', 26)),
        ),
        h(
          'div.gauge',
          null,
          ...['Cheap', 'Fair', 'Dear'].map((x) => h('span', null, x)),
          h('i', { style: `left:${Math.max(3, Math.min(97, ((f - 0.35) / 1.3) * 100))}%` }),
        ),
        sets
          ? h('p.dim', null, `${CREW_BY[g.save.crew.find((c) => CREW_BY[c].role === 'tickets')!].name} set this.`)
          : null,
      ),
    );
    const room = H.groomRoom(),
      guns = s.runs.some((r) => r.guns),
      cold = q ? H.gunCold(q.temp - 2) : 0;
    if (s.runs.length) {
      const list = s.runs
        .filter((r) => r.open)
        .sort(
          (a, b) =>
            Number(s.groom.includes(b.id)) - Number(s.groom.includes(a.id)) ||
            H.net.geo.get(a.id)!.hard - H.net.geo.get(b.id)!.hard,
        );
      const flip = (l: number[], id: number, max: number, why: string) => {
        const i = l.indexOf(id);
        if (i >= 0) l.splice(i, 1);
        else if (l.length >= max) {
          app.sound.play('no');
          return app.say(why);
        } else l.push(id);
        app.sound.play('tick');
        app.redraw();
        app.soon();
      };
      body.push(
        sect(
          'Work for tonight',
          h(
            'div.row.caps',
            null,
            h('span', null, ic('groom', 20), `${s.groom.length} of ${room} smoothed`),
            guns
              ? h(
                  'span',
                  { class: cold ? '' : 'red' },
                  ic('gun', 20),
                  cold ? (cold > 0.6 ? 'Cold enough' : 'Only just cold enough') : 'Too warm for guns',
                )
              : null,
          ),
          ...list.map((r) => {
            const G = H.net.geo.get(r.id)!,
              c = H.cond(r);
            return h(
              'div.runrow',
              null,
              ic(GRADE_ICON[G.label], 22),
              h(
                'div',
                null,
                h('b', null, r.name),
                h('div.row', null, h('span.dim', null, c.word), snowStrip(r.snow.d)),
              ),
              btn(
                `toggle${s.groom.includes(r.id) ? ' on' : ''}`,
                `Smooth ${r.name}`,
                () =>
                  flip(
                    s.groom,
                    r.id,
                    room,
                    room === 1
                      ? 'One a night, with the barrel. A groomer shed does more'
                      : `Only ${room} can be smoothed in a night`,
                  ),
                ic('groom', 24),
              ),
              guns
                ? r.guns
                  ? btn(
                      `toggle${s.snow.includes(r.id) ? ' on' : ''}`,
                      `Run the guns on ${r.name}`,
                      () => flip(s.snow, r.id, 99, ''),
                      ic('gun', 24),
                    )
                  : h('i.toggle.none')
                : null,
            );
          }),
        ),
      );
    }
    const c = g.tonight();
    return {
      title: 'Tonight',
      side: h('span.costs', null, c ? [ic('coin', 20), cash(c)] : null),
      body,
      foot: go('Open the lifts', 'play', () => app.open()),
    };
  },

  // ---- What the day was like ----

  report(app, arg) {
    const r = (arg ?? app.game.save.report) as Report,
      s = app.game.hill.s,
      jobs = app.game.news.filter((n) => n.kind === 'task'),
      here = heartsFor(s.level),
      f = (s.hearts - here) / Math.max(1, heartsFor(s.level + 1) - here),
      prev = s.history.at(-2),
      line = (name: string, n: number, icon: string) =>
        n
          ? h(
              'div.line',
              null,
              ic(icon, 20),
              h('span', null, name),
              h('b', { class: n < 0 ? 'red' : '' }, `${n > 0 ? '+' : ''}${cash(n)}`),
            )
          : null,
      why = ([k, n]: [string, number]) =>
        h(
          `div.why2${GOOD.includes(k as Why) ? '.good' : ''}`,
          null,
          ic(WHY_ICON[k as Why] ?? 'info', 24),
          h('span', null, WHY[k as Why]?.[0] ?? k),
          h('em', null, n),
        );
    return {
      title: `Day ${r.day} is over`,
      stay: true,
      body: [
        h(
          'div.trio',
          null,
          h(
            'div',
            null,
            ic('people', 30),
            h('b', null, r.guests),
            h(
              'span',
              null,
              prev ? `${r.guests >= prev.g ? 'up' : 'down'} from ${prev.g}` : r.guests === 1 ? 'guest' : 'guests',
            ),
          ),
          h(
            'div',
            null,
            ic(r.joy > 60 ? 'glad' : r.joy > 50 ? 'meh' : 'sad', 30),
            h('b', null, r.joy),
            h('span', null, 'joy'),
          ),
          h(
            'div',
            null,
            ic('coin', 30),
            h('b', { class: r.net < 0 ? 'red' : '' }, cash(r.net)),
            h('span', null, r.net < 0 ? 'lost' : 'cleared'),
          ),
        ),
        h(
          'div.fameline',
          null,
          ring(f, 46, h('b', null, s.level)),
          h(
            'div',
            null,
            h('b', null, `${r.hearts} hearts`),
            h(
              'span.dim',
              null,
              s.hearts >= heartsFor(s.level + 1)
                ? 'More renown tomorrow'
                : `${num(heartsFor(s.level + 1) - s.hearts)} to renown ${s.level + 1}`,
            ),
          ),
          ic('heart', 34),
        ),
        jobs.map((n) =>
          h('div.job', null, ic('check', 24), h('div', null, h('b', null, n.title), h('span', null, n.gift))),
        ),
        r.good.length || r.bad.length
          ? h('div.whys', null, h('div', null, r.good.map(why)), h('div', null, r.bad.map(why)))
          : null,
        r.tip ? h('div.tip', null, ic('info', 28), h('p', null, r.tip)) : null,
        h(
          'div.books',
          null,
          line('Tickets', r.tickets, 'tag'),
          line('Food and drink', r.food, 'cup'),
          line('Extras', r.other, 'spark'),
          line('Wages and upkeep', -r.wages, 'people'),
          line('Power', -r.power, 'lift'),
          line('Snow and smoothing', -r.snow, 'groom'),
        ),
        r.notes.map((n) => h('p.dim', null, n)),
        r.turned > 2 ? h('p.dim', null, `${r.turned} people saw the queue and went home.`) : null,
      ],
      foot: go('Good', '', () => app.closeSheet()),
    };
  },

  // ---- Summer ----

  summer(app) {
    const g = app.game,
      s = g.hill.s,
      c = g.projectCost(),
      done = s.flags.projectDone === s.season,
      all = g.projects();
    return {
      title: `Summer ${s.season}`,
      body: [
        h(
          'p.lead',
          null,
          `${num(s.flags.seasonGuests ?? 0)} people came this season. Everything costs a fifth less to build until the first snow, so this is the time.`,
        ),
        sect(
          done ? 'This summer’s big job is done' : 'One big job for the summer',
          ...(done
            ? [h('p.dim', null, 'The mountain is better for it, for good.')]
            : all.map((p) =>
                btn(
                  `thing${c > s.cash ? ' dear' : ''}`,
                  p.name,
                  () => {
                    if (app.buy(p.name, () => g.doProject(p.id))) app.sound.play('build');
                  },
                  h('i.thumb.flat', { style: 'width:62px;height:62px' }, ic(p.icon, 36)),
                  h('div', null, h('b', null, p.name), h('span', null, p.line)),
                  h('b.price', null, cash(c)),
                ),
              )),
        ),
      ],
      foot: go('Let it snow', 'snow', () => {
        app.closeSheet(true);
        g.startSeason();
        app.load2();
        app.sound.play('night');
      }),
    };
  },

  // ---- People ----

  people(app, arg) {
    const g = app.game,
      s = g.hill.s,
      known = Math.max(s.level, g.save.flags.known ?? 1),
      roles = (Object.entries(ROLES) as [Role, (typeof ROLES)[Role]][]).sort((a, b) => a[1].at - b[1].at),
      tab = (arg as string) || (known >= roles[0][1].at ? 'crew' : 'regulars'),
      wage = (w: number) => cash(Math.round(w * (0.55 + s.parts * 0.45) * g.hill.mods.wages));
    setTimeout(() => app.touched(`new:crew${g.places()}`), 0);
    const tabs: Panel['tabs'] = [
      ['crew', 'Crew', tab === 'crew'],
      ['regulars', 'Regulars', tab === 'regulars'],
    ];
    if (tab === 'regulars') {
      const met = REGULARS.filter((r) => g.save.reg[r.id]).sort(
        (a, b) => g.save.reg[b.id].since - g.save.reg[a.id].since,
      );
      return {
        title: 'People',
        tabs,
        body: [
          ...met.map((r) => {
            const st = g.save.reg[r.id],
              b = r.beats[st.beat],
              [x, w] = b ? b.need(g, s.last) : [1, 1];
            return h(
              'div.person',
              null,
              portrait(r.id, 72),
              h(
                'div',
                null,
                h('b', null, r.name),
                h('span.dim', null, r.line),
                b ? h('blockquote', null, b.ask) : h('blockquote', null, r.beats[r.beats.length - 1].then),
                b
                  ? h(
                      'div.want',
                      null,
                      ic('heart', 18),
                      h('b', null, b.goal),
                      w > 1 ? h('em', null, `${num(Math.min(x, w))} of ${num(w)}`) : null,
                    )
                  : h('div.want.done', null, ic('check', 18), h('b', null, 'A friend for good')),
                h('div.dots', null, ...r.beats.map((_, i) => h(`i${i < st.beat ? '.on' : ''}`))),
              ),
            );
          }),
          h(
            'p.dim.center',
            null,
            met.length < REGULARS.length
              ? `${REGULARS.length - met.length} more people have not found their way here yet.`
              : 'Everybody is here.',
          ),
        ],
      };
    }
    const orders = (r: Role): Kid => {
      const o = s.orders,
        re = () => g.autoPlan();
      if (r === 'groom')
        return [
          h('em', null, 'Smooth first'),
          seg(
            app,
            o.groom,
            [
              ['busy', 'Busy runs'],
              ['worn', 'Worn runs'],
              ['easy', 'Easy runs'],
              ['steep', 'Steep runs'],
              ['hand', 'I choose'],
            ],
            (v) => {
              o.groom = v;
              re();
            },
          ),
          seg(
            app,
            o.leave ? 'y' : 'n',
            [
              ['y', 'Leave deep powder'],
              ['n', 'Smooth it too'],
            ],
            (v) => {
              o.leave = v === 'y';
              re();
            },
          ),
        ];
      if (r === 'snow')
        return [
          h('em', null, 'Make snow'),
          seg(
            app,
            o.snow,
            [
              ['thin', 'Where it is thin'],
              ['deep', 'As much as possible'],
              ['cold', 'Only when cold'],
              ['hand', 'I choose'],
            ],
            (v) => {
              o.snow = v;
              re();
            },
          ),
          seg(
            app,
            o.wait ? 'y' : 'n',
            [
              ['y', 'Wait if a storm is due'],
              ['n', 'Never wait'],
            ],
            (v) => {
              o.wait = v === 'y';
              re();
            },
          ),
        ];
      if (r === 'tickets')
        return [
          h('em', null, 'Set the price'),
          seg(
            app,
            o.fare,
            [
              ['fair', 'Fair'],
              ['dear', 'A bit dear'],
              ['cheap', 'A bit cheap'],
              ['hand', 'I choose'],
            ],
            (v) => {
              o.fare = v;
              re();
            },
          ),
        ];
      if (r === 'lifts')
        return [
          h('em', null, 'In strong wind'),
          seg(
            app,
            o.wind,
            [
              ['safe', 'Stop early'],
              ['brave', 'Keep turning longer'],
            ],
            (v) => {
              o.wind = v;
            },
          ),
        ];
      return null;
    };
    return {
      title: 'People',
      tabs,
      body: roles.map(([id, r]) => {
        const me = g.save.crew.map((c) => CREW_BY[c]).find((c) => c.role === id);
        if (known < r.at)
          return h(
            'div.role.locked',
            null,
            h('h3', null, r.name),
            h('span', null, r.job),
            h('em', null, ic('heart', 15), r.at),
          );
        const row = (c: (typeof CREW)[number], mine: boolean) => {
            const days = g.save.crewDays[c.id] ?? 0,
              rank = rankOf(days);
            return h(
              `div.person${mine ? '.mine' : ''}`,
              null,
              h('i.face', { html: face(c.face, 66, 0.8) }),
              h(
                'div',
                null,
                h(
                  'b',
                  null,
                  c.name,
                  mine || days
                    ? h('i.stars', null, ...[1, 2, 3].map((n) => ic(n <= rank ? 'star' : 'dots', n <= rank ? 14 : 0)))
                    : null,
                ),
                h('span.dim', null, c.line),
                h('span', null, c.does),
              ),
              mine
                ? btn('small', 'Let go', () => {
                    app.buy(`${c.name} left`, () => {
                      g.fire(c.id);
                      return true;
                    });
                  })
                : btn(
                    'small.hire',
                    `Take on ${c.name}`,
                    () => {
                      openCrew = '';
                      if (app.buy(c.name, () => g.hire(c.id))) app.sound.play('meet');
                    },
                    'Take on',
                    h('em', null, `${wage(c.wage)} a day`),
                  ),
            );
          },
          other = CREW.find((c) => c.role === id && c !== me)!;
        return h(
          'div.role',
          null,
          h('h3', null, r.name),
          h('span', null, r.job),
          me
            ? [
                row(me, true),
                orders(id),
                openCrew === id
                  ? row(other, false)
                  : btn(
                      'quiet',
                      `Or ${other.name}`,
                      () => {
                        openCrew = id;
                        app.redraw();
                      },
                      `Or ${other.name} instead`,
                    ),
              ]
            : CREW.filter((c) => c.role === id).map((c) => row(c, false)),
        );
      }),
    };
  },

  // ---- Renown, and the book ----

  fame(app) {
    const s = app.game.hill.s,
      here = heartsFor(s.level),
      want = heartsFor(s.level + 1),
      f = (s.hearts - here) / Math.max(1, want - here),
      rows: Kid[] = [];
    for (let l = s.level + 1; l <= Math.min(TOP, s.level + 6); l++)
      rows.push(
        h(
          'div.nextlevel',
          null,
          h('b.lv', null, l),
          h(
            'div',
            null,
            ...giftsAt(l).map((x) =>
              h(
                'div.gift',
                null,
                giftPic(x.id, x.icon, 62),
                h('div', null, h('b', null, x.name), h('span', null, x.line)),
              ),
            ),
          ),
        ),
      );
    return {
      title: `Renown ${s.level}`,
      body: [
        h(
          'div.fameline',
          null,
          ring(f, 58, ic('heart', 28)),
          h(
            'div',
            null,
            h('b', null, `${num(Math.min(s.hearts, want))} of ${num(want)} hearts`),
            h(
              'span.dim',
              null,
              'People who go home happy tell others. A hill that pleases all sorts is talked about most.',
            ),
          ),
        ),
        h('h3', null, 'On the way'),
        rows,
      ],
    };
  },
  book(app, arg) {
    const g = app.game,
      S = g.save,
      s = g.hill.s,
      tab = (arg as string) || 'goals',
      tabs: Panel['tabs'] = [
        ['goals', 'Goals', tab === 'goals'],
        ['badges', 'Badges', tab === 'badges'],
        ['season', 'Season', tab === 'season'],
        ['days', 'Accounts', tab === 'days'],
      ];
    if (S.range.open) tabs.push(['range', 'Range', tab === 'range', S.range.choose.length > 0]);
    if (tab === 'badges') {
      const got = FEATS.filter((f) => S.feats[f.id]).length,
        cell = (f: Feat) => {
          const on = !!S.feats[f.id],
            secret = !!f.hint && !on,
            [x, w] = on ? [1, 1] : f.need(g, s.last);
          return btn(
            `badge${on ? ' on' : ''}${badge === f.id ? ' open' : ''}`,
            secret ? 'A secret' : f.name,
            () => {
              badge = badge === f.id ? '' : f.id;
              app.sound.play('tick');
              app.redraw();
            },
            medal(secret ? 'what' : f.icon, on, 58),
            h('span', null, secret ? '???' : f.name),
            !on && !secret && w > 1 ? bar(x / w) : null,
          );
        },
        more = (f: Feat) => {
          const on = !!S.feats[f.id],
            [x, w] = on ? [1, 1] : f.need(g, s.last);
          return h(
            'div.badgeinfo',
            null,
            h('b', null, f.hint && !on ? 'A secret' : f.name),
            h('span', null, f.hint && !on ? f.hint : f.line),
            !on && !f.hint && w > 1 ? h('div.row', null, bar(x / w), h('em', null, `${num(x)} of ${num(w)}`)) : null,
            f.leaves ? h('span.reward', null, `Leaves in the village: ${f.leaves}`) : null,
          );
        };
      return {
        title: 'The book',
        tabs,
        body: [
          h(
            'div.row',
            null,
            medal('trophy', got > 0, 44),
            h('b', null, `${got} of ${FEATS.length}`),
            bar(got / FEATS.length),
          ),
          ...(Object.entries(FEAT_GROUPS) as [FeatGroup, string][]).map(([id, name]) => {
            const list = FEATS.filter((f) => f.group === id),
              rows: Kid[] = [];
            for (let i = 0; i < list.length; i += 4) {
              const part = list.slice(i, i + 4),
                o = part.find((f) => f.id === badge);
              rows.push(h('div.badges', null, ...part.map(cell)), o ? more(o) : null);
            }
            return sect(name, rows);
          }),
        ],
      };
    }
    if (tab === 'season') {
      const q = H4(app);
      return {
        title: 'The book',
        tabs,
        body: [
          h(
            'div.cal',
            null,
            ...Array.from({ length: SEASON }, (_, i) => {
              const d = i + 1,
                e = eventOn(d),
                w = q[d];
              return h(
                `div.dayc.e-${e.id}${d === s.day && !s.summer ? '.now' : ''}${d < s.day || s.summer ? '.past' : ''}`,
                null,
                h('b', null, d),
                w ? ic(app.skyIcon(w), 20) : null,
              );
            }),
          ),
          ...EVENTS.map((e) =>
            h(
              `div.eventrow.e-${e.id}${s.day >= e.from && s.day <= e.to && !s.summer ? '.now' : ''}`,
              null,
              h('i'),
              h(
                'div',
                null,
                h('b', null, e.name, h('em', null, e.from === e.to ? ` day ${e.from}` : ` days ${e.from} to ${e.to}`)),
                h('span', null, e.line),
              ),
            ),
          ),
        ],
      };
    }
    if (tab === 'days') {
      const H = s.history.slice(-24),
        top = Math.max(1, ...H.map((x) => Math.abs(x.n))),
        T = S.sum,
        loan = g.loan(),
        rec: [string, string, string][] = [
          ['people', 'Guests in all', num(T.guests)],
          ['trophy', 'Busiest day', num(T.best)],
          ['coin', 'Best day', cash(S.flags.daybest ?? 0)],
          ['glad', 'Best joy', num(S.flags.joybest ?? 0)],
          ['lift', 'Rides', num(T.rides)],
          ['food', 'Meals and cups', num(T.meals)],
          ['book', 'Lessons', num(T.lessons)],
          ['tree', 'Trees felled', num(T.trees)],
          ['pick', 'Helped up', num(T.saved)],
        ];
      return {
        title: 'The book',
        tabs,
        body: [
          sect(
            'What each day cleared',
            H.length
              ? h(
                  'div.chart',
                  { role: 'img', 'aria-label': `The last ${H.length} days` },
                  ...H.map((x) =>
                    h('i', {
                      class: x.n < 0 ? 'neg' : '',
                      style: `height:${Math.max(4, (Math.abs(x.n) / top) * 100)}%`,
                    }),
                  ),
                )
              : h('p.dim', null, 'Nothing yet. Open the lifts.'),
            H.length
              ? h(
                  'div.row.dim',
                  null,
                  `Best of these ${cash(Math.max(...H.map((x) => x.n)))}`,
                  h('span.fill'),
                  `Last ${cash(H[H.length - 1].n)}`,
                )
              : null,
          ),
          sect(
            'In all',
            h(
              'div.records',
              null,
              ...rec.map(([i, n, v]) => h('div', null, ic(i, 22), h('span', null, n), h('b', null, v))),
            ),
          ),
          sect(
            'The valley bank',
            s.debt > 0
              ? h('p', null, `You owe ${cash(s.debt)}. A fifth of what you clear each day goes to pay it back.`)
              : [
                  h(
                    'p.dim',
                    null,
                    `They would lend you ${cash(loan)}, and take a fifth of what you clear until ${cash(Math.round(loan * 1.1))} is back.`,
                  ),
                  app.phase === 'evening'
                    ? btn('small', 'Borrow it', () => {
                        if (app.buy('a loan', () => g.borrow())) app.sound.play('coin');
                      })
                    : null,
                ],
          ),
        ],
      };
    }
    if (tab === 'range' && S.range.open) return rangeTab(app, tabs);
    const list = g.goals(),
      swap =
        S.tasksDone >= FIRST.length && list[0]?.tier === 'near'
          ? btn(
              'small.plain',
              'Another job',
              () => {
                g.swapTask();
                app.sound.play('tick');
                app.redraw();
                app.soon();
              },
              ic('swap', 18),
            )
          : null,
      asks = g
        .asks()
        .filter((a) => a.have < a.want || true)
        .slice(0, 6),
      o = g.canOpen();
    return {
      title: 'The book',
      tabs,
      body: [
        sect('Now', ...list.filter((x) => x.tier === 'near').map((x) => goalRow(app, x, swap))),
        sect(
          g.hill.t.shape.parts[s.parts - 1].name,
          ...(g.partDone()
            ? o
              ? [
                  goalRow(app, {
                    tier: 'mid',
                    icon: 'peak',
                    text: `Open ${o.name}`,
                    have: Math.min(s.cash, o.cost),
                    want: o.cost,
                    go: 'part',
                  }),
                ]
              : [h('p.dim', null, 'Everything it asked for is done.')]
            : g.part.ask.map((a) => {
                const [x, w] = a.have(g);
                return x >= w
                  ? h('div.askrow.done', null, h('i.tickbox.on', null, ic('check', 18)), h('b', null, a.text))
                  : goalRow(app, { tier: 'mid', icon: 'peak', text: a.text, have: x, want: w });
              })),
          ...g
            .stars()
            .map((x) =>
              goalRow(app, { tier: 'mid', icon: 'star', text: x.text, have: Math.min(x.have, x.want), want: x.want }),
            ),
        ),
        sect('One day', ...list.filter((x) => x.tier === 'dream').map((x) => goalRow(app, x))),
        asks.length ? sect('People have asked', ...asks.map((x) => goalRow(app, x))) : null,
      ],
    };
  },

  // ---- The post ----

  letter(app) {
    const g = app.game,
      l = LETTER[g.save.letter];
    if (answered) {
      const t = answered;
      return {
        title: '',
        body: [
          ic('letter', 52),
          h('blockquote', null, t),
          btn('go', 'Good', () => {
            answered = '';
            app.nextSlide();
          }),
        ],
      };
    }
    if (!l) return { title: '', body: btn('go', 'Good', () => app.nextSlide()) };
    const pick = (yes: boolean) => {
        answered = g.answer(yes) || ' ';
        app.sound.play('stamp');
        app.drawSlide();
        app.soon();
      },
      opt = (c: typeof l.a, yes: boolean) => {
        const w = g.worth(c.fx),
          bits = [w.cash ? `${w.cash > 0 ? '+' : ''}${cash(w.cash)}` : '', w.hearts ? `+${w.hearts} hearts` : '']
            .filter(Boolean)
            .join(', ');
        return btn(
          'answer',
          c.label,
          () => pick(yes),
          h('b', null, c.label),
          h('span', null, c.hint),
          bits ? h('em', null, bits) : null,
        );
      };
    return {
      title: '',
      body: [
        h('div.from', null, ic(l.icon, 38), h('b', null, l.from)),
        h('p.hand', null, l.text),
        opt(l.a, true),
        opt(l.b, false),
      ],
    };
  },

  // ---- Settings ----

  settings(app, arg) {
    const g = app.game,
      set = () => {
        keepSettings();
        app.sound.level();
        app.redraw();
      },
      vol = (key: 'music' | 'sound', name: string, icon: string) =>
        h(
          'div.set',
          null,
          ic(icon, 26),
          h('b', null, name),
          h(
            'div.vol',
            null,
            btn(
              'round.small',
              `${name} down`,
              () => {
                settings[key] = Math.max(0, Math.round((settings[key] - 0.2) * 10) / 10);
                set();
                app.sound.play('tick');
              },
              ic('minus', 20),
            ),
            h('div.pips', null, ...[0.2, 0.4, 0.6, 0.8, 1].map((n) => h(`i${settings[key] >= n - 0.11 ? '.on' : ''}`))),
            btn(
              'round.small',
              `${name} up`,
              () => {
                settings[key] = Math.min(1, Math.round((settings[key] + 0.2) * 10) / 10);
                set();
                app.sound.play('tick');
              },
              ic('plus', 20),
            ),
          ),
        ),
      sw = (key: 'calm' | 'few', name: string, line: string) =>
        btn(
          `set${settings[key] ? ' on' : ''}`,
          name,
          () => {
            settings[key] = !settings[key];
            set();
            app.sound.play('tick');
          },
          h('div', null, h('b', null, name), h('span', null, line)),
          h('i.switch'),
        );
    if (arg === 'credits')
      return {
        title: 'Credits',
        body: [
          h(
            'p',
            null,
            'First Chair is an original game. The mountain, the pictures, the letters of its name, the sounds and the tunes were all made for it.',
          ),
          h('p', null, 'The people in it are invented. If you know somebody just like Oona, be kind to them.'),
        ],
        foot: go('Back', 'back', () => app.redraw('main')),
      };
    const text = write(g),
      box = h('textarea', { readonly: true, rows: 3, 'aria-label': 'Your game as text' }) as HTMLTextAreaElement;
    box.value = text;
    const into = h('textarea', {
      rows: 3,
      placeholder: 'Paste a game here',
      'aria-label': 'A game to bring in',
    }) as HTMLTextAreaElement;
    if (arg === 'move')
      return {
        title: 'Move your game',
        body: [
          h(
            'p',
            null,
            'Your game lives on this device. Copy it to keep it somewhere safe, or to carry on somewhere else.',
          ),
          h(
            'div.row',
            null,
            btn('small', 'Copy it', () => {
              const done = () => app.say('Copied. Paste it somewhere safe');
              const old = () => {
                box.select();
                document.execCommand('copy');
                done();
              };
              if (navigator.clipboard) navigator.clipboard.writeText(text).then(done, old);
              else old();
            }),
            btn('small', 'Save as a file', () => {
              const a = h('a', {
                href: URL.createObjectURL(new Blob([text], { type: 'text/plain' })),
                download: 'first-chair.txt',
              }) as HTMLAnchorElement;
              a.click();
              setTimeout(() => URL.revokeObjectURL(a.href), 4000);
            }),
          ),
          box,
          h('h3', null, 'Bring one in'),
          into,
          h(
            'div.row',
            null,
            btn('small', 'Open a file', () => {
              const f = h('input', { type: 'file', accept: '.txt,text/plain' }) as HTMLInputElement;
              f.addEventListener('change', () => {
                void f.files?.[0]?.text().then((t) => {
                  into.value = t;
                });
              });
              f.click();
            }),
          ),
        ],
        foot: go('Use this game', 'load', () => {
          const r = read(into.value);
          if (!r) {
            app.sound.play('no');
            return app.say('That is not a whole game. Copy all of it and try again');
          }
          app.load(new Game(r.save));
          app.save();
          app.say('Your game is here');
        }),
      };
    return {
      title: 'Settings',
      body: [
        vol('music', 'Music', 'note'),
        vol('sound', 'Sounds', 'sound'),
        sw('calm', 'Less movement', 'The view jumps instead of gliding, and nothing sways.'),
        sw('few', 'Fewer effects', 'Less smoke, snow and spray. Easier on an older phone.'),
        btn(
          'set',
          'Move your game',
          () => app.redraw('move'),
          ic('save', 26),
          h('b', null, 'Move your game'),
          ic('next', 20),
        ),
        btn('set', 'Credits', () => app.redraw('credits'), ic('heart', 26), h('b', null, 'Credits'), ic('next', 20)),
        btn(
          `set.danger${sureNew ? ' on' : ''}`,
          'Start again',
          () => {
            if (!sureNew) {
              sureNew = 1;
              app.sound.play('no');
              app.redraw();
              setTimeout(() => {
                if (sureNew) {
                  sureNew = 0;
                  if (app.sheet?.name === 'settings') app.redraw();
                }
              }, 5000);
              return;
            }
            sureNew = 0;
            app.keeper.clear();
            void mirror('');
            app.load(Game.fresh((Math.random() * 2 ** 31) | 0));
          },
          ic('trash', 26),
          h(
            'div',
            null,
            h('b', null, sureNew ? 'Tap again to lose this mountain' : 'Start again'),
            sureNew ? h('span', null, 'It cannot be brought back, unless you copied it.') : null,
          ),
        ),
      ],
    };
  },
};
/** The weather that can be shown on the calendar: what was, and what is forecast. */
function H4(app: App): Record<number, string> {
  const H = app.game.hill,
    s = H.s,
    out: Record<number, string> = {};
  for (let d = 1; d < (s.summer ? SEASON + 1 : s.day); d++) out[d] = H.wx[d - 1].sky;
  if (!s.summer)
    for (let i = 1; i <= H.sight; i++) {
      const q = H.guess(i);
      if (q) out[s.day - 1 + i] = q.sky;
    }
  return out;
}
function rangeTab(app: App, tabs: Panel['tabs']): Panel {
  const g = app.game,
    S = g.save,
    R = S.range,
    own = Object.entries(R.perks),
    busy = app.phase !== 'evening';
  const peak = (i: number) => {
    const p = S.hills[i],
      o = p.peak ? R.peaks[p.peak - 1] : null,
      here = i === S.at;
    return btn(
      `peakrow${here ? ' on' : ''}`,
      p.name,
      () => {
        if (here || busy) return;
        if (g.travel(i)) {
          app.load2();
          app.closeSheet(true);
          app.sound.play('night');
          app.say(p.name);
        }
      },
      h('i.hill', { html: peakPic(o?.seed ?? 7, p.stars > 0 || i === 0, o ? hue(o.twists[0]) : '#7fb0dd') }),
      h(
        'div',
        null,
        h('b', null, p.name),
        h('span', null, o ? o.twists.map((t) => TWIST[t].name).join(', ') : 'Where it all began'),
        h('em', null, `Season ${p.season}, ${p.runs.length} runs, renown ${p.level}${p.stars ? '. Finished' : ''}`),
      ),
      here ? h('i.new', null, 'Here') : ic('next', 22),
    );
  };
  return {
    title: 'The book',
    tabs,
    body: [
      R.choose.length
        ? sect(
            'You have learned something. What was it?',
            ...R.choose.map((id) => {
              const p = PERK[id];
              return btn(
                'thing',
                p.name,
                () => {
                  g.learn(id);
                  app.sound.play('level');
                  app.redraw();
                  app.soon();
                },
                h('i.thumb.flat', { style: 'width:58px;height:58px' }, ic(p.icon, 32)),
                h('div', null, h('b', null, p.name), h('span', null, `${p.line}. On every mountain.`)),
              );
            }),
          )
        : null,
      sect('Your mountains', ...S.hills.map((_, i) => peak(i))),
      sect(
        'Peaks nobody runs yet',
        ...R.offers.map((o, i) => {
          const d = draws(o),
            who = KINDS.filter((k) => (d[k] ?? 1) >= 1.35).map((k) => KIND[k].many.toLowerCase());
          return h(
            'div.offer',
            null,
            h('i.hill', { html: peakPic(o.seed, false, hue(o.twists[0])) }),
            h(
              'div',
              null,
              h('b', null, o.name),
              ...o.twists.map((t) =>
                h(
                  'div.twist',
                  null,
                  ic(TWIST[t].icon, 22),
                  h(
                    'div',
                    null,
                    h('b', null, TWIST[t].name),
                    h('span', null, TWIST[t].line),
                    h('span.dim', null, TWIST[t].plan),
                  ),
                ),
              ),
              who.length ? h('span', null, `Draws ${who.join(' and ')}.`) : null,
              h('em', null, `${o.parts} parts. The valley lends ${cash(o.fund)} to begin.`),
              R.choose.length
                ? null
                : btn('small', 'Go there', () => {
                    if (busy) return app.say('Wait until the lifts close');
                    if (g.found(i)) {
                      app.load2();
                      app.closeSheet(true);
                      app.sound.play('fanfare');
                      app.say(`${o.name}. A new beginning`);
                    }
                  }),
            ),
          );
        }),
      ),
      own.length
        ? sect(
            'What you know',
            h(
              'div.perks',
              null,
              ...own.map(([id, n]) =>
                h(
                  'div',
                  null,
                  ic(PERK[id].icon, 24),
                  h('b', null, `${PERK[id].name}${n > 1 ? ` ×${n}` : ''}`),
                  h('span', null, PERK[id].line),
                ),
              ),
            ),
          )
        : null,
    ],
  };
}
const hue = (t: string): string =>
  (
    ({
      sunny: '#f2b46a',
      windy: '#8fb6c9',
      dry: '#b9cbe6',
      powder: '#a9c6f0',
      old: '#6fa08a',
      night: '#4a4f8c',
      glacier: '#8fd3e0',
      boats: '#5fa8c9',
      narrow: '#a98f7a',
      steep: '#7a7fa0',
      gentle: '#b9d8a0',
      fog: '#b4bccb',
      spring: '#e2a08f',
      far: '#c9a9d8',
    }) as Record<string, string>
  )[t] ?? '#7fb0dd';
/** A little painting of a peak, different for every one. */
function peakPic(seed: number, lit: boolean, sky: string): string {
  let a = seed >>> 0;
  const r = () => (a = (Math.imul(a, 1103515245) + 12345) >>> 0) / 4294967296,
    top = 26 + r() * 16,
    l = 14 + r() * 12,
    x = 34 + r() * 24,
    k = 40 + r() * 10;
  return `<svg viewBox="0 0 96 72" width="96" height="72"><rect width="96" height="72" rx="9" fill="${sky}"/><path d="M0 60L${l} ${k}l12 8L${x} ${top - 12}l14 16 8-6L96 58v14H0z" fill="#fff"/><path d="M${x} ${top - 12}l14 16 8-6L96 58v14H${x + 6}l-8-22 6-10z" fill="#9db7dd"/><path d="M0 64q24-10 50-3t46-2v13H0z" fill="${lit ? '#2f5f58' : '#6d8fae'}"/>${lit ? '<path d="M30 60v-6h9v6zM58 61v-7h8v7z" fill="#d8362f"/>' : ''}</svg>`;
}
export { GRADES };
