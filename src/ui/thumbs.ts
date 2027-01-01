import url from '../art/thumbs.webp?url';
import map from '../art/thumbs.json';
import { h } from './dom.ts';

const at = new Map(map.names.map((n, i) => [n, i]));
/** A small lit picture of something you can build. */
export function thumb(name: string, size = 72, cls = ''): HTMLElement {
  const i = at.get(name) ?? 0,
    x = i % map.cols,
    y = Math.floor(i / map.cols);
  return h(`i.thumb${cls ? `.${cls}` : ''}`, {
    style: `width:${size}px;height:${size}px;background-image:url(${url});background-size:${map.cols * size}px ${map.rows * size}px;background-position:${-x * size}px ${-y * size}px`,
  });
}
export const thumbUrl = url;
