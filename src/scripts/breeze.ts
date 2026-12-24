/**
 * a little breeze.
 *
 * A mouse passing by, or a finger brushing across the sky, stirs the air a little, and the clouds there answer.
 * Nothing on the page says so and nothing is drawn for it: only the clouds themselves move (sky.ts).
 * It reaches only the puffs near the hand, each on its own; the rest of the cloud drifts on as ever.
 *
 * Whatever is pushed glides on for a moment, slows, and finds its way back to where it would have been. It moves like
 * something heavy in still air (critically damped), so it never bounces.
 */
/** local preview only: ?breeze=off, to compare */
export const breeze = { on: true };

export const reach = 9; // the furthest a puff is ever carried, px
const CALM = 1.3; // 1/s: the glide fades in ~0.4-0.8 s, and it's (nearly) home again in 3-4 s
const FULL = 1.15; // how far out (x the reach) more wind the same way stops adding anything: brushing again and again never piles up
/** how hard it blows for a hand this fast (px/s), 0…1. One smooth curve: slowly hardly anything, quickly a clear push that stops growing */
const force = (v: number) => Math.pow(v / (v + 700), 1.15) * (0.6 + (0.4 * v * v) / (v * v + 500 * 500));
export const PAD = 28; // room around a cloud for puffs that are carried out of it, px

/** something the wind can carry: how far it is from its place, and how fast it's going */
export interface Drift { x: number; y: number; vx: number; vy: number }
export const drift = (): Drift => ({ x: 0, y: 0, vx: 0, vy: 0 });

/** one breath of wind (ix, iy = its direction × how much of it lands here, 0…1) */
export function push(d: Drift, ix: number, iy: number, max: number) {
  const full = max * CALM * Math.E * 1.6; // the speed that carries it about as far as it may go
  // the further out it already is, the less more wind can do; wind the other way always works
  const out = Math.hypot(d.x, d.y);
  const more = ix * d.x + iy * d.y > 0 ? Math.max(0, 1 - out / (max * FULL)) : 1;
  d.vx += ix * full * more;
  d.vy += iy * full * more;
  const v = Math.hypot(d.vx, d.vy);
  if (v > full) { d.vx *= full / v; d.vy *= full / v; }
}

/** let it glide and come back; false once it's home (calm = a little quicker or slower than the rest) */
export function settle(d: Drift, dt: number, calm = 1): boolean {
  const w = CALM * calm, t = dt / 1000, e = Math.exp(-w * t);
  const px = d.vx + w * d.x, py = d.vy + w * d.y;
  d.x = (d.x + px * t) * e;
  d.y = (d.y + py * t) * e;
  d.vx = (d.vx - w * px * t) * e;
  d.vy = (d.vy - w * py * t) * e;
  if (Math.abs(d.x) + Math.abs(d.y) < 0.03 && Math.abs(d.vx) + Math.abs(d.vy) < 0.006) {
    d.x = d.y = d.vx = d.vy = 0;
    return false;
  }
  return true;
}

/** how much of where it is gets shown: true to it when small, and never past `max` */
export const kept = (d: Drift, max: number) => {
  const r = Math.hypot(d.x, d.y);
  return r < 0.001 || max <= 0 ? 1 : (max * Math.tanh(r / max)) / r;
};

// ───────── the hand ─────────
let from: { x: number; y: number } | null = null; // where the wind has been felt up to
let to: { x: number; y: number } | null = null;
let speed = 0; // px/s, smoothed
let lifted = false; // the hand has gone; the last of its wind is still to be felt
const rest = () => { lifted = true; };
const at = (x: number, y: number) => {
  if (lifted) { from = null; lifted = false; }
  from ??= { x, y };
  to = { x, y };
};

export interface Gust { x: number; y: number; ix: number; iy: number }
/** the wind since the last frame, as a few breaths along the hand's way (a quick swipe skips nothing under it) */
export function gusts(dt: number, radius: number): Gust[] {
  const dx = from && to ? to.x - from.x : 0, dy = from && to ? to.y - from.y : 0;
  const len = Math.hypot(dx, dy);
  speed += (len / Math.max(dt, 1) * 1000 - speed) * (1 - Math.exp(-dt / 70));
  const a = from;
  from = to;
  if (lifted) { from = to = null; lifted = false; }
  if (!a || len < 0.01) return [];
  const n = Math.min(14, Math.ceil(len / (radius / 3)));
  const k = force(speed) / radius / n;
  return Array.from({ length: n }, (_, i) => ({ x: a.x + (dx * (i + 0.5)) / n, y: a.y + (dy * (i + 0.5)) / n, ix: dx * k, iy: dy * k }));
}

export function mountBreeze(sky: HTMLElement) {
  // a mouse (or a pen in the air) only has to pass by. With a button down it counts only if it went down on the sky:
  // dragging the sun along its rail stirs nothing
  let mine = true;
  window.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'touch') mine = e.target === sky; });
  window.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    if (e.buttons && !mine) { rest(); return; }
    at(e.clientX, e.clientY);
  });
  document.documentElement.addEventListener('pointerleave', rest);
  window.addEventListener('blur', rest);

  // a finger: one, that started on the empty sky and has gone further than a tap does. Touch events, since the browser
  // takes the pointer ones away as soon as it wonders whether this is a scroll; passive, so nothing else is held up
  let start: { x: number; y: number } | null = null;
  let brushing = false;
  const stop = () => { start = null; brushing = false; rest(); };
  window.addEventListener('touchstart', (e) => {
    stop();
    if (e.touches.length === 1 && e.target === sky) start = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  }, { passive: true });
  window.addEventListener('touchmove', (e) => {
    if (!start || e.touches.length !== 1) { stop(); return; }
    const { clientX: x, clientY: y } = e.touches[0];
    if (!brushing && Math.hypot(x - start.x, y - start.y) < 12) return;
    brushing = true;
    at(x, y);
  }, { passive: true });
  window.addEventListener('touchend', stop, { passive: true });
  window.addEventListener('touchcancel', stop, { passive: true });
}
