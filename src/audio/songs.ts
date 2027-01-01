/** The tunes. Each bar has a bass note, a chord, and a melody written as note:length in eighths. All composed for this game. */
export interface Song {
  name: string;
  bpm: number;
  beats: 6 | 8;
  swing: number;
  voice: 'pluck' | 'bell' | 'reed';
  soft: number;
  brush: boolean;
  bars: [string, string][];
  lead: string[];
}
const chords = (list: string): [string, string][] =>
  list.split('|').map((c) => {
    const [bass, ...rest] = c.trim().split(' ');
    return [bass, rest.join(' ')];
  });
const lines = (t: string): string[] =>
  t
    .trim()
    .split('\n')
    .map((l) => l.trim());
export const SONGS: Record<'kettle' | 'tracks' | 'lunch' | 'lamplight' | 'meadow', Song> = {
  kettle: {
    name: 'Kettle On',
    bpm: 98,
    beats: 6,
    swing: 0,
    voice: 'pluck',
    soft: 0.9,
    brush: false,
    bars: chords(
      'g2 b3 d4 g4|e2 b3 e4 g4|c3 c4 e4 g4|d3 a3 d4 f#4|g2 b3 d4 g4|b2 b3 d4 f#4|c3 c4 e4 g4|d3 a3 c4 f#4|e2 b3 e4 g4|c3 c4 e4 g4|g2 b3 d4 g4|d3 a3 d4 f#4|c3 c4 e4 g4|b2 b3 d4 g4|a2 a3 c4 f#4|g2 b3 d4 g4',
    ),
    lead: lines(`d5:2 b4:2 g4:2
      e5:3 d5:1 b4:2
      c5:2 e5:2 g5:2
      f#5:4 d5:2
      g5:2 d5:2 b4:2
      d5:3 b4:1 f#4:2
      e4:2 g4:2 c5:2
      d5:2 c5:2 a4:2
      b4:3 e5:3
      g5:2 e5:2 c5:2
      d5:3 b4:1 g4:2
      a4:4 -:2
      c5:2 b4:1 c5:1 e5:2
      d5:2 b4:2 g4:2
      a4:2 c5:2 f#4:2
      g4:4 -:2`),
  },
  tracks: {
    name: 'First Tracks',
    bpm: 112,
    beats: 8,
    swing: 0.14,
    voice: 'pluck',
    soft: 0.85,
    brush: true,
    bars: chords(
      'c3 c4 e4 g4|a2 c4 e4 a4|f2 c4 f4 a4|g2 b3 d4 g4|c3 c4 e4 g4|a2 c4 e4 a4|f2 b3 d4 f4|c3 c4 e4 g4|f2 c4 f4 a4|c3 c4 e4 g4|d3 a3 d4 f4|g2 b3 d4 f4|f2 c4 f4 a4|e2 b3 e4 g4|d3 b3 d4 f4|c3 c4 e4 g4',
    ),
    lead: lines(`e5:1 g5:1 -:1 g5:1 e5:2 c5:2
      a5:1 g5:1 e5:1 c5:1 e5:4
      f5:1 a5:1 -:1 a5:1 g5:2 f5:2
      d5:1 e5:1 f5:1 d5:1 g5:4
      e5:1 g5:1 -:1 g5:1 e5:2 c5:2
      a5:1 b5:1 c6:1 a5:1 g5:2 e5:2
      f5:2 e5:1 d5:1 b4:2 d5:2
      c5:4 -:4
      a4:1 c5:1 f5:2 a5:2 f5:2
      g5:1 e5:1 c5:2 e5:4
      f5:1 e5:1 d5:2 a4:2 d5:2
      g5:3 f5:1 d5:2 b4:2
      a5:2 f5:2 c5:2 f5:2
      g5:2 e5:2 b4:2 e5:2
      d5:1 e5:1 f5:2 g5:1 f5:1 d5:2
      c5:4 -:4`),
  },
  lunch: {
    name: 'The Long Lunch',
    bpm: 134,
    beats: 6,
    swing: 0,
    voice: 'reed',
    soft: 0.7,
    brush: true,
    bars: chords(
      'f2 a3 c4 f4|a2 a3 c4 f4|bb2 bb3 d4 f4|f2 a3 c4 f4|g2 bb3 d4 g4|c3 bb3 e4 g4|f2 a3 c4 f4|c3 g3 c4 e4|f2 a3 c4 f4|d3 a3 d4 f4|bb2 bb3 d4 f4|f2 a3 c4 f4|g2 bb3 d4 g4|c3 bb3 e4 g4|f2 a3 c4 f4|f2 a3 c4 f4',
    ),
    lead: lines(`c5:2 f5:2 a5:2
      g5:2 f5:2 c5:2
      d5:2 f5:2 bb5:2
      a5:4 f5:2
      g5:2 d5:2 g5:2
      bb5:2 a5:1 g5:1 e5:2
      f5:2 a5:2 c6:2
      g5:4 -:2
      c5:2 f5:2 a5:2
      a5:1 bb5:1 a5:2 f5:2
      d5:2 f5:2 bb5:2
      a5:2 g5:1 f5:1 c5:2
      bb4:2 d5:2 g5:2
      e5:2 g5:1 f5:1 e5:2
      f5:4 c5:2
      f5:4 -:2`),
  },
  lamplight: {
    name: 'Lamplight',
    bpm: 80,
    beats: 8,
    swing: 0,
    voice: 'bell',
    soft: 0.75,
    brush: false,
    bars: chords(
      'd3 a3 d4 f#4|b2 b3 d4 f#4|g2 b3 d4 g4|a2 a3 c#4 e4|d3 a3 d4 f#4|f#2 a3 c#4 f#4|g2 b3 d4 g4|a2 a3 c#4 e4|b2 b3 d4 f#4|g2 b3 d4 g4|d3 a3 d4 f#4|a2 a3 c#4 e4|g2 b3 d4 g4|f#2 a3 d4 f#4|a2 g3 c#4 e4|d3 a3 d4 f#4',
    ),
    lead: lines(`f#5:2 a5:2 d6:4
      b5:3 a5:1 f#5:4
      g5:2 b5:2 d6:2 b5:2
      a5:6 -:2
      f#5:2 a5:2 d6:2 e6:2
      c#6:3 a5:1 f#5:4
      g5:2 f#5:2 e5:2 d5:2
      e5:6 -:2
      d5:2 f#5:2 b5:4
      b5:2 a5:2 g5:4
      a5:2 f#5:2 d5:4
      e5:2 f#5:2 a5:4
      b5:2 g5:2 e5:2 g5:2
      a5:2 f#5:2 d5:4
      e5:2 g5:2 c#5:2 e5:2
      d5:6 -:2`),
  },
  meadow: {
    name: 'Goats in the Meadow',
    bpm: 156,
    beats: 6,
    swing: 0,
    voice: 'pluck',
    soft: 0.85,
    brush: true,
    bars: chords(
      'g2 b3 d4 g4|c3 c4 e4 g4|g2 b3 d4 g4|d3 a3 d4 f#4|g2 b3 d4 g4|c3 c4 e4 g4|d3 a3 c4 f#4|g2 b3 d4 g4|e2 b3 e4 g4|c3 c4 e4 g4|g2 b3 d4 g4|d3 a3 d4 f#4|e2 b3 e4 g4|c3 c4 e4 g4|d3 a3 c4 f#4|g2 b3 d4 g4',
    ),
    lead: lines(`g4:1 b4:1 d5:1 g5:2 d5:1
      e5:1 g5:1 e5:1 c5:3
      d5:1 b4:1 g4:1 b4:2 d5:1
      a4:1 b4:1 c5:1 a4:3
      g4:1 b4:1 d5:1 g5:2 a5:1
      b5:1 a5:1 g5:1 e5:3
      d5:1 e5:1 d5:1 c5:1 a4:1 f#4:1
      g4:3 -:3
      e5:1 g5:1 b5:1 g5:2 e5:1
      e5:1 d5:1 c5:1 g4:3
      b4:1 d5:1 g5:1 d5:2 b4:1
      a4:2 b4:1 a4:3
      g5:1 f#5:1 e5:1 b4:2 e5:1
      c5:1 e5:1 g5:1 e5:3
      f#5:1 e5:1 d5:1 c5:1 b4:1 a4:1
      g4:3 -:3`),
  },
};
export type Tune = keyof typeof SONGS;
const STEP: Record<string, number> = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
/** "f#4" or "bb3" as a pitch. */
export const midi = (n: string): number =>
  STEP[n[0]] + (n[1] === '#' ? 1 : n[1] === 'b' && n.length > 2 ? -1 : 0) + 12 * (Number(n[n.length - 1]) + 1);
export const hz = (n: string): number => 440 * Math.pow(2, (midi(n) - 69) / 12);
