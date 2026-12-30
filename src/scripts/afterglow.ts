/**
 * The light that stays a little after the sunset (Mintra + พี่เมฆ, 2026-12-29).
 *
 *   the long exhale    every evening the sun's own glow, no brighter than it was, goes amber → apricot → muted rose → dusty
 *                      violet, and settles, flatter and wider, into the Blue Hour. The amber stays a little first
 *   the second breath  some evenings, once more a little warmth: a wide soft rise of rose-gold over the place where the sun
 *                      went, at its best with the sun some 4° under the horizon, and gone by about 8°
 *
 * Both begin at nothing at 18:50 of the painted sky, so everything up to then is the sun's own glow, to the pixel. The place
 * is sunway.ts's. Not in the rain (the second breath not under heavy cloud either), nor on 1 January and 31 May.
 */
import type { PaletteId } from './daily';
import { lab, rgb } from './palettes';
import { SET, sunHours, today } from './season';
import type { CloudWeather, RGB, SkyState } from './sky';
import { sunAt } from './sunway';
import { chanceOf } from './venus';

/** local preview only (dev-afterglow.ts): a = the sun's own glow as it was, b = the long exhale, c = with the second breath */
export const after = { force: null as 'a' | 'b' | 'c' | null, now: { b: 0, c: 0 } };

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (t: number) => { t = clamp(t); return t * t * (3 - 2 * t); };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const css = (c: RGB, a: number) => `rgba(${c[0].toFixed(1)},${c[1].toFixed(1)},${c[2].toFixed(1)},${a.toFixed(4)})`;
const oklch = (L: number, C: number, hue: number): RGB => rgb([L, C * Math.cos((hue * Math.PI) / 180), C * Math.sin((hue * Math.PI) / 180)]);

/** minutes after sunset: where it may begin (18:50), and where the sun's own glow has always ended */
const FROM = 8, OUT = 46.44;
/** the sun's own amber (242, 160, 72 in sky.ts), as lightness, colour and hue */
const AL = 0.77185, AC = 0.14084, AH = 64.635, AA = 0.06033, AB = 0.12726;

/** the long exhale: minutes after sunset, how light, how colourful, which hue (OKLCH; below 0 = past red, towards violet) */
const WAY: [m: number, L: number, C: number, hue: number][] = [
  [FROM, AL, AC, AH], [14, 0.768, 0.116, 47], [20, 0.752, 0.09, 23], [26, 0.728, 0.074, -8], [32, 0.7, 0.066, -44], [40, 0.67, 0.062, -72], [OUT, 0.66, 0.06, -80],
];
/** it sets out a few minutes late, so the amber stays a little, and is back in step at +24. How many minutes, at most: a little
 *  more for Golden. (It never stops or turns back) */
const LAG: Record<PaletteId, number> = { original: 3, peach: 3, lavender: 3, aqua: 3, candy: 3, golden: 4 };
const lateBy = (m: number, most: number) => most * smooth((m - FROM) / (most * 1.65)) * (1 - smooth((m - 12) / 12));

/** which evenings have a second breath: one in five of those that could. The same answer for the same date, everywhere; only
 *  arithmetic, and no part of anyone else's dice (as in venus.ts). Changing SEED or OFTEN changes them all */
const SEED = 3141, OFTEN = 0.2;
const BREATHES: readonly PaletteId[] = ['original', 'peach', 'aqua', 'golden'];
function drawOf(day: number) {
  let t = Math.imul(day * 2 + 1 + SEED * 7919, 0x9e3779b1);
  t = Math.imul(t ^ (t >>> 15), 1 | t);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  t = Math.imul(t ^ (t >>> 14), 0x2c1b3c6d);
  return ((t ^ (t >>> 15)) >>> 0) / 4294967296;
}
/** everything but the weather, which is followed live. An evening with a Belt of Venus never has one */
export const breathes = (day: number, palette: PaletteId) => BREATHES.includes(palette) && !chanceOf(day) && drawOf(day) < OFTEN;

