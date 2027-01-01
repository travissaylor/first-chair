import { drawIcon } from '../ui/icons.ts';
import { texture, type GL } from './gl.ts';
import type { Pic } from './sprites.ts';

const S = 1024,
  CW = 128,
  CH = 64,
  COLS = S / CW,
  ROWS = 512 / CH;
/** Small pictures drawn on demand: money, thoughts and signs that float in the world. */
export class Paper {
  readonly tex: WebGLTexture;
  private cv = document.createElement('canvas');
  private c: CanvasRenderingContext2D;
  private at = new Map<string, Pic>();
  private order: string[] = [];
  constructor(readonly gl: GL) {
    this.cv.width = CW;
    this.cv.height = CH;
    this.c = this.cv.getContext('2d', { willReadFrequently: true })!;
    this.tex = texture(gl, S, 512, null, { premul: true });
  }
  /** "$12" is money, "=text" is a plain tag, anything else is an icon in a bubble. */
  get(name: string): Pic {
    const old = this.at.get(name);
    if (old) return old;
    let i = this.at.size;
    if (i >= COLS * ROWS) {
      const gone = this.order.shift()!;
      i =
        Number(this.at.get(gone)!.page) >= 0
          ? Math.round(this.at.get(gone)!.v0 * ROWS) * COLS + Math.round(this.at.get(gone)!.u0 * COLS)
          : 0;
      this.at.delete(gone);
    }
    const { c, gl } = this;
    c.clearRect(0, 0, CW, CH);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.lineJoin = 'round';
    const text = name[0] === '$' || name[0] === '=';
    if (text) {
      c.font = '700 34px Chair, system-ui, sans-serif';
      const s = name[0] === '$' ? `+${name.slice(1)}` : name.slice(1);
      c.lineWidth = 9;
      c.strokeStyle = '#26325a';
      c.strokeText(s, CW / 2, CH / 2 + 2);
      c.fillStyle = name[0] === '$' ? '#ffd968' : '#fff8e6';
      c.fillText(s, CW / 2, CH / 2 + 2);
    } else {
      c.fillStyle = '#fff8e6';
      c.strokeStyle = '#26325a';
      c.lineWidth = 3;
      c.beginPath();
      c.arc(CW / 2, 28, 24, 0.68 * Math.PI, 2.32 * Math.PI);
      c.lineTo(CW / 2, 61);
      c.closePath();
      c.fill();
      c.stroke();
      drawIcon(c, name, CW / 2, 27, 31);
    }
    const x = (i % COLS) * CW,
      y = Math.floor(i / COLS) * CH;
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, gl.RGBA, gl.UNSIGNED_BYTE, this.cv);
    const p: Pic = {
      page: 8,
      u0: x / S,
      v0: y / 512,
      u1: (x + CW) / S,
      v1: (y + CH) / 512,
      l: -20,
      t: 10,
      r: 20,
      b: -10,
    };
    this.at.set(name, p);
    this.order.push(name);
    return p;
  }
}
