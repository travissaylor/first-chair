import { icon } from './icons.ts';

export type Kid = Node | string | number | null | undefined | false | Kid[];
type Props = {
  class?: string;
  style?: string;
  onclick?: (e: MouseEvent) => void;
  html?: string;
  title?: string;
  [k: string]: unknown;
};
/** Makes an element: h('div.card', { onclick }, 'text', otherElement). */
export function h(tag: string, props: Props | null = null, ...kids: Kid[]): HTMLElement {
  const [name, ...cls] = tag.split('.'),
    el = document.createElement(name || 'div');
  if (cls.length) el.className = cls.join(' ');
  if (props)
    for (const [k, v] of Object.entries(props)) {
      if (v === undefined || v === null || v === false) continue;
      if (k === 'class') el.className = `${el.className} ${v as string}`.trim();
      else if (k === 'html') el.innerHTML = v as string;
      else if (k === 'style') el.setAttribute('style', v as string);
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v as EventListener);
      else el.setAttribute(k, v === true ? '' : String(v));
    }
  add(el, kids);
  return el;
}
function add(el: HTMLElement, kids: Kid[]): void {
  for (const k of kids) {
    if (Array.isArray(k)) add(el, k);
    else if (k !== null && k !== undefined && k !== false) el.append(k instanceof Node ? k : String(k));
  }
}
export const ic = (name: string, size = 24): HTMLElement => {
  const s = document.createElement('i');
  s.className = 'i';
  s.innerHTML = icon(name, size);
  return s;
};
/** Every button in the game is made here, so every one has a name, a sound and a fair size. */
export function btn(cls: string, label: string, onTap: () => void, ...kids: Kid[]): HTMLButtonElement {
  return h(
    `button.${cls.trim().split(/\s+/).join('.')}`,
    {
      type: 'button',
      'aria-label': label,
      onclick: (e) => {
        e.stopPropagation();
        onTap();
      },
    },
    ...(kids.length ? kids : [label]),
  ) as HTMLButtonElement;
}
export const cash = (n: number): string => {
  const a = Math.abs(Math.round(n)),
    s =
      a >= 1e6
        ? `${(a / 1e6).toFixed(a >= 1e7 ? 1 : 2)}m`
        : a >= 1e5
          ? `${Math.round(a / 1000)}k`
          : a.toLocaleString('en-US');
  return `${n < -0.5 ? '−' : ''}$${s}`;
};
export const bar = (f: number, cls = ''): HTMLElement =>
  h(
    `div.meter${cls ? `.${cls}` : ''}`,
    null,
    h('span', { style: `width:${Math.round(Math.max(0, Math.min(1, f)) * 100)}%` }),
  );

/**
 * Scrolls a box with a finger, in code. The page itself never moves, so there is no bounce, no pull to refresh and no
 * fight with the mountain behind. A drag never counts as a tap on whatever it began on.
 */
export function scroller(box: HTMLElement, axis: 'y' | 'x' = 'y'): HTMLElement {
  box.classList.add(axis === 'y' ? 'scroll-y' : 'scroll-x');
  let id = -1,
    from = 0,
    at = 0,
    moved = false,
    v = 0,
    last = 0,
    run = 0;
  const pos = (e: PointerEvent) => (axis === 'y' ? e.clientY : e.clientX),
    get = () => (axis === 'y' ? box.scrollTop : box.scrollLeft),
    set = (n: number) => {
      if (axis === 'y') box.scrollTop = n;
      else box.scrollLeft = n;
      edge();
    };
  const edge = () => {
    const max = axis === 'y' ? box.scrollHeight - box.clientHeight : box.scrollWidth - box.clientWidth;
    box.classList.toggle('more', get() < max - 6);
    box.classList.toggle('past', get() > 6);
  };
  box.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button) return;
    if ((e.target as HTMLElement).closest('input,textarea')) return;
    id = e.pointerId;
    from = pos(e);
    at = get();
    moved = false;
    v = 0;
    last = e.timeStamp;
    cancelAnimationFrame(run);
  });
  const move = (e: PointerEvent) => {
    if (e.pointerId !== id) return;
    const d = pos(e) - from;
    if (!moved && Math.abs(d) < 8) return;
    if (!moved) {
      moved = true;
      from = pos(e);
      try {
        box.setPointerCapture(id);
      } catch {
        /* already gone */
      }
      return;
    }
    const was = get();
    set(at - d);
    const dt = Math.max(1, e.timeStamp - last);
    v = v * 0.6 + ((get() - was) / dt) * 0.4;
    last = e.timeStamp;
  };
  const up = (e: PointerEvent) => {
    if (e.pointerId !== id) return;
    id = -1;
    if (!moved) return;
    const stop = (c: Event) => {
      c.stopPropagation();
      c.preventDefault();
    };
    box.addEventListener('click', stop, { capture: true, once: true });
    setTimeout(() => box.removeEventListener('click', stop, true), 60);
    if (e.timeStamp - last > 90) v = 0;
    let t = performance.now();
    const glide = (n: number) => {
      const dt = Math.min(40, n - t);
      t = n;
      if (Math.abs(v) < 0.02 || !box.isConnected) return;
      set(get() + v * dt);
      v *= Math.exp(-dt / 320);
      run = requestAnimationFrame(glide);
    };
    run = requestAnimationFrame(glide);
  };
  box.addEventListener('pointermove', move);
  box.addEventListener('pointerup', up);
  box.addEventListener('pointercancel', up);
  box.addEventListener(
    'wheel',
    (e) => {
      set(get() + (axis === 'x' && !e.deltaX ? e.deltaY : axis === 'x' ? e.deltaX : e.deltaY));
      e.preventDefault();
    },
    { passive: false },
  );
  box.addEventListener('scroll', edge);
  requestAnimationFrame(edge);
  setTimeout(edge, 250);
  return box;
}