function wayAt(m: number) {
  let i = 0;
  while (i < WAY.length - 2 && WAY[i + 1][0] <= m) i++;
  const p = WAY[Math.max(0, i - 1)], a = WAY[i], b = WAY[i + 1], n = WAY[Math.min(WAY.length - 1, i + 2)];
  const span = b[0] - a[0], t = clamp((m - a[0]) / span), t2 = t * t, t3 = t2 * t;
  // (an even walk from one to the next, without a stop at each)
  const at = (k: 1 | 2 | 3) => {
    const s1 = i === 0 ? 0 : ((b[k] - p[k]) / (b[0] - p[0])) * span, s2 = i === WAY.length - 2 ? 0 : ((n[k] - a[k]) / (n[0] - a[0])) * span;
    return (2 * t3 - 3 * t2 + 1) * a[k] + (t3 - 2 * t2 + t) * s1 + (-2 * t3 + 3 * t2) * b[k] + (t3 - t2) * s2;
  };
  return [at(1), at(2), at(3)] as const;
}
/** each palette leans it a little: hue, and how colourful. (Candy never gets sweet, Aqua never turns brown) */
const LEAN: Record<PaletteId, [hue: number, much: number]> = {
  original: [0, 1], peach: [3, 1], lavender: [-12, 0.96], aqua: [-6, 0.88], candy: [2, 0.8], golden: [9, 1],
};
/** how much of it each weather lets through */
const THROUGH: Record<'b' | 'c', Record<CloudWeather, number>> = {
  b: { clear: 1, partly: 0.92, cloudy: 0.55, rain: 0 }, c: { clear: 1, partly: 0.9, cloudy: 0, rain: 0 },
};
/** the second breath: how strong at its best, and how strong on the clouds */
const AMP = 0.21, ON_CLOUDS = 0.48;
/** how well each kind of cloud catches it: the high thin ones are still in the sun when the low ones have lost it */
const CATCH: Record<string, number> = { cirrus: 1, cirrocumulus: 0.95, altocumulus: 0.7, undulatus: 0.45, cumulus: 0.32, stratocumulus: 0.22 };

/** when the sun stands that deep, in minutes after today's sunset */
let of: unknown = null, times = { best: 14, end: 29.5 };
export function timesOf() {
  const t = today();
  if (t !== of) {
    of = t;
    times = t?.on ? { best: (sunHours(...t.on, -4.1)[1] - t.set) * 60, end: (sunHours(...t.on, -7.8)[1] - t.set) * 60 } : { best: 14, end: 29.5 };
  }
  return times;
}

export interface Around { W: number; H: number; dt: number; weather: CloudWeather; palette: PaletteId; quick: boolean; rest: boolean; /** what the weather leaves of the sun's own light (weatherlight.ts) */ sun: number }

