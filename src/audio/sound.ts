import { settings } from '../store.ts';
import { SONGS, hz, midi, type Tune } from './songs.ts';

export interface Mood {
  phase: string;
  crowd: number;
  wind: number;
  lifts: number;
  speed: number;
  tod: number;
  busy: number;
}
const PENTA = [0, 2, 4, 7, 9, 12, 14, 16];
/** Every sound is made here while the game loads. Nothing is heard until the first touch, which is when browsers allow it. */
export class Sound {
  private ctx: AudioContext | null = null;
  private fx!: GainNode;
  private song!: GainNode;
  private air!: GainNode;
  private room!: ConvolverNode;
  private noise!: AudioBuffer;
  private strings: { note: number; buf: AudioBuffer }[] = [];
  private bells: { note: number; buf: AudioBuffer }[] = [];
  private last = new Map<string, number>();
  private touched = false;
  private quiet = false;
  private wind!: GainNode;
  private windTone!: BiquadFilterNode;
  private hum!: GainNode;
  private talk!: GainNode;
  private now: Tune | null = null;
  private bar = 0;
  private barAt = 0;
  private restUntil = 0;
  private lately: Tune[] = [];
  private moodAt = 0;
  private steps = 0;
  private swishAt = 0;
  private place = '';

  /** Built during loading: doing it in the first touch would hold that touch up, and iOS drops a tap that takes too long. */
  build(): void {
    if (typeof AudioContext === 'undefined' || this.ctx) return;
    const session = (navigator as unknown as { audioSession?: { type: string } }).audioSession;
    if (session)
      try {
        session.type = 'ambient';
      } catch {
        /* an older iOS */
      }
    const ctx = (this.ctx = new AudioContext({ latencyHint: 'interactive' })),
      sr = ctx.sampleRate,
      squash = ctx.createDynamicsCompressor();
    squash.threshold.value = -15;
    squash.ratio.value = 6;
    squash.attack.value = 0.003;
    squash.release.value = 0.16;
    squash.connect(ctx.destination);
    this.fx = ctx.createGain();
    this.song = ctx.createGain();
    this.air = ctx.createGain();
    for (const g of [this.fx, this.song, this.air]) g.connect(squash);
    // A small valley for sounds to ring in.
    const n = Math.round(sr * 1.3),
      ir = ctx.createBuffer(2, n, sr);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c);
      let lp = 0;
      for (let i = 0; i < n; i++) {
        const t = i / n;
        lp += (Math.random() * 2 - 1 - lp) * (0.5 - t * 0.38);
        d[i] = lp * Math.pow(1 - t, 2.6) * (i < sr * 0.012 ? 0 : 1);
      }
    }
    this.room = ctx.createConvolver();
    this.room.buffer = ir;
    const wet = ctx.createGain();
    wet.gain.value = 0.55;
    this.song.connect(this.room);
    this.room.connect(wet).connect(squash);
    const send = ctx.createGain();
    send.gain.value = 0.22;
    this.fx.connect(send).connect(this.room);
    this.noise = ctx.createBuffer(1, sr * 2, sr);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    for (const note of [40, 47, 54, 61, 68, 75, 82]) this.strings.push({ note, buf: this.string(note) });
    for (const note of [72, 84]) this.bells.push({ note, buf: this.bell(note) });
    this.ambience();
    this.level();
    this.barAt = ctx.currentTime + 0.2;
    void ctx.suspend().catch(() => {});
  }
  /** A plucked string: a burst of noise going round and round a short loop, losing its edge each time. */
  private string(note: number): AudioBuffer {
    const ctx = this.ctx!,
      sr = ctx.sampleRate,
      f = 440 * Math.pow(2, (note - 69) / 12),
      len = Math.round(sr * (note < 55 ? 2.2 : note < 72 ? 1.7 : 1.2)),
      b = ctx.createBuffer(1, len, sr),
      o = b.getChannelData(0),
      N = sr / f,
      P = Math.floor(N),
      fr = N - P,
      line = new Float32Array(P + 1);
    let lp = 0,
      top = 0;
    for (let i = 0; i <= P; i++) {
      lp += (Math.random() * 2 - 1 - lp) * 0.42;
      line[i] = lp;
    }
    let i = 0,
      prev = 0;
    const keep = Math.pow(0.001, 1 / (f * (note < 55 ? 3.4 : 2.3)));
    for (let k = 0; k < len; k++) {
      const j = (i + 1) % (P + 1),
        a = line[i],
        c = line[j],
        v = a * (1 - fr) + c * fr,
        s = (v * 0.62 + prev * 0.38) * keep;
      prev = v;
      line[i] = s;
      o[k] = v;
      i = j;
      top = Math.max(top, Math.abs(v));
    }
    for (let k = 0; k < len; k++)
      o[k] = (o[k] / top) * Math.min(1, k / (sr * 0.002)) * Math.min(1, (len - k) / (sr * 0.12));
    return b;
  }
  private bell(note: number): AudioBuffer {
    const ctx = this.ctx!,
      sr = ctx.sampleRate,
      f = 440 * Math.pow(2, (note - 69) / 12),
      len = Math.round(sr * 1.9),
      b = ctx.createBuffer(1, len, sr),
      o = b.getChannelData(0);
    for (let k = 0; k < len; k++) {
      const t = k / sr,
        w = t * f * Math.PI * 2;
      o[k] =
        Math.min(1, t * 900) *
        (Math.sin(w) * 0.6 * Math.exp(-t * 2.4) +
          Math.sin(w * 2.756) * 0.2 * Math.exp(-t * 5.5) +
          Math.sin(w * 5.404) * 0.1 * Math.exp(-t * 13) +
          Math.sin(w * 2) * 0.09 * Math.exp(-t * 4)) *
        Math.min(1, (len - k) / (sr * 0.2));
    }
    return b;
  }
  private loop(rate = 1): AudioBufferSourceNode {
    const s = this.ctx!.createBufferSource();
    s.buffer = this.noise;
    s.loop = true;
    s.playbackRate.value = rate;
    s.start();
    return s;
  }
  private ambience(): void {
    const ctx = this.ctx!,
      filt = (type: BiquadFilterType, f: number, q: number) => {
        const x = ctx.createBiquadFilter();
        x.type = type;
        x.frequency.value = f;
        x.Q.value = q;
        return x;
      },
      gain = (v: number) => {
        const g = ctx.createGain();
        g.gain.value = v;
        return g;
      },
      lfo = (f: number, depth: number, to: AudioParam) => {
        const o = ctx.createOscillator(),
          g = gain(depth);
        o.frequency.value = f;
        o.connect(g).connect(to);
        o.start();
      };
    this.wind = gain(0);
    this.windTone = filt('bandpass', 420, 0.8);
    this.loop(0.7).connect(this.windTone).connect(this.wind).connect(this.air);
    lfo(0.11, 130, this.windTone.frequency);
    lfo(0.07, 0.012, this.wind.gain);
    this.hum = gain(0);
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.value = 73;
    o.connect(filt('lowpass', 210, 0.6))
      .connect(this.hum)
      .connect(this.air);
    o.start();
    lfo(3.1, 0.004, this.hum.gain);
    this.talk = gain(0);
    const band = filt('bandpass', 620, 1.5),
      wob = gain(0.6);
    this.loop(0.36).connect(band).connect(wob).connect(this.talk).connect(this.air);
    lfo(2.7, 0.3, wob.gain);
    lfo(0.9, 0.22, wob.gain);
    lfo(0.43, 210, band.frequency);
  }
  /** Call from any touch or key. Starts the audio, or wakes it after iOS has put it to sleep. */
  wake(): void {
    this.build();
    if (!this.ctx) return;
    this.touched = true;
    if (this.ctx.state !== 'running' && !this.quiet) void this.ctx.resume().catch(() => {});
  }
  get state(): string {
    return this.ctx?.state ?? 'none';
  }
  hush(on: boolean): void {
    this.quiet = on;
    if (!this.ctx) return;
    if (on) void this.ctx.suspend().catch(() => {});
    else if (this.touched) void this.ctx.resume().catch(() => {});
  }
  level(): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime,
      s = settings.sound,
      m = settings.music;
    this.fx.gain.setTargetAtTime(s * s * 0.95, t, 0.03);
    this.air.gain.setTargetAtTime(s * s * 0.8, t, 0.05);
    this.song.gain.setTargetAtTime(m * m * 0.95, t, 0.06);
  }

  // ---- Making noises ----

  private tone(
    f0: number,
    f1: number,
    t: number,
    vol: number,
    type: OscillatorType = 'sine',
    delay = 0,
    out: AudioNode = this.fx,
    attack = 0.004,
  ): void {
    const ctx = this.ctx!,
      at = ctx.currentTime + delay,
      o = ctx.createOscillator(),
      g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, at);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, at + t);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(vol, at + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, at + t);
    o.connect(g).connect(out);
    o.start(at);
    o.stop(at + t + 0.02);
  }
  private hiss(
    f0: number,
    q: number,
    t: number,
    vol: number,
    type: BiquadFilterType = 'bandpass',
    delay = 0,
    f1 = f0,
    out: AudioNode = this.fx,
    attack = 0.002,
  ): void {
    const ctx = this.ctx!,
      at = ctx.currentTime + delay,
      s = ctx.createBufferSource(),
      f = ctx.createBiquadFilter(),
      g = ctx.createGain();
    s.buffer = this.noise;
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(f0, at);
    f.frequency.exponentialRampToValueAtTime(f1, at + t);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(vol, at + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, at + t);
    s.connect(f).connect(g).connect(out);
    s.start(at, Math.random() * 1.4);
    s.stop(at + t + 0.02);
  }
  private sample(
    set: { note: number; buf: AudioBuffer }[],
    note: number,
    vol: number,
    delay = 0,
    out: AudioNode = this.fx,
    len = 0,
  ): void {
    const ctx = this.ctx!,
      at = ctx.currentTime + delay,
      k = set.reduce((a, b) => (Math.abs(b.note - note) < Math.abs(a.note - note) ? b : a)),
      s = ctx.createBufferSource(),
      g = ctx.createGain();
    s.buffer = k.buf;
    s.playbackRate.value = Math.pow(2, (note - k.note) / 12);
    g.gain.setValueAtTime(vol, at);
    if (len) g.gain.setTargetAtTime(0.0001, at + len, 0.09);
    s.connect(g).connect(out);
    s.start(at);
    if (len) s.stop(at + len + 0.7);
  }
  private pluck(note: number, vol: number, delay = 0): void {
    this.sample(this.strings, note, vol, delay);
  }
  private ding(note: number, vol: number, delay = 0): void {
    this.sample(this.bells, note, vol, delay);
  }
  /** Limits how often a sound repeats, so a crowd stays crisp instead of turning into noise. */
  private gate(id: string, gap: number): boolean {
    if (!this.ctx || this.ctx.state !== 'running' || settings.sound <= 0) return false;
    const t = this.ctx.currentTime;
    if (t - (this.last.get(id) ?? -9) < gap) return false;
    this.last.set(id, t);
    return true;
  }
  play(id: string, v = 1): void {
    if (this.ctx?.state !== 'running') return;
    const r = Math.random,
      G = (gap: number) => this.gate(id, gap),
      run = (ns: number[], step: number, vol: number, bell = false) =>
        ns.forEach((n, i) => (bell ? this.ding(n, vol, i * step) : this.pluck(n, vol, i * step)));
    switch (id) {
      case 'tick':
        if (G(0.03)) {
          this.pluck(76 + ((r() * 3) | 0) * 2, 0.16 * v);
          this.hiss(3800, 2, 0.02, 0.1 * v);
        }
        break;
      case 'pick':
        if (G(0.04)) {
          this.pluck(72, 0.24 * v);
          this.pluck(79, 0.18 * v, 0.035);
        }
        break;
      case 'shut':
        if (G(0.04)) {
          this.pluck(74, 0.17 * v);
          this.pluck(67, 0.17 * v, 0.04);
        }
        break;
      case 'paper':
        if (G(0.08)) {
          this.hiss(2600, 0.8, 0.13, 0.2 * v, 'bandpass', 0, 5200, this.fx, 0.05);
          this.pluck(67, 0.12 * v, 0.05);
        }
        break;
      case 'no':
        if (G(0.12)) {
          this.pluck(51, 0.45 * v);
          this.pluck(50, 0.42 * v, 0.09);
        }
        break;
      case 'start':
        if (G(0.1)) {
          this.pluck(67, 0.3);
          this.hiss(1800, 0.9, 0.22, 0.12, 'bandpass', 0, 3400, this.fx, 0.08);
        }
        break;
      case 'twig':
        if (G(0.07)) {
          this.hiss(1500 + r() * 1700, 5, 0.035, 0.34);
          this.tone(260 + r() * 80, 160, 0.05, 0.1, 'triangle');
        }
        break;
      case 'snap':
        if (G(0.15)) {
          this.pluck(79, 0.28);
          this.ding(84, 0.13, 0.03);
        }
        break;
      case 'cut':
        if (G(0.2)) {
          for (let i = 0; i < 5; i++) {
            const t = i * 0.17 + r() * 0.06;
            this.hiss(900 + r() * 600, 2, 0.12, 0.2, 'bandpass', t, 380);
            this.hiss(330, 0.7, 0.3, 0.4, 'lowpass', t + 0.16, 110);
            this.tone(92, 46, 0.17, 0.34, 'sine', t + 0.17);
          }
          run([60, 64, 67, 72], 0.11, 0.26);
        }
        break;
      case 'place':
        if (G(0.05)) {
          this.tone(170, 74, 0.15, 0.5);
          this.hiss(1100, 0.7, 0.12, 0.2, 'bandpass', 0, 400);
        }
        break;
      case 'build':
        if (G(0.12)) {
          for (const [t, f] of [
            [0, 1],
            [0.13, 1.12],
            [0.25, 0.94],
          ]) {
            this.hiss(2100 * f, 3, 0.045, 0.42, 'bandpass', t);
            this.tone(420 * f, 210, 0.07, 0.24, 'triangle', t);
          }
          this.tone(150, 62, 0.22, 0.5, 'sine', 0.36);
          run([67, 72, 76], 0.07, 0.24);
        }
        break;
      case 'undo':
        if (G(0.1)) run([76, 72, 67], 0.06, 0.22);
        break;
      case 'stamp':
        if (G(0.1)) {
          this.tone(130, 60, 0.13, 0.6);
          this.hiss(700, 0.8, 0.09, 0.4, 'lowpass', 0, 240);
          this.pluck(72, 0.18, 0.1);
        }
        break;
      case 'coin':
        if (G(0.055)) {
          const n = 79 + PENTA[(r() * 6) | 0];
          this.ding(n, 0.15 * v);
          this.ding(n + 5, 0.11 * v, 0.045);
          this.hiss(6500, 3, 0.03, 0.05 * v);
        }
        break;
      case 'till':
        if (G(0.09)) {
          this.hiss(5200, 2, 0.05, 0.09 * v);
          this.ding(84 + PENTA[(r() * 4) | 0], 0.09 * v, 0.03);
        }
        break;
      case 'flop':
        if (G(0.12)) {
          this.hiss(620, 0.7, 0.24, 0.34 * v, 'lowpass', 0, 190);
          this.tone(210, 90, 0.12, 0.16 * v, 'triangle');
        }
        break;
      case 'help':
        if (G(0.1)) {
          this.pluck(67, 0.28);
          this.pluck(74, 0.26, 0.07);
          this.ding(79, 0.16, 0.14);
        }
        break;
      case 'heart':
        if (G(0.2)) run([67, 71, 74, 79], 0.085, 0.27);
        break;
      case 'meet':
        if (G(0.2)) run([62, 67, 71, 74], 0.1, 0.27);
        break;
      case 'badge':
        if (G(0.25)) {
          run([76, 79, 84], 0.075, 0.2, true);
          this.pluck(60, 0.25);
        }
        break;
      case 'level':
        if (G(0.3)) {
          run([60, 64, 67, 72, 76, 79], 0.07, 0.26);
          this.ding(84, 0.24, 0.44);
          this.ding(91, 0.15, 0.52);
        }
        break;
      case 'fanfare':
        if (G(0.5)) {
          run([55, 60, 64, 67, 72], 0.1, 0.3);
          for (const n of [60, 64, 67, 72]) this.pluck(n, 0.24, 0.62);
          run([79, 84, 88], 0.09, 0.2, true);
          this.cheer(0.5, 0.5);
        }
        break;
      case 'cheer':
        if (G(0.3)) this.cheer(v, 0);
        break;
      case 'bell':
        if (G(0.4)) {
          this.ding(79, 0.36 * v);
          this.ding(79, 0.27 * v, 0.26);
          this.ding(84, 0.25 * v, 0.52);
        }
        break;
      case 'gate':
        if (G(0.2)) {
          this.tone(880, 880, 0.12, 0.13 * v, 'square');
          this.hiss(1500, 0.7, 0.3, 0.12 * v, 'bandpass', 0.08, 3000, this.fx, 0.05);
        }
        break;
      case 'lamps':
        if (G(0.4))
          [0, 1, 2, 3].forEach((i) => {
            this.hiss(2400, 5, 0.03, 0.26, 'bandpass', i * 0.13);
            this.ding(72 + i * 4, 0.12, i * 0.13 + 0.02);
          });
        break;
      case 'night':
        if (G(0.5)) run([74, 69, 66, 62], 0.2, 0.17, true);
        break;
      case 'evening':
        if (G(0.5)) run([79, 76, 72, 67], 0.16, 0.24);
        break;
      case 'open':
        if (G(0.3)) run([55, 62, 67, 71, 74], 0.08, 0.27);
        break;
    }
  }
  private cheer(v: number, delay: number): void {
    for (let i = 0; i < 5; i++) {
      const f = 480 + Math.random() * 700;
      this.hiss(
        f,
        2.2,
        0.7 + Math.random() * 0.4,
        0.13 * v,
        'bandpass',
        delay + Math.random() * 0.12,
        f * 1.5,
        this.fx,
        0.12,
      );
    }
  }

  // ---- The air, and the music ----

  /** Called every frame with how things are on the mountain. */
  mood(m: Mood): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const t = ctx.currentTime;
    this.music(m);
    if (t - this.moodAt < 0.3) return;
    this.moodAt = t;
    const day = m.phase === 'day' && m.speed > 0,
      hush = m.busy ? 0.5 : 1,
      to = (p: AudioParam, v: number, s = 0.7) => p.setTargetAtTime(v, t, s);
    to(this.wind.gain, (0.022 + 0.14 * m.wind * m.wind) * (m.phase === 'summer' ? 0.4 : 1) * hush);
    to(this.hum.gain, day ? Math.min(0.03, 0.012 + m.lifts * 0.003) * hush : 0);
    to(this.talk.gain, day ? Math.min(0.075, Math.sqrt(m.crowd) * 0.0058) * hush : 0);
    if (day && m.crowd > 2 && t > this.swishAt) {
      this.swishAt = t + 0.35 + Math.random() * Math.max(0.5, 5 - Math.sqrt(m.crowd) * 0.45);
      const f = 1800 + Math.random() * 1900;
      this.hiss(f, 1.1, 0.34 + Math.random() * 0.25, 0.028 * hush, 'bandpass', 0, f * 1.7, this.air, 0.12);
    }
    if (m.phase === 'summer' && t > this.swishAt) {
      this.swishAt = t + 1.5 + Math.random() * 5;
      const f = 2300 + Math.random() * 1500;
      for (let i = 0; i < 2 + Math.random() * 3; i++)
        this.tone(f, f * (1.12 + Math.random() * 0.2), 0.07, 0.022, 'sine', i * 0.12, this.air, 0.015);
    }
  }
  private pickTune(m: Mood): Tune {
    const list: Tune[] =
      m.phase === 'summer'
        ? ['meadow', 'kettle']
        : m.phase === 'day'
          ? ['tracks', 'lunch']
          : m.phase === 'title'
            ? ['kettle']
            : ['kettle', 'lamplight'];
    return list.find((x) => !this.lately.includes(x)) ?? list[0];
  }
  /** Writes the next bar shortly before it is due. A tune plays twice, then the mountain has a while to itself. */
  private music(m: Mood): void {
    const ctx = this.ctx!,
      t = ctx.currentTime,
      place = m.phase === 'night' ? this.place : m.phase;
    if (place !== this.place && place) {
      const was = this.place;
      this.place = place;
      const s = this.pickTune(m);
      if (!this.now || !(was === 'title' && s === this.now)) {
        this.now = null;
        this.restUntil = Math.min(Math.max(t + 1.4, this.barAt + 0.4), t + 4);
      }
    }
    if (settings.music <= 0) return;
    if (!this.now) {
      if (t < this.restUntil || !place) return;
      this.now = this.pickTune(m);
      this.lately = [this.now, ...this.lately].slice(0, 1);
      this.bar = 0;
      this.steps = 0;
      this.barAt = t + 0.1;
    }
    if (this.barAt < t - 0.25) this.barAt = t + 0.05;
    if (this.barAt > t + 0.4) return;
    const s = SONGS[this.now],
      e = 30 / s.bpm,
      at0 = this.barAt - t,
      when = (i: number) => at0 + i * e + (i % 2 ? s.swing * e : 0) + Math.random() * 0.007,
      out = this.song,
      k = s.soft;
    this.barAt += e * s.beats;
    const i = this.bar % s.bars.length,
      [bass, chord] = s.bars[i],
      cs = chord.split(' ').map(midi),
      low = midi(bass),
      round = Math.floor(this.bar / s.bars.length);
    this.sample(this.strings, low, 0.52 * k, when(0), out, e * 3.4);
    if (s.beats === 8)
      this.sample(this.strings, low + (i % 2 ? 7 : 0) - (low > 50 ? 12 : 0), 0.36 * k, when(4), out, e * 2.6);
    const hits = s.beats === 6 ? [2, 4] : s.voice === 'bell' ? [1, 2, 3, 5, 6, 7] : [2, 3, 6, 7];
    hits.forEach((h1, j) => {
      if (s.voice === 'bell') this.sample(this.strings, cs[j % cs.length], 0.15 * k, when(h1), out, e * 3);
      else
        for (const [q, c] of cs.entries()) this.sample(this.strings, c, 0.105 * k, when(h1) + q * 0.013, out, e * 1.5);
    });
    // The second time round, the tune is answered higher up. Its first eight bars are left to the strings alone.
    if (!(round === 1 && i < 4)) {
      let p = 0;
      for (const tk of s.lead[i].split(' ')) {
        const [n, l] = tk.split(':'),
          len = +l * e;
        if (n !== '-') {
          const q = midi(n),
            v = p === 0 ? 1.12 : 1;
          if (s.voice === 'pluck') {
            this.sample(this.strings, q, 0.44 * k * v, when(p), out, len * 1.6);
            if (round === 1) this.sample(this.bells, q + 12, 0.07 * k, when(p), out);
          } else if (s.voice === 'bell') this.sample(this.bells, q, 0.24 * k * v, when(p), out);
          else {
            this.tone(hz(n), hz(n), len * 0.96 + 0.06, 0.085 * k * v, 'triangle', when(p), out, 0.04);
            this.tone(hz(n) * 1.004, hz(n) * 1.004, len * 0.94 + 0.06, 0.03 * k, 'sawtooth', when(p), out, 0.05);
            this.tone(hz(n) * 2, hz(n) * 2, len * 0.9 + 0.05, 0.02 * k, 'sine', when(p), out, 0.05);
          }
        }
        p += +l;
      }
    }
    if (s.brush)
      for (let b = 0; b < s.beats; b++)
        this.hiss(
          b % 2 ? 6800 : 5200,
          0.8,
          b % 2 ? 0.05 : 0.09,
          (b % 2 ? 0.02 : 0.036) * k,
          'bandpass',
          when(b),
          7600,
          out,
          0.012,
        );
    this.bar++;
    this.steps++;
    if (this.steps >= s.bars.length * 2) {
      this.now = null;
      this.restUntil = this.barAt + 16 + Math.random() * 14;
      this.barAt += 1;
    }
  }
}
