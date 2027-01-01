/** How near the eye is, as the shaders have it. */
const EYE = 420;

/** How a flat piece lies: where the place `middle` of the sheet is, its turn, and how far it has tipped over about an axis. */
export interface Lie { x: number; y: number; turn: number; axis: number; tilt: number; middle: readonly [number, number] }

/** Where a place on the sheet is seen, for a piece that lies like this. The shaders do the same. */
export function seenAt(p: Lie, x: number, y: number): readonly [number, number, number] {
  const dx = x - p.middle[0], dy = y - p.middle[1], ax = Math.cos(p.axis), ay = Math.sin(p.axis), a = dx * ax + dy * ay, b = dy * ax - dx * ay;
  const over = b * Math.cos(p.tilt), nearer = 1 + (b * Math.sin(p.tilt)) / EYE, px = ax * a - ay * over, py = ay * a + ax * over, c = Math.cos(p.turn), s = Math.sin(p.turn);
  return [p.x + (px * c - py * s) * nearer, p.y + (px * s + py * c) * nearer, nearer];
}
