/**
 * The other side of light (Mintra + พี่เมฆ, 2026-12-27; "Earth's Whisper"). Some evenings, across from the sunset: the
 * Earth's own shadow, low in the sky, and a breath of the last warm light resting on it, the Belt of Venus. Never announced.
 *
 * As it really is, the shadow rises opposite the sun just after it has set, blue-grey, highest straight across from it and
 * sinking to the horizon on both sides, with a rosy light along its upper edge. It climbs slowly, then faster, softens, and
 * is gone into the night. (Before sunrise the same thing happens backwards; the mornings here keep their first light as it is.)
 *
 * It's not a layer of colour: the gradient itself is worked out again, point by point, cooler and a little deeper below the
 * edge, with some of the horizon's own warmth lifted above it. Clouds, stars and the sun's glow come after it, as always.
 * On an evening without it, and at any other hour, not a pixel is touched. The hours are those of the painted sky (season.ts).
 */
import type { PaletteId } from './daily';
import { lab, rgb } from './palettes';
import { season } from './season';
import type { CloudWeather, RGB, SkyState } from './sky';
import { acrossFromSunset } from './sunway';

/** local preview only (dev-venus.ts) */
export const venus = { off: false, force: false, broken: false, now: { chance: 0, through: 0, shown: 0 }, cost: 0 };

/** exactly nothing up to 18:50 and from 19:16 on */
export const DUSK = { from: 18 + 50 / 60, full: 18 + 58 / 60, ebb: 19 + 3 / 60, to: 19 + 16 / 60 };

/** how colourful, and which hue (OKLCH degrees; below 0 = past red, towards violet, and -90 is blue). From warm to blue the
 *  colours always go the long way round, by rose and violet: straight across lies grey */
type CH = [c: number, hue: number];
/** the shadow, and the light on it, in each day's palette. own = how much of that light is only the warmth already there */
const TINT: Record<PaletteId, { shadow: CH; belt: CH; own: number; much: number }> = {
  original: { shadow: [0.06, -84], belt: [0.056, 8], own: 0, much: 1 },
  peach: { shadow: [0.058, -74], belt: [0.05, 24], own: 0.2, much: 0.9 },
  lavender: { shadow: [0.07, -72], belt: [0.056, -30], own: 0, much: 0.9 },
  aqua: { shadow: [0.056, -122], belt: [0.036, 14], own: 0, much: 0.9 },
  candy: { shadow: [0.064, -88], belt: [0.04, 0], own: 0.85, much: 0.45 },
  golden: { shadow: [0.052, -88], belt: [0.056, 44], own: 0.2, much: 0.95 },
};

/** the shadow's upper edge straight across from the sun, as it appears and as it goes (share of the sky's height), and how
 *  soft it is then */
const EDGE = [0.09, 0.34], SOFT = [0.12, 0.2];
/** the shadow: how much of its own hue, how much of the horizon's brightness goes, how much deeper still */
const COOL = 0.88, DIM = 0.62, DEEP = 0.012;
/** the light: how far above the edge, how wide below and above its middle, how much, how much of the horizon's brightness it
 *  carries up, how much of it is only the sky's own warmth */
const GAP = 0.05, UNDER = 0.09, OVER = 0.13, WARM = 0.27, LIFT = 0.17, OWN = 0.75;
/** how quickly it all thins out towards the sun's own side (straight across from it: sunway.ts) */
const THIN = 1.1;
const TOP = 0.86; // nothing of it ever gets higher than this

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (t: number) => { t = clamp(t); return t * t * (3 - 2 * t); };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

// ───────── which evenings ─────────
/** how much of it each weather lets through */
const THROUGH: Record<CloudWeather, number> = { clear: 1, partly: 0.88, cloudy: 0.42, rain: 0 };
/** this many evenings have none at all, whatever the weather */
const NONE = 0.56;
const SEED = 842;
/** an evening (its day number on the visitor's own calendar, like the sunset): 0 = none, else 0.5 … 1. Always the same
 *  answer for the same date; only arithmetic, and no part of anyone else's dice. Changing SEED or NONE changes them all */
