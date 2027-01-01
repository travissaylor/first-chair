import { PAINTS } from '../render/scene.ts';
import { BUILDS, GRADES, KIND, LIFTS } from '../sim/catalog.ts';
import { DO, WHY } from '../sim/day.ts';
import { REG } from '../sim/people.ts';
import { levelOf } from '../sim/progress.ts';
import { personName } from '../sim/words.ts';
import type { App } from './app.ts';
import { bar, btn, cash, h, ic, scroller, type Kid } from './dom.ts';
import { anyone, face } from './faces.ts';
import { portrait } from './slides.ts';
import { thumb } from './thumbs.ts';
import { GRADE_ICON, RunTool } from './tools.ts';

export interface Sel {
  kind: 'skier' | 'build' | 'lift' | 'run' | 'keep';
  id: number;
}
let sure = 0,
  sureAt = 0;
const SKILL = ['Has never done this', 'Still learning', 'Skis well', 'Very good', 'Astonishing'];
/** Colours a snow depth: bare ground, thin, good. */
export const snowColor = (d: number): string =>
  d < 9 ? '#a8794c' : d < 16 ? '#d9c3a2' : d < 30 ? '#cfe2f3' : '#8fbde4';
export const snowStrip = (d: number[]): HTMLElement => {
  const n = Math.min(26, d.length);
  return h(
    'div.strip.snow',
    { title: 'Snow from top to bottom' },
    ...Array.from({ length: n }, (_, i) =>
      h('i', { style: `background:${snowColor(d[Math.floor((i / n) * d.length)])}` }),
    ),
  );
};
const act = (icon: string, name: string, extra: Kid, go: () => void, cls = '') =>
  btn(`act${cls ? ` ${cls}` : ''}`, name, go, ic(icon, 22), h('span', null, name), extra ? h('em', null, extra) : null);

