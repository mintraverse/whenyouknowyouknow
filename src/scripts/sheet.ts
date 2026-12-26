/**
 * A cloud's picture may be larger than the cloud. Its size and place (x, y, w, h) say where the cloud is; its soft
 * strokes reach a little past that, and a picture cut to the same box would end them in a straight line. So a picture
 * has room for whatever reaches out, on each side as much as is needed, and remembers where in it the cloud's own box
 * lies. Everything that lays a picture down does it from here, and the cloud itself stays exactly where it was.
 */
type Sheet = HTMLCanvasElement;
/** room around the box, in the picture's own pixels (whole ones, so not a pixel of the cloud itself is moved) */
export interface Room { l: number; t: number; r: number; b: number }
export const NONE: Room = { l: 0, t: 0, r: 0, b: 0 };
interface Box { w: number; h: number; room: Room }
const boxes = new WeakMap<Sheet, Box>();

/** a picture for a box of w × h of its pixels, with room around it */
export function sheetFor(w: number, h: number, room: Room = NONE): Sheet {
  const c = document.createElement('canvas');
  c.width = w + room.l + room.r;
  c.height = h + room.t + room.b;
  boxes.set(c, { w, h, room });
  return c;
}
export const boxOf = (c: Sheet): Box => boxes.get(c) ?? { w: c.width, h: c.height, room: NONE };
/** how far a picture reaches past the left and right of its cloud, px on the screen */
export const reachOf = (c: Sheet | undefined, w: number) => { const b = c && boxes.get(c); return b ? { l: (b.room.l / b.w) * w, r: (b.room.r / b.w) * w } : { l: 0, r: 0 }; };
/** lay it down so that its box covers x, y, w, h */
export function lay(g: CanvasRenderingContext2D, c: Sheet, x: number, y: number, w: number, h: number) {
  const b = boxes.get(c);
  if (!b) g.drawImage(c, x, y, w, h);
  else g.drawImage(c, x - (b.room.l / b.w) * w, y - (b.room.t / b.h) * h, (c.width / b.w) * w, (c.height / b.h) * h);
}
/** the room a crowd of strokes needs around a box of w × h, at k pixels per px (rx, ry = how far a stroke reaches) */
export function roomFor(strokes: { x: number; y: number; rx: number; ry: number }[], w: number, h: number, k: number): Room {
  let l = 0, t = 0, r = 0, b = 0;
  for (const s of strokes) { l = Math.max(l, s.rx - s.x); r = Math.max(r, s.x + s.rx - w); t = Math.max(t, s.ry - s.y); b = Math.max(b, s.y + s.ry - h); }
  return { l: Math.ceil(l * k), t: Math.ceil(t * k), r: Math.ceil(r * k), b: Math.ceil(b * k) };
}
