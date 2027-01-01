import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import atlas from '../src/art/atlas.json';
import thumbs from '../src/art/thumbs.json';
import { BUILDS, BUILD_KINDS, KINDS, LIFT_KINDS, SEASON } from '../src/sim/catalog.ts';
import { FEATS, KEEPSAKES } from '../src/sim/feats.ts';
import { FINDS } from '../src/sim/finds.ts';
import { LETTERS } from '../src/sim/letters.ts';
import { CREW, REGULARS } from '../src/sim/people.ts';
import { PERKS, TWISTS } from '../src/sim/range.ts';

const files = (dir: string): string[] =>
  readdirSync(dir, { recursive: true, encoding: 'utf8' })
    .map((f) => `${dir}/${f.replaceAll('\\', '/')}`)
    .filter((f) => /\.(ts|css|html|js|webmanifest|svg)$/.test(f));
const text = [...files('src'), ...files('public'), 'index.html', 'README.md', 'CREDITS.md', 'package.json'].map(
  (f) => ({ f, s: readFileSync(f, 'utf8') }),
);
const once = (ids: string[]) => expect(new Set(ids).size).toBe(ids.length);

describe('what there is', () => {
  it('has at least what was promised', () => {
    expect(LIFT_KINDS.length).toBeGreaterThanOrEqual(5);
    expect(KINDS.length).toBeGreaterThanOrEqual(6);
    expect(BUILD_KINDS.length).toBeGreaterThanOrEqual(12);
    expect(REGULARS.length).toBeGreaterThanOrEqual(12);
    expect(FEATS.length).toBeGreaterThanOrEqual(50);
    expect(SEASON).toBeGreaterThanOrEqual(20);
    expect(SEASON).toBeLessThanOrEqual(30);
  });
  it('gives every building a job and a decision', () => {
    for (const k of BUILD_KINDS) {
      expect(BUILDS[k].line.length).toBeGreaterThan(10);
      expect(BUILDS[k].opts.length).toBeGreaterThanOrEqual(2);
      expect(BUILDS[k].ask).toMatch(/\?$/);
    }
  });
  it('hides about ten achievements, each with a hint', () => {
    const n = FEATS.filter((f) => f.hint).length;
    expect(n).toBeGreaterThanOrEqual(8);
    expect(n).toBeLessThanOrEqual(13);
  });
  it('never uses a name twice', () => {
    once(FEATS.map((f) => f.id));
    once(FEATS.map((f) => f.name));
    once(LETTERS.map((l) => l.id));
    once(REGULARS.map((r) => r.id));
    once(CREW.map((c) => c.id));
    once(TWISTS.map((t) => t.id));
    once(PERKS.map((p) => p.id));
    once(FINDS.map((f) => f.id));
  });
  it('has a picture for everything that can stand in the village', () => {
    for (const k of [...KEEPSAKES, ...FINDS]) {
      expect(Object.keys(atlas.cells)).toContain(k.pic);
      expect(thumbs.names).toContain(k.pic);
    }
    for (const k of BUILD_KINDS) for (const l of [1, 2, 3]) expect(thumbs.names).toContain(`${k}${l}`);
  });
});

describe('what it says', () => {
  it('uses no emoji', () => {
    for (const { f, s } of text) expect(s.match(/\p{Extended_Pictographic}/u)?.[0] ?? '', f).toBe('');
  });
  it('names no other game', () => {
    for (const { f, s } of text)
      expect(
        s.match(
          /tycoon|roller ?coaster|lemonade|ski ?safari|snowtopia|parkitect|stardew|alto.s|prickle|rowdyball|pennypier|milk run/i,
        )?.[0] ?? '',
        f,
      ).toBe('');
  });
  it('asks nobody for money, streaks or notifications', () => {
    for (const { f, s } of text)
      expect(
        s.match(/Notification\.|requestPermission|in-app|daily (reward|streak)|google-analytics|gtag\(/i)?.[0] ?? '',
        f,
      ).toBe('');
  });
  it('speaks to no other server', () => {
    for (const { f, s } of text.filter((x) => x.f.startsWith('src/')))
      for (const u of s.match(/https?:\/\/[^\s'"`)]+/g) ?? []) expect(u, f).toMatch(/www\.w3\.org/);
  });
});
