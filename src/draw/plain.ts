import { BEAM, FLOOR, HAMMER_LINE, PIER, PLAY } from '../data/room.ts';
import { pathOf } from '../rules/hanging/ropes.ts';
import { PROFILES } from '../rules/moving/profile.ts';
import { GLASS } from '../data/glass.ts';
import type { Glass, World } from '../rules/world.ts';
import type { View } from './view.ts';

/** Stand-in drawing, until the lit room replaces it. */
const TINTS = ['#c4304a', '#d99a2b', '#3aa86a', '#4468d8'];

function outline(g: Glass): Path2D {
  const p = PROFILES[g.kind], s = GLASS[g.kind].scale, path = new Path2D(), slices = 40;
  for (const side of [1, -1]) {
    for (let i = 0; i <= slices; i++) {
      const y = p.top + ((p.foot - p.top) * (side > 0 ? i : slices - i)) / slices;
      path.lineTo(side * p.radius(y) * s, y * s);
    }
  }
  path.closePath();
  return path;
}

/** `part` is how far the frame lies between the last step and the next one. */
export function drawPlain(c: CanvasRenderingContext2D, view: View, world: World, part: number): void {
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.fillStyle = '#17110f';
  c.fillRect(0, 0, view.width, view.height);
  c.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
  c.fillStyle = '#2a211d';
  c.fillRect(-PIER, -view.y / view.scale, PIER, PLAY.height + view.y / view.scale);
  c.fillRect(PLAY.width, -view.y / view.scale, PIER, PLAY.height + view.y / view.scale);
  c.fillRect(-PIER, BEAM - 14, PLAY.width + 2 * PIER, 14);
  c.fillRect(-PIER, FLOOR, PLAY.width + 2 * PIER, PLAY.height - FLOOR);
  c.fillStyle = '#6b5a4c';
  c.fillRect(-60, HAMMER_LINE, 60, 6);
  c.fillRect(PLAY.width, HAMMER_LINE, 60, 6);
  c.strokeStyle = '#a5825a';
  c.lineWidth = 3;
  for (const r of world.ropes) {
    c.beginPath();
    for (const [x, y] of pathOf(r)) c.lineTo(x, y);
    c.stroke();
  }
  for (const g of world.glass) {
    const shape = outline(g);
    c.save();
    c.translate(g.ox + (g.x - g.ox) * part, g.oy + (g.y - g.oy) * part);
    c.rotate(g.oa + (g.a - g.oa) * part);
    c.fillStyle = TINTS[g.hue]!;
    c.globalAlpha = 0.6;
    c.fill(shape);
    c.globalAlpha = 1;
    c.strokeStyle = '#efe4d2';
    c.lineWidth = 2;
    c.stroke(shape);
    c.restore();
  }
}
