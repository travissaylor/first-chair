import { Game, type Save } from './game.ts';
import { hillIn, hillOut, type Packed } from './pack.ts';

/** How a game is written down. Text, versioned, with a checksum, and small enough for a phone to keep. */
export const VERSION = 1;
const sum = (s: string): string => {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(36);
};
export function write(g: Game, at = Date.now()): string {
  const s = g.pack(),
    body = JSON.stringify({ ...s, hills: s.hills.map(hillOut) });
  return `FC${VERSION}.${sum(body)}.${at}.${body}`;
}
export interface Read {
  save: Save;
  at: number;
}
/** Reads a saved game, or gives null if it is damaged. Older versions are brought up to date step by step. */
export function read(text: string | null | undefined): Read | null {
  if (!text) return null;
  const m = /^FC(\d+)\.([0-9a-z]+)\.(\d+)\.(\{[\s\S]*\})\s*$/.exec(text.trim());
  if (!m || sum(m[4]) !== m[2] || Number(m[1]) > VERSION) return null;
  try {
    const raw = JSON.parse(m[4]) as Save & { hills: Packed[] };
    const save = { ...raw, hills: raw.hills.map(hillIn) } as Save;
    return save.hills.length && save.hills[save.at] ? { save, at: Number(m[3]) } : null;
  } catch {
    return null;
  }
}
/** Something that can hold text by name, like the browser's storage. */
export interface Shelf {
  get(k: string): string | null;
  set(k: string, v: string): boolean;
}
const SLOTS = ['firstchair.a', 'firstchair.b'];
/** Two copies, written in turn, so a write that is cut short can never cost more than a few minutes. */
export class Keeper {
  private turn = 0;
  /** When the newest known copy was written. */
  last = 0;
  failed = false;
  constructor(private readonly shelf: Shelf) {
    const a = read(shelf.get(SLOTS[0])),
      b = read(shelf.get(SLOTS[1]));
    this.turn = (a?.at ?? 0) > (b?.at ?? 0) ? 1 : 0;
    this.last = Math.max(a?.at ?? 0, b?.at ?? 0);
  }
  /** The time for the next copy. Always later than the last one, even if the clock has been set back. */
  stamp(): number {
    return (this.last = Math.max(Date.now(), this.last + 1));
  }
  /** Every copy that is whole, newest first. */
  good(): Read[] {
    return SLOTS.map((k) => read(this.shelf.get(k)))
      .filter((x): x is Read => !!x)
      .sort((a, b) => b.at - a.at);
  }
  /** The newest copy that is whole. `hurt` says that another one was damaged. */
  load(): (Read & { hurt: boolean }) | null {
    const good = this.good();
    return good.length
      ? { ...good[0], hurt: SLOTS.some((k) => !!this.shelf.get(k) && !read(this.shelf.get(k))) }
      : null;
  }
  any(): boolean {
    return SLOTS.some((k) => !!this.shelf.get(k));
  }
  keep(text: string): boolean {
    const ok = this.shelf.set(SLOTS[this.turn], text);
    if (ok) this.turn ^= 1;
    this.failed = !ok;
    return ok;
  }
  clear(): void {
    for (const k of SLOTS) this.shelf.set(k, '');
  }
}
/** The first of these copies that the game can really open. Nothing at all if none can. */
export function openFirst(copies: Read[]): { game: Game; nth: number } | null {
  for (const [nth, r] of copies.entries())
    try {
      return { game: new Game(r.save), nth };
    } catch {
      /* try an older one */
    }
  return null;
}
