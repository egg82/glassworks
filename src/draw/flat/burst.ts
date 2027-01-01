import { areaOf, middleOf } from '../../rules/breaking/sheet.ts';
import type { Point } from '../../rules/world.ts';
import { bitsOf } from '../bits.ts';
import type { Look, Shard, Shards } from '../shards.ts';
import { seenAt, type Lie } from './lie.ts';

/** Bits are the game's own shards, cut from flat pressed glass. Its size there is 0.92, which `near` undoes. */
const KIND = 'brick', NEAR = 1 / 0.92;
const swing = (by: number) => (Math.random() - 0.5) * 2 * by;

/** A plate's bits are this small where it met the floor, against the usual, and grow by as much again every so far from there, up to a most. The break runs through it this fast. */
const GROWS = { from: 0.45, every: 110, most: 4 } as const, BREAKS = 3600;
function platesBits(outline: Point[], usual: number, lie: Lie, from: Point): Point[][] {
  return bitsOf(outline, usual * GROWS.most).flatMap(part => {
    const [x, y] = seenAt(lie, ...middleOf(part));
    return bitsOf(part, usual * Math.min(GROWS.most, GROWS.from + Math.hypot(x - from[0], y - from[1]) / GROWS.every));
  });
}

/** Bursts an outline of the sheet into bits of about the `usual` area, thrown from a place in the room as hard as `push`. A plate goes from there outward. */
export function burst(shards: Shards, hue: number, lie: Lie, moves: readonly [number, number], outline: Point[], usual: number, from: Point, push: number, plate = false): void {
  const glass: Look = { id: Math.floor(Math.random() * 1e4), kind: KIND, hue };
  for (const bit of plate ? platesBits(outline, usual, lie, from) : bitsOf(outline, usual)) {
    const middle = middleOf(bit), area = areaOf(bit), [x, y, nearer] = seenAt(lie, ...middle), dx = x - from[0], dy = y - from[1], d = Math.hypot(dx, dy) + 16;
    const f = push * (0.3 + Math.random() ** 2 * 1.3) * Math.min(1.7, Math.max(0.6, (usual / area) ** 0.4));
    const shard: Shard = {
      glass, outline: bit.map(([u, v]): Point => [(u - middle[0]), (v - middle[1])]), middle: [0, 0], x, y,
      vx: moves[0] + (dx / d) * f + swing(60), vy: moves[1] + (dy / d) * f - Math.random() * 0.35 * push,
      turn: lie.turn, spin: swing(6), axis: lie.axis, tilt: lie.tilt, tumble: swing(13), wait: plate ? d / BREAKS : 0, resting: 0, flown: 0, near: NEAR * nearer,
      nearing: Math.random() < 0.03 ? 1 + Math.random() * 1.6 : 0, lane: Math.random() ** 1.7, sunk: Math.min(24, Math.sqrt(area) * 0.5), lies: [0, 0], laid: false,
    };
    shards.all.push(shard);
  }
}