export function chanceOf(day: number): number {
  let t = Math.imul(day * 2 + 1 + SEED * 7919, 0x9e3779b1);
  t = Math.imul(t ^ (t >>> 15), 1 | t);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  t = Math.imul(t ^ (t >>> 14), 0x2c1b3c6d);
  const u = ((t ^ (t >>> 15)) >>> 0) / 4294967296;
  return u < NONE ? 0 : lerp(0.5, 1, smooth((u - NONE) / (1 - NONE)));
}
const calendarDay = () => {
  const p = import.meta.env.DEV ? season.date : null, n = p ? new Date(`${p}T12:00`) : new Date();
  return Date.UTC(n.getFullYear(), n.getMonth(), n.getDate()) / 86400000;
};

// ───────── drawing ─────────
type Stops = [at: number, c: RGB][]; // the sky's own gradient, 0 top … 1 horizon
const lch = (c: RGB): [L: number, c: number, hue: number] => {
  const [L, a, b] = lab(c), h = (Math.atan2(b, a) * 180) / Math.PI;
  return [L, Math.hypot(a, b), h > 130 ? h - 360 : h];
};
const colourAt = (stops: Stops, y: number): RGB => {
  let i = 0;
  while (i < stops.length - 2 && stops[i + 1][0] <= y) i++;
  const [ya, A] = stops[i], [yb, B] = stops[i + 1], f = clamp((y - ya) / (yb - ya));
  return [lerp(A[0], B[0], f), lerp(A[1], B[1], f), lerp(A[2], B[2], f)];
};
const COLS = 33, ROWS = 129;

export interface Around {
  W: number; H: number; dt: number; weather: CloudWeather; palette: PaletteId;
  /** be right at once: less motion, or the page was in the background */
  quick: boolean;
  /** the day's palette is all there (false: one is melting into the next) */
  settled: boolean;
  /** a day with a light of its own: 1 January, 31 May (by the date in Thailand) */
  rest: boolean;
}