export function createAfterglow() {
  const through = { b: -1, c: -1 };
  let lean: [number, number] | null = null;
  let breath = 0, x0 = 0, tone = 0, late = -1, own = -1;
  const follow = (k: 'b' | 'c', e: Around) => {
    const to = THROUGH[k][e.weather];
    through[k] = e.quick || through[k] < 0 ? to : through[k] + (to - through[k]) * Math.min(1, e.dt / 8000);
  };
  /** an ellipse of light, from the middle out */
  function pool(ctx: CanvasRenderingContext2D, e: { W: number; H: number }, x: number, y: number, rx: number, ry: number, stops: [number, string][]) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(rx, ry);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    for (const [at, c] of stops) g.addColorStop(at, c);
    ctx.fillStyle = g;
    ctx.fillRect(-x / rx, -y / ry, e.W / rx, e.H / ry);
    ctx.restore();
  }

  /** the light in the air, in place of the sun's own glow. false: nothing of it now, the sky goes on as it is */
  function air(ctx: CanvasRenderingContext2D, s: SkyState, e: Around): boolean {
    follow('b', e); follow('c', e);
    const [h1, c1] = LEAN[e.palette];
    lean = !lean || e.quick ? [h1, c1] : [lean[0] + (h1 - lean[0]) * Math.min(1, e.dt / 8000), lean[1] + (c1 - lean[1]) * Math.min(1, e.dt / 8000)];
    late = late < 0 || e.quick ? LAG[e.palette] : late + (LAG[e.palette] - late) * Math.min(1, e.dt / 8000);
    // (decided by the date; it comes and goes slowly when the palette hands over)
    const n = today()?.on, day = n ? Date.UTC(n[0], n[1] - 1, n[2]) / 86400000 : 0, tonight = +(!!n && breathes(day, e.palette));
    own = own < 0 || e.quick ? tonight : own + (tonight - own) * Math.min(1, e.dt / 8000);
    const second = import.meta.env.DEV && after.force ? +(after.force === 'c') : own;
    breath = 0;
    if (import.meta.env.DEV) after.now = { b: 0, c: 0 };
    const m = (s.hour - SET) * 60;
    if ((import.meta.env.DEV && after.force === 'a') || e.rest || m <= FROM || m >= OUT || through.b <= 0) return false;

    // ───── the long exhale: as bright as it ever was, or less
    const { x, y } = sunAt(s.hour, e.W, e.H), k = through.b, w = m - lateBy(m, late), turn = smooth((w - FROM) / 26) * k;
    const [L, C, hue] = wayAt(w), on = smooth((w - FROM) / 8);
    const mine = lab(oklch(L, C * lerp(1, lean[1], on), hue + lean[0] * on));
    const col = rgb([lerp(AL, mine[0], k), lerp(AA, mine[1], k), lerp(AB, mine[2], k)]);
    const a = 0.55 * (1 - m / OUT) * e.sun, r = Math.max(e.W, e.H) * 0.55;
    pool(ctx, e, x, y, r * (1 + 0.42 * turn), r * (1 - 0.4 * turn), [
      [0, css(col, a)], [0.08, css(col, a * lerp(0.8, 0.9, turn))], [0.2, css(col, a * lerp(0.594, 0.62, turn))], [0.4, css(col, a * lerp(0.25, 0.27, turn))],
      [0.7, css(col, a * lerp(0.125, 0.06, turn))], [1, css(col, 0)],
    ]);
    if (import.meta.env.DEV) after.now.b = turn;
    if (second <= 0.002 || through.c <= 0) return true;

    // ───── the second breath: it comes up slowly, stays for a moment, and sinks again, wider
    const { best, end } = timesOf(), up = smooth((m - FROM) / (best - FROM)), down = smooth((m - best - 1.5) / (end - best - 1.5));
    breath = up * (1 - down) * through.c * second;
    if (import.meta.env.DEV) after.now.c = breath;
    if (breath < 0.002) return true;
    const cool = clamp((m - best) / (end - best), -0.4, 1);
    tone = cool; x0 = x;
    const tall = 0.5 * lerp(0.62, 1, up) * (1 - 0.28 * down), wide = Math.max(0.78 * e.W, 0.62 * e.H) * (1 + 0.18 * down);
    const amp = AMP * breath, stops: [number, string][] = [];
    for (let i = 0; i <= 12; i++) {
      // rose-gold low down, then rose, then a mauve that is nearly the sky's own; no edge anywhere
      const q = i / 12, f = (Math.exp(-3.2 * q * q) - Math.exp(-3.2)) / (1 - Math.exp(-3.2)) * (1 - q ** 6);
      const hq = lerp(46, -34, smooth(q / 0.85)) - 26 * cool + lean[0], cq = lerp(0.1, 0.062, smooth(q / 0.7)) * lean[1];
      stops.push([q, css(oklch(lerp(0.755, 0.66, q), cq, hq), amp * f)]);
    }
    pool(ctx, e, x, e.H * 1.01, wide, e.H * tall, stops);
    return true;
  }

  /** …and on the clouds that are high enough for it (on their own layer, only where there is cloud) */
  function clouds(l: CanvasRenderingContext2D, e: { W: number; H: number }, all: { w: number; h: number; form?: { kind?: string } }[], there: (c: never) => number) {
    if (breath < 0.01 || !lean) return;
    let sum = 0, of = 0;
    for (const c of all) { const a = there(c as never) * c.w * c.h; of += a; sum += a * (CATCH[c.form?.kind ?? 'cumulus'] ?? 0.3); }
    const a = of ? (sum / of) * breath * ON_CLOUDS : 0;
    if (a < 0.004) return;
    const near = oklch(0.8, 0.085 * lean[1], 44 - 24 * tone + lean[0]), far = oklch(0.74, 0.062 * lean[1], 12 - 26 * tone + lean[0]);
    pool(l, e, x0, e.H, Math.max(0.95 * e.W, 0.7 * e.H), e.H * 1.05, [[0, css(near, a)], [0.4, css(near, a * 0.8)], [0.72, css(far, a * 0.38)], [1, css(far, 0)]]);
  }
  return { air, clouds };
}
