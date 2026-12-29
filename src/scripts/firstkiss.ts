/**
 * First kiss of light (Mintra + พี่เมฆ, 2026-12-28). Some mornings, for a minute or two around sunrise, one of the clouds
 * that happen to be there catches the first light a little more beautifully than the others. Never announced.
 *
 * It's the golden lining of the evening (lining.ts) with another colour and another clock: the evening's own is not
 * touched. Which mornings, when, and how long is settled by the date alone; which cloud, by the clouds that are there. If
 * none is in a good place, there is none that morning. No cloud is ever added, moved, slowed down or redrawn, and on any
 * other morning nothing here is made or drawn. The hours are those of the painted sky (season.ts), sunrise is 05:48.
 */
import { PAD } from './breeze';
import type { PaletteId } from './daily';
import { clamp, cover, createLining, dice, mix, places, ramp, type CloudLike, type QuietEnv, type Spot } from './lining';
import { RISE, season } from './season';
import type { CloudWeather, RGB } from './sky';
import { sunAt } from './sunway';

/** local preview only (dev-kiss.ts) */
export const kiss = {
  off: false, force: false, broken: false, still: false, start: null as number | null, long: null as number | null,
  now: { t: 0, all: 0, left: 0, shown: 0, cloud: '', why: '' },
};

/** minutes from sunrise it may begin and must be over; how long one cloud is lit (s): mostly one to two minutes */
const FROM = -10, TILL = 25, LONG: [number, number] = [70, 150], LEAST = 45;
/** this share of the mornings may have one; the clouds and the weather have a say after that */
const CHANCE = 0.45, SEED = 1207;
const THROUGH: Record<CloudWeather, number> = { clear: 1, partly: 1, cloudy: 0.55, rain: 0 };

/** champagne, in each day's palette, and how much of it (gold on gold needs less) */
const TINT: Record<PaletteId, { c: RGB; much: number }> = {
  original: { c: [255, 233, 196], much: 1 },
  peach: { c: [255, 226, 198], much: 1 },
  lavender: { c: [255, 233, 215], much: 1 },
  aqua: { c: [255, 236, 221], much: 1 },
  candy: { c: [255, 228, 210], much: 0.95 },
  golden: { c: [255, 240, 207], much: 0.8 },
};
/** how strong: on the cloud, and the breath of it behind the cloud */
const LINE = 0.72, SILK = 0.85, HAZE = 0.09;
/** the clouds that carry it, how well, and how strong it is on them: on a thin sheet a patch of light shows sooner than on
 *  a heap. Any other kind just passes by: on grains it can't be seen, on a wide sheet it looks like a stain */
const TAKES: Record<string, { k: number; line: number }> = {
  cumulus: { k: 1, line: LINE }, altocumulus: { k: 0.9, line: LINE * 0.86 }, cirrus: { k: 0.85, line: SILK },
};
const kindOf = (c: CloudLike) => c.form?.kind ?? 'cumulus';

/** a morning (its day number on the visitor's own calendar, like the sunrise): the same answer for the same date */
export function morningOf(day: number) {
  const r = dice(Math.imul(day * 2 + 1 + SEED * 7919, 0x9e3779b1)), on = r() < CHANCE;
  const long = LONG[0] + (LONG[1] - LONG[0]) * (0.6 * r() + 0.4 * r());
  return { on, long, at: r(), seed: Math.floor(r() * 1e9) };
}
export const calendarDay = () => {
  const p = import.meta.env.DEV ? season.date : null, n = p ? new Date(`${p}T12:00`) : new Date();
  return Date.UTC(n.getFullYear(), n.getMonth(), n.getDate()) / 86400000;
};

interface Lit { c: CloudLike; spots: Spot[]; gone: boolean; silk: boolean }
interface Lent { dt: number; weather: CloudWeather; palette: PaletteId; quick: boolean; rest: boolean }