export function createVenus() {
  let small: HTMLCanvasElement | null = null, g: CanvasRenderingContext2D, px: ImageData;
  let through = -1, today = -1, was = '';
  let tint: number[] | null = null;

  /** work the lower sky out again, small; it's drawn large and soft */
  function paint(hour: number, k: number, [sc, sh, bc, bh, own, much]: number[], stops: Stops, shape: number) {
    // how far into the night: the shadow climbs slowly at first, then faster, and its edge melts
    const night = (hour - DUSK.from) / (DUSK.to - DUSK.from), airy = 1 + 0.45 * night;
    const edge = lerp(EDGE[0], EDGE[1], night ** 1.35), soft = lerp(SOFT[0], SOFT[1], night);
    const [Lh, hc, hh] = lch(stops[stops.length - 1][1]), Le = lab(colourAt(stops, 1 - edge))[0];
    // the horizon's own warmth. (Late in the Blue Hour it's cool by now: then there is nothing of its own to lift)
    const mine = (1 - (1 - own) * (1 - OWN)) * smooth((hh + 70) / 40);
    const tc = lerp(bc, Math.min(hc, 0.066), mine), th = lerp(bh, hh, mine);
    // a tall narrow screen sees only a part of the arch: a flatter one, that still leaves the sun its own side
    const wide = 1 + 0.55 * (1 - smooth((shape - 0.5) / 0.7));
    const middle = acrossFromSunset(), across = Array.from({ length: COLS }, (_, i) => {
      const far = Math.abs(i / (COLS - 1) - middle), up = Math.cos((clamp(far / wide) * Math.PI) / 2);
      return { h: up ** 0.55, a: smooth(up) ** THIN * (1 - 1.5 * (wide - 1) * smooth((far - 0.4) / 0.5)) };
    });
    let o = 0;
    for (let r = 0; r < ROWS; r++) {
      const y = 1 - TOP + (TOP * r) / (ROWS - 1), v = 1 - y;
      const base = colourAt(stops, y), [L, c, h0] = lch(base);
      const dark = 34 * smooth((0.62 - L) / 0.24); // (in the dusk a rose is a mauve: a warm one would turn brown)
      for (const { h, a } of across) {
        const E = edge * h, d = v - E - GAP * airy;
        const shadow = k * a * (1 - smooth((v - E + soft) / (2 * soft)));
        const light = k * a * much * Math.exp(-((d / ((d < 0 ? UNDER : OVER) * airy)) ** 2)) * (1 - smooth((v - 0.62) / 0.24));
        let out = base;
        if (shadow > 0.001 || light > 0.001) {
          const w1 = shadow * COOL, w2 = light * WARM;
          // (halfway from peach to blue the shadow is a dusty mauve, never a pink)
          const dusty = 1 - 0.36 * smooth((h0 - sh - 50) / 60) * Math.sin(Math.PI * w1) ** 1.5;
          const C = lerp(lerp(c, sc, w1) * dusty, tc * (1 - dark / 200), w2);
          const hue = (lerp(lerp(h0, sh, w1), th - dark, w2) * Math.PI) / 180;
          const l = L - (DIM * Math.max(0, L - Le) + DEEP) * shadow;
          out = rgb([l + LIFT * Math.max(0, Lh - l) * light, C * Math.cos(hue), C * Math.sin(hue)]);
        }
        px.data[o++] = out[0]; px.data[o++] = out[1]; px.data[o++] = out[2]; px.data[o++] = 255;
      }
    }
    g.putImageData(px, 0, 0);
  }

  return (ctx: CanvasRenderingContext2D, s: SkyState, e: Around, stops: Stops) => {
    // the weather, the date and the palette are followed all day long, so nothing ever jumps
    const clear = THROUGH[e.weather], chance = import.meta.env.DEV && venus.force ? 1 : e.rest ? 0 : chanceOf(calendarDay());
    through = e.quick || through < 0 ? clear : through + (clear - through) * Math.min(1, e.dt / 15000);
    today = e.quick || today < 0 || (import.meta.env.DEV && season.date) ? chance : today + (chance - today) * Math.min(1, e.dt / 22000);
    const c = TINT[e.palette], to = [...c.shadow, ...c.belt, c.own, c.much];
    tint = !tint || e.settled ? to : tint.map((v, i) => v + (to[i] - v) * Math.min(1, e.dt / 22000));
    if (import.meta.env.DEV) venus.now = { chance, through, shown: 0 };
    if (s.hour <= DUSK.from || s.hour >= DUSK.to || (import.meta.env.DEV && venus.off)) return;
    const k = smooth((s.hour - DUSK.from) / (DUSK.full - DUSK.from)) * (1 - smooth((s.hour - DUSK.ebb) / (DUSK.to - DUSK.ebb))) * today * through;
    if (import.meta.env.DEV) venus.now.shown = k;
    if (k < 0.004) return;
    if (import.meta.env.DEV && venus.broken) throw new Error('venus (on purpose)');

    const began = import.meta.env.DEV ? performance.now() : 0;
    if (!small) {
      const made = document.createElement('canvas');
      made.width = COLS; made.height = ROWS;
      g = made.getContext('2d')!;
      px = g.createImageData(COLS, ROWS);
      small = made;
    }
    const shape = e.W / e.H, now = `${shape.toFixed(2)}|${s.hour.toFixed(4)}|${k.toFixed(3)}|${acrossFromSunset().toFixed(4)}|${tint.map((v) => v.toFixed(4))}|${stops.map((x) => x[1].map((v) => v.toFixed(1)))}`;
    if (now !== was) { paint(s.hour, k, tint, stops, shape); was = now; }
    const y0 = Math.floor(e.H * (1 - TOP));
    ctx.drawImage(small, 0.5, 0.5, COLS - 1, ROWS - 1, 0, y0, e.W, e.H - y0);
    if (import.meta.env.DEV) venus.cost = performance.now() - began;
  };
}