/** The small card about whatever was tapped. It says one thing, offers a few, and never covers what it is about. */
export function card(app: App, sel: Sel): HTMLElement | null {
  const g = app.game,
    H = g.hill,
    day = g.day,
    box = (pic: Kid, title: string, sub: Kid, ...kids: Kid[]) =>
      h(
        'div.paper.cardbox',
        null,
        h(
          'header',
          null,
          pic,
          h('div', null, h('b', null, title), h('span', null, sub)),
          btn('round.close', 'Close', () => app.select(null), ic('close', 22)),
        ),
        ...kids,
      ),
    acts = (...kids: Kid[]) => scroller(h('div.acts', null, ...kids), 'x');
  const pay = (label: string, go: () => boolean, sound = 'build') => {
      if (app.buy(label, go)) app.sound.play(sound);
    },
    price = (n: number): Kid => h('b', { class: H.s.cash < n ? 'red' : '' }, cash(n));
  const drop = (id: number, back: number, name: string) => {
    const on = sure === id && performance.now() - sureAt < 4000;
    return act(
      'trash',
      on ? 'Really?' : 'Remove',
      `+${cash(back)}`,
      () => {
        if (!on) {
          sure = id;
          sureAt = performance.now();
          app.sound.play('tick');
          app.drawCard();
          setTimeout(() => {
            if (sure === id && app.sel?.id === id) {
              sure = 0;
              app.drawCard();
            }
          }, 4100);
          return;
        }
        sure = 0;
        app.sel = null;
        pay(`remove ${name}`, () => H.remove(id), 'undo');
      },
      on ? 'red' : '',
    );
  };
  if (sel.kind === 'skier') {
    const k = day?.skier(sel.id);
    if (!k || k.st === DO.gone) return null;
    const look = app.scene.wear(k),
      who = REG[k.regular],
      mood = k.joy / 100,
      name = who?.name ?? personName(k.p.s),
      down = k.st === DO.down,
      w = WHY[k.say];
    const doing = down
      ? 'Has fallen over'
      : k.st === DO.queue
        ? 'Waiting for the lift'
        : k.st === DO.ride
          ? 'On the way up'
          : k.st === DO.inside
            ? 'Warming up'
            : k.st === DO.race
              ? 'Racing'
              : k.home
                ? 'On the way home'
                : k.st === DO.ski
                  ? 'Skiing'
                  : 'Walking';
    return box(
      who
        ? portrait(k.regular, 62, mood)
        : h('i.face', { html: face(anyone(k.p.s, look.a ?? 0, look.c ?? 0, k.k, k.p.sk), 62, mood) }),
      name,
      `${KIND[k.k].name}. ${k.k === 'sightseer' ? 'Here for the view' : SKILL[Math.min(4, Math.floor(k.p.sk))]}`,
      h(
        'div.row',
        null,
        ic(mood > 0.6 ? 'glad' : mood > 0.48 ? 'meh' : 'sad', 24),
        bar(mood, mood > 0.6 ? 'green' : mood > 0.48 ? '' : 'red'),
        h('span.dim', null, doing),
      ),
      h(
        'blockquote',
        null,
        down ? 'A little help?' : k.sayAt || k.why.size ? w[1] : who ? who.line : 'I have only just got here.',
      ),
      down && !k.torch
        ? btn(
            'go.wide',
            'Help up',
            () => {
              if (g.act('help', k.id)) {
                app.sound.play('help');
                app.scene.pop(k.x, k.y, 'heart');
              }
              app.drawCard();
            },
            ic('pick', 24),
            h('span', null, 'Help up'),
          )
        : null,
    );
  }
  if (sel.kind === 'keep') {
    const k = app.keepsakes()[sel.id];
    return k ? box(thumb(k.pic, 62), k.name, k.from) : null;
  }
  if (sel.kind === 'run') {
    const r = H.run(sel.id),
      geo = r && H.net.geo.get(r.id);
    if (!r || !geo) return null;
    const c = H.cond(r),
      id = r.id,
      loose = H.net.loose.has(id),
      shut = H.s.shut.includes(id),
      tog = (list: 'groom' | 'snow') => {
        const L = H.s[list],
          i = L.indexOf(id);
        if (i >= 0) L.splice(i, 1);
        else {
          if (list === 'groom' && L.length >= H.groomRoom())
            return app.say(`Only ${H.groomRoom()} can be smoothed in a night`);
          L.push(id);
        }
        H.version++;
        app.sound.play('tick');
        app.drawCard();
        app.soon();
      };
    const kids: Kid[] = [];
    if (day)
      kids.push(
        day.shutLoaded.has(id)
          ? h('p.note', null, 'Loaded with new snow. Patrol opens it when it is safe.')
          : acts(
              act(shut ? 'door' : 'lock', shut ? 'Open it' : 'Close it', null, () => {
                g.act(shut ? 'open' : 'shut', id);
                app.sound.play('tick');
                app.drawCard();
              }),
            ),
      );
    else if (!H.s.summer)
      kids.push(
        loose ? h('p.note.red', null, 'It does not lead anywhere people can go yet.') : null,
        acts(
          act(
            'groom',
            H.s.groom.includes(id) ? 'Smoothing tonight' : 'Smooth it',
            null,
            () => tog('groom'),
            H.s.groom.includes(id) ? 'on' : '',
          ),
          r.guns
            ? act(
                'gun',
                H.s.snow.includes(id) ? 'Guns tonight' : 'Run the guns',
                cash(H.nightCost([id])),
                () => tog('snow'),
                H.s.snow.includes(id) ? 'on' : '',
              )
            : g.has('guns') && H.has('pump')
              ? act('gun', 'Fit snow guns', price(H.gunCost(r)), () => pay('snow guns', () => H.fit(id, 'guns')))
              : null,
          r.lamps
            ? null
            : g.has('lights') && H.has('lamps')
              ? act('lamp', 'Put up lamps', price(H.lampCost(r)), () => pay('lamps', () => H.fit(id, 'lamps')))
              : null,
          H.has('park')
            ? act(
                'park',
                r.park ? 'The park is here' : 'Put the park here',
                null,
                () => {
                  H.setPark(id);
                  app.sound.play('build');
                  app.drawCard();
                  app.soon();
                },
                r.park ? 'on' : '',
              )
            : null,
          act(r.open ? 'lock' : 'door', r.open ? 'Close it' : 'Open it', null, () => {
            r.open = !r.open;
            H.rewire();
            app.sound.play('tick');
            app.drawCard();
            app.fresh();
            app.soon();
          }),
          drop(id, H.refund(r), r.name),
        ),
      );
    else
      kids.push(
        acts(
          !r.guns && g.has('guns') && H.has('pump')
            ? act('gun', 'Fit snow guns', price(H.gunCost(r)), () => pay('snow guns', () => H.fit(id, 'guns')))
            : null,
          !r.lamps && g.has('lights') && H.has('lamps')
            ? act('lamp', 'Put up lamps', price(H.lampCost(r)), () => pay('lamps', () => H.fit(id, 'lamps')))
            : null,
          drop(id, H.refund(r), r.name),
        ),
      );
    return box(
      ic(GRADE_ICON[geo.label], 36),
      r.name,
      `${GRADES[geo.label]}, ${Math.round(geo.len / 10) * 10} m${r.open && !shut ? '' : '. Closed'}`,
      H.s.summer
        ? null
        : h(
            'div.row',
            null,
            h('b.word', null, c.word),
            snowStrip(r.snow.d),
            h('span.dim', null, `${Math.round(c.depth)} cm`),
          ),
      ...kids,
    );
  }
  if (sel.kind === 'lift') {
    const l = H.lift(sel.id);
    if (!l) return null;
    const L = LIFTS[l.kind],
      e = H.net.lift.get(l.id)!,
      ok = H.net.usable(l),
      run = day?.lifts.get(l.id);
    const facts = h(
      'div.row.dim',
      null,
      h('span', null, ic('people', 18), `${Math.round((60 / L.gap) * L.seats * H.mods.queue)} a minute`),
      h('span', null, ic('fast', 16), `${Math.round(e.len / (L.speed * H.mods.speed))} s up`),
      h('span', null, ic('wind', 18), L.wind >= 10 ? 'Never stops' : `Stops above ${L.wind}`),
    );
    if (day && run) {
      const n = run.queue.length,
        c = Math.round(n * 0.8 * (1 + (H.s.parts - 1) * 0.4)),
        done = day.inputs.some((i) => i.a === 'treat' && i.v === l.id && day.t - i.t < 300);
      return box(
        thumb(l.kind, 62),
        L.name,
        run.held ? 'Stopped by the wind' : !run.on ? 'Not running today' : n ? `${n} waiting` : 'Nobody waiting',
        h('div.row.dim', null, h('span', null, ic('up', 18), `${run.rides} rides today`)),
        run.on && n > 3
          ? btn(
              `go.wide${done || H.s.cash < c ? ' off' : ''}`,
              'Hand out cocoa',
              () => {
                if (g.act('treat', l.id)) {
                  app.sound.play('help');
                  app.scene.pop(l.a[0], l.a[1] - 12, 'cup');
                } else app.sound.play('no');
                app.drawCard();
              },
              ic('cup', 24),
              h('span', null, done ? 'They have cocoa' : `Hand out cocoa for ${cash(c)}`),
            )
          : null,
      );
    }
    const swaps = g.swaps(l.id).slice(0, 4);
    return box(
      thumb(l.kind, 62),
      L.name,
      `${Math.round(e.len / 10) * 10} m${l.open ? '' : '. Closed'}`,
      facts,
      ok
        ? null
        : h(
            'div.row.note.red',
            null,
            'Nobody can get down from the top yet',
            btn('small', 'Draw a run', () => app.setTool(new RunTool(app))),
          ),
      g.has('paint')
        ? h(
            'div.paints',
            null,
            ...PAINTS.map((c, i) =>
              g.save.paint.includes(i)
                ? btn(
                    `dab${l.paint === i ? ' on' : ''}`,
                    `Paint ${i + 1}`,
                    () => {
                      l.paint = i;
                      H.s.flags.paint = i;
                      H.version++;
                      app.sound.play('tick');
                      app.drawCard();
                      app.soon();
                    },
                    h('i', { style: `background:#${c.toString(16).padStart(6, '0')}` }),
                  )
                : null,
            ),
          )
        : null,
      acts(
        ...swaps.map((o) =>
          act(
            'lift',
            LIFTS[o.kind].name,
            o.why && !/money/.test(o.why) ? o.why : price(o.cost),
            () => pay(LIFTS[o.kind].name, () => g.swapLift(l.id, o.kind)),
            o.why ? 'off' : '',
          ),
        ),
        act(l.open ? 'lock' : 'door', l.open ? 'Close it' : 'Open it', null, () => {
          l.open = !l.open;
          H.rewire();
          app.sound.play('tick');
          app.drawCard();
          app.fresh();
          app.soon();
        }),
        drop(l.id, H.refund(l), L.name),
      ),
    );
  }
  const b = H.build(sel.id);
  if (!b) return null;
  const B = BUILDS[b.kind],
    up = b.level < 3,
    need = b.level === 1 ? 'up2' : 'up3',
    cost = up ? H.buildCost(b.kind, b.level + 1) : 0;
  if (day)
    return box(
      thumb(`${b.kind}${b.level}`, 62),
      B.name,
      B.serve ? `${day.load.get(b.id) ?? 0} inside` : B.line,
      h('p.dim', null, `${B.opts[b.opt].name}. ${B.opts[b.opt].line}`),
    );
  return box(
    thumb(`${b.kind}${b.level}`, 62),
    B.name,
    H.net.loose.has(b.id) ? h('span.red', null, 'Nobody passes here yet') : ['', B.line, B.up[0], B.up[1]][b.level],
    h('p.ask', null, B.ask),
    h(
      'div.seg.opts',
      null,
      ...B.opts.map((o, i) =>
        btn(
          `sg${b.opt === i ? ' on' : ''}`,
          o.name,
          () => {
            if (b.opt === i) return;
            b.opt = i;
            H.version++;
            g.refresh();
            app.sound.play('tick');
            g.checkTask(null);
            app.drawCard();
            app.flush(true);
            app.fresh();
            app.soon();
          },
          o.name,
        ),
      ),
    ),
    h('p.dim', null, B.opts[b.opt].line),
    acts(
      up
        ? g.has(need)
          ? act(
              'up',
              B.up[b.level - 1].split(':')[0].replace(/\.$/, ''),
              price(cost),
              () =>
                pay('a better building', () => {
                  const ok = H.upgrade(b.id);
                  if (ok) {
                    app.scene.puff(b.x, b.y, 18, 12);
                    app.cheer([b.x, b.y - 12], 'up');
                  }
                  return ok;
                }),
              H.s.cash < cost ? 'off' : 'hot',
            )
          : act(
              'lock',
              b.level === 1 ? 'Better buildings' : 'Grand buildings',
              `Renown ${levelOf(need)}`,
              () => app.say(`That comes with renown ${levelOf(need)}`),
              'off',
            )
        : null,
      drop(b.id, H.refund(b), B.name),
    ),
  );
}