export function createFirstKiss() {
  let made: ReturnType<typeof createLining> | null = null; // (its sheets, only while they're needed)
  let day = NaN, plan = morningOf(0), begin = 0;
  let inside = false, t = 0, wait = 0, come = 1, age = 0, W = 0;
  let lit: Lit | null = null;
  let through = -1, tint: { c: RGB; much: number } | null = null;
  let ready: { rim: HTMLCanvasElement; c: CloudLike; a: number; x: number; y: number; col: RGB } | null = null;

  /** how long until its lit side leaves the sky (s) */
  const leftOf = (e: QuietEnv, c: CloudLike) => (e.still ? 1e6 : (e.W - c.x - c.w * 0.42) / Math.max(0.5, c.speed));
  function suits(e: QuietEnv, c: CloudLike, need: number) {
    const takes = TAKES[kindOf(c)];
    if (!takes) return 0;
    const { W, H } = e, stays = Math.min(e.there(c), e.later!(c, e.s.hour + (need * 0.7) / 3600)), a = stays * takes.k;
    if (stays < 0.45 || c.x < -0.18 * c.w || c.x < 8 - c.w * 0.3 || c.y + c.h * 0.5 < H * 0.02) return 0;
    const left = leftOf(e, c);
    if (left < Math.min(LEAST, need)) return 0;
    const x = c.x + c.w / 2, y = c.y + c.h * 0.6, sun = sunAt(e.s.hour, W, H);
    const heap = c.form || c.h / c.w > 0.3 ? 1 : 0.4, big = clamp(c.w / Math.min(W * 0.42, 420), 0.3, 1);
    const ux = (sun.x - x) / (Math.hypot(sun.x - x, sun.y - y) || 1);
    const met = Math.max(cover(e, x, y, c), cover(e, x + ux * c.w * 0.3, y + c.h * 0.2, c));
    const near = Math.max(...places(e).map((p) => Math.exp(-(((x - p.x) / p.rx) ** 4) - ((y - p.y) / p.ry) ** 4)));
    if (near > 0.6) return 0; // (behind the words the light keeps calm: it would hardly be seen)
    const far = Math.hypot((x - sun.x) / W, (y - sun.y) / H);
    return a * heap * big * (1 - 0.75 * near) * (1 - 0.8 * met) * Math.exp(-((far / 1.1) ** 2)) * (0.35 + 0.65 * clamp(left / need));
  }
  function choose(e: QuietEnv) {
    const r = dice(plan.seed), between = (a: number, b: number) => a + r() * (b - a), need = Math.max(1, plan.long - t / 1000);
    let best = 0.13, c: CloudLike | null = null;
    for (const o of e.clouds) { const k = suits(e, o, need); if (k > best) { best = k; c = o; } }
    if (!c) return false;
    // (the tip nearest the sun would shine like a little lamp: it gets less)
    const spots = Array.from({ length: 5 }, (_, i) => ({ u: 0.14 + 0.17 * i + between(-0.06, 0.06), w: between(0.14, 0.23), k: i ? between(0.55, 0.95) : between(0.42, 0.6), ph: r() * 6.28 }));
    lit = { c, spots, gone: false, silk: !!c.form && !c.form.map };
    return true;
  }
  function clear() {
    if (!inside && !made) return;
    inside = false; lit = null; ready = null; made = null; through = -1; tint = null;
  }

  function step(e: QuietEnv, L: Lent) {
    age += L.dt;
    if (import.meta.env.DEV && kiss.broken) throw new Error('kiss');
    const d = calendarDay();
    if (d !== day || import.meta.env.DEV) { day = d; plan = morningOf(d); }
    if (import.meta.env.DEV && kiss.long !== null) plan = { ...plan, long: kiss.long };
    const p = plan, last = TILL - p.long / 60;
    let on = p.on; begin = RISE + (FROM + p.at * (last - FROM)) / 60;
    if (import.meta.env.DEV) {
      on = !kiss.off && (kiss.force || on);
      if (kiss.start !== null) begin = RISE + kiss.start / 60;
    }
    const at = (e.s.hour - begin) * 3600000, all = p.long * 1000;
    if (import.meta.env.DEV) kiss.now = { t: at / 1000, all: all / 1000, left: lit ? leftOf(e, lit.c) : 0, shown: 0, cloud: lit ? `${kindOf(lit.c)}${lit.gone ? ' (gone)' : ''}` : '', why: kiss.now.why };
    if (!on || L.rest || at < 0 || at >= all) { if (import.meta.env.DEV) kiss.now.why = L.rest ? 'rests today' : on ? '' : 'none this morning'; return clear(); }
    if (!inside) { inside = true; t = at; wait = 8000; W = e.W; }
    // (the clock goes by whole seconds, the light doesn't)
    t = Math.abs(at - t) > 1600 ? at : t + L.dt + (at - t - L.dt) * Math.min(1, L.dt / 4000);
    if (W !== e.W) { W = e.W; lit = null; wait = 8000; } // (a new window: the clouds are laid out anew)
    const want = THROUGH[L.weather], to = TINT[L.palette], k = L.quick ? 1 : Math.min(1, L.dt / 15000);
    through = through < 0 ? want : through + (want - through) * k;
    tint = tint ? { c: mix(tint.c, to.c, k), much: tint.much + (to.much - tint.much) * k } : to;
    if (!lit && wait > 0 && age > 3200) { // (just opened: the weather and the clouds come first)
      wait -= L.dt;
      if (want && t < all - 12000 && choose(e)) come = t > 9000 ? 0 : 1; // already going on: it's simply there, softly
    }
    if (import.meta.env.DEV) kiss.now.why = lit ? '' : want ? 'no cloud in a good place' : 'rain';
    come = Math.min(1, come + L.dt / 2200);
    if (lit && (!e.clouds.includes(lit.c) || leftOf(e, lit.c) <= 0)) lit.gone = true; // (never on to another one)
  }

  /** light on the cloud itself */
  function over(g: CanvasRenderingContext2D, e: QuietEnv) {
    ready = null;
    if (!inside || !lit || !tint) return;
    const { c, spots, silk } = lit, u = t / 1000 / plan.long;
    const shown = lit.gone || u <= 0 || u >= 1 ? 0 : ramp(u, 0, 0.36) * (1 - ramp(u, 0.56, 1)) * ramp(leftOf(e, c), 0, 20) * ramp(come, 0, 1);
    const a = shown * through * tint.much * e.there(c);
    if (import.meta.env.DEV) kiss.now.shown = a;
    if (a < 0.002) return;
    made ??= createLining(300); // (it changes over minutes)
    const sun = sunAt(e.s.hour, e.W, e.H), dx = sun.x - c.x - c.w / 2, dy = sun.y - c.y - c.h / 2, n = Math.hypot(dx, dy) || 1, x = dx / n, y = dy / n;
    // before the sun is up it has a little of the horizon in it
    const col = mix(tint.c, e.s.s2, 0.22 * (1 - ramp(e.s.hour, RISE - 0.1, RISE + 0.2)));
    const rim = made.lining(e, lit, import.meta.env.DEV && kiss.still, 0, c, x, y, spots, e.still ? 0 : t, col, true, silk);
    if (!silk) ready = { rim, c, a: a * HAZE, x, y, col };
    g.save();
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = clamp(a * TAKES[kindOf(c)].line);
    try { g.drawImage(rim, c.x - PAD, c.y - PAD, c.w + PAD * 2, c.h + PAD * 2); } finally { g.restore(); } // (whatever happens, the sky gets its own pen back)
  }
  /** and a breath of it in the air behind it */
  function under(ctx: CanvasRenderingContext2D) {
    if (!ready || !made) return;
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.imageSmoothingQuality = 'high';
    try { made.haze(0, ctx, ready.rim, ready.c, ready.x, ready.y, clamp(ready.a), ready.col); } finally { ctx.restore(); }
  }
  return { step, over, under, dev: import.meta.env.DEV ? { get lit() { return lit; }, get begin() { return begin; }, get age() { return age; }, giveUp() { if (!lit) wait = 0; }, get plan() { return plan; }, reset() { clear(); }, score: (e: QuietEnv) => e.clouds.map((c) => [kindOf(c), +suits(e, c, plan.long).toFixed(2)]) } : null };
}
