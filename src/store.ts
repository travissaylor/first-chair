import type { Shelf } from './sim/save.ts';

/** Where things are kept on this device: the browser's storage, with a second copy in its database. */
export const shelf: Shelf = {
  get: (k) => {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set: (k, v) => {
    try {
      if (v) localStorage.setItem(k, v);
      else localStorage.removeItem(k);
      return true;
    } catch {
      return false;
    }
  },
};
export interface Settings {
  music: number;
  sound: number;
  calm: boolean;
  few: boolean;
}
const KEY = 'firstchair.settings',
  calm = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
export const settings: Settings = { music: 0.55, sound: 0.8, calm, few: false };
try {
  Object.assign(settings, JSON.parse(shelf.get(KEY) ?? '{}'));
} catch {
  /* keep the defaults */
}
export const keepSettings = (): void => {
  shelf.set(KEY, JSON.stringify(settings));
};

const open = (): Promise<IDBDatabase | null> =>
  new Promise((ok) => {
    try {
      const q = indexedDB.open('firstchair', 1);
      q.onupgradeneeded = () => q.result.createObjectStore('kept');
      q.onsuccess = () => ok(q.result);
      q.onerror = () => ok(null);
      q.onblocked = () => ok(null);
    } catch {
      ok(null);
    }
  });
/** The second copy. It is only ever read when the first is missing or damaged. */
export async function mirror(text: string): Promise<void> {
  const db = await open();
  if (!db) return;
  await new Promise<void>((ok) => {
    try {
      const t = db.transaction('kept', 'readwrite');
      t.objectStore('kept').put(text, 'save');
      t.oncomplete = () => ok();
      t.onerror = () => ok();
      t.onabort = () => ok();
    } catch {
      ok();
    }
  });
  db.close();
}
export async function mirrored(): Promise<string | null> {
  const db = await open();
  if (!db) return null;
  const v = await new Promise<string | null>((ok) => {
    try {
      const q = db.transaction('kept').objectStore('kept').get('save');
      q.onsuccess = () => ok(typeof q.result === 'string' ? q.result : null);
      q.onerror = () => ok(null);
    } catch {
      ok(null);
    }
  });
  db.close();
  return v;
}
/** Asks the browser not to clear this away when space runs low. */
export const askToKeep = (): void => {
  try {
    void navigator.storage?.persist?.();
  } catch {
    /* not offered here */
  }
};
