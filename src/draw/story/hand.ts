/** Handwriting, one pen stroke after another. A letter stands on the line at 0 and is about 50 high, or 100 with its stem. */
const LETTERS: Record<string, readonly [wide: number, strokes: string]> = {
  ' ': [24, ''], '.': [16, 'M4 -4 L7 -1'], '+': [50, 'M22 -46 L19 -4 M2 -24 L40 -27'], '^': [40, 'M3 2 L21 -40 L36 0'],
  B: [60, 'M10 -92 C8 -60 8 -30 6 0 M0 -86 C30 -106 54 -88 44 -68 C38 -54 20 -52 12 -52 C44 -56 60 -34 45 -12 C34 3 12 2 2 -4'],
  P: [54, 'M10 -92 C8 -60 8 -30 6 0 M0 -84 C30 -108 58 -88 48 -64 C42 -48 22 -44 10 -46'],
  a: [50, 'M38 -40 C30 -52 4 -50 4 -22 C4 4 28 4 38 -20 M40 -48 C37 -30 34 -2 47 -3'],
  c: [41, 'M36 -40 C28 -54 4 -48 4 -22 C4 4 26 2 38 -9'],
  d: [52, 'M36 -40 C28 -52 4 -50 4 -22 C4 4 28 4 37 -20 M46 -98 C40 -60 34 -2 47 -3'],
  e: [42, 'M6 -24 C24 -24 38 -34 30 -44 C22 -54 4 -42 4 -20 C4 4 28 2 38 -10'],
  g: [48, 'M38 -40 C30 -52 4 -50 4 -24 C4 0 28 0 37 -20 M40 -48 C38 -20 38 10 32 28 C24 46 4 42 2 28'],
  i: [22, 'M8 -46 C6 -30 4 -12 8 -4 C10 0 16 -2 20 -6 M11 -68 L13 -65'],
  k: [45, 'M12 -96 C10 -60 8 -30 6 0 M36 -47 C28 -34 18 -28 10 -24 C20 -24 28 -6 42 -2'],
  l: [24, 'M14 -98 C10 -60 4 -20 10 -4 C12 0 18 -2 22 -8'],
  m: [66, 'M6 -46 C6 -30 4 -12 3 0 M5 -26 C12 -48 30 -56 28 -34 C27 -20 26 -8 25 0 M27 -26 C34 -48 54 -56 52 -32 C50 -16 48 -2 62 -4'],
  n: [45, 'M6 -46 C6 -30 4 -12 3 0 M5 -26 C12 -48 34 -56 32 -32 C30 -16 28 -2 42 -4'],
  o: [45, 'M22 -48 C-2 -48 -2 0 20 0 C42 0 42 -48 22 -48'],
  s: [36, 'M32 -44 C22 -54 6 -46 10 -34 C14 -24 32 -24 29 -10 C26 2 8 2 2 -6'],
  t: [33, 'M18 -78 C14 -50 10 -24 12 -8 C14 2 24 0 30 -6 M2 -50 L32 -53'],
  w: [64, 'M4 -46 C0 -20 4 0 14 -1 C24 -2 30 -22 32 -40 C28 -18 32 0 42 -1 C54 -3 60 -28 57 -47'],
  x: [42, 'M4 -45 C16 -42 24 -4 39 -2 M36 -47 C24 -34 12 -14 2 0'],
};
/** Longer than any stroke, so that a dash of this length can be drawn out along one. */
const LONGEST = 220;

/** How someone writes: the height of a small letter in the canvas's pixels, how far the letters lean and the line climbs, how thick the pen is, and how uneven it all is. */
export interface Hand { size: number; leans: number; climbs: number; pen: number; uneven: number; ink: string }

/** Writes a line that starts at a place. `part` is how much of it is there yet, from 0 to 1. */
export function write(on: CanvasRenderingContext2D, line: string, x: number, y: number, hand: Hand, part = 1): void {
  const k = hand.size / 50, strokes = [...line].reduce((n, c) => n + strokesOf(c).length, 0);
  let left = part * strokes, along = 0;
  [...line].forEach((c, i) => {
    const off = hand.uneven * Math.sin(i * 5.3 + 1), grows = 1 + hand.uneven * 0.02 * Math.sin(i * 3.1);
    on.save();
    on.transform(1, hand.climbs, 0, 1, x, y);
    on.transform(k * grows, 0, -hand.leans * k, k * grows, along * k, off * k);
    on.strokeStyle = hand.ink;
    on.lineWidth = hand.pen / k;
    on.lineCap = on.lineJoin = 'round';
    for (const s of strokesOf(c)) {
      if (left <= 0) break;
      on.setLineDash(left < 1 ? [left * LONGEST, LONGEST * 2] : []);
      on.stroke(new Path2D(s));
      left--;
    }
    on.restore();
    along += LETTERS[c]![0] + 5;
  });
}
const strokesOf = (c: string): string[] => LETTERS[c]![1].split(/ (?=M)/).filter(Boolean);
