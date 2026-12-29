/**
 * Where the light is (Mintra + พี่เมฆ, 2026-12-29): the one place that knows it. The sky's own glow, the gold on the clouds,
 * the shafts, the first kiss, the pearls of 1 January, the rainbow and the Earth's shadow all ask here.
 *
 * Two things, kept apart:
 *   the sun itself    when it rises and sets, by the sky over Chiang Mai (season.ts). Nothing here changes a time
 *   the picture       where that is in our window: east on the left, west on the right, highest in the middle. This is
 *                     composed, not measured: a quiet arch for a small sky
 * Hours here are those of the painted sky, as everywhere behind the clock's light().
 */
import { RISE, SET, sunSides, today } from './season';

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** where the light comes up and goes down, as shares of the window's width */
export interface Course { rise: number; set: number }
/** the picture as it was composed */
export const COMPOSED: Course = { rise: 0.12, set: 0.88 };

/**
 * How far the light follows the seasons (0 = not at all, 1 = all the way): in June the sun over Chiang Mai rises and sets some
 * 25° north of due east and west, in December as far south. Our window looks south, so in summer the two places move apart,
 * in winter closer together, and in March and September they are where they were composed. 0.7 = B2, chosen by Mintra and
 * พี่เมฆ (2026-12-29): the seasons can be felt, and the light stays in the picture
 */
const SWING = 0.7;
/** local preview only (dev-sunway.ts) */
export const way = {
  swing: null as number | null,
  /** the sky held still (its light still settles); no shooting stars while the light is looked at */
  hold: false, noStars: false,
};
const swing = () => (import.meta.env.DEV && way.swing !== null ? way.swing : SWING);

/** the half circle from due east to due west lies between the two composed places: this much of the width for each degree */
const PER_DEGREE = (COMPOSED.set - COMPOSED.rise) / 180;
let of: unknown = null, by = 0, now = COMPOSED;
/** today's course; worked out once for each date. Both sides move by the same step (the day's two differ by a hair, less than
 *  a tenth of a percent), so the light always passes the middle of the window at its highest, at an even pace */
export function course(): Course {
  const k = swing(), t = k ? today() : null;
  if (!t?.on) return COMPOSED;
  if (t !== of || k !== by) {
    of = t; by = k;
    const [rise, set] = sunSides(...t.on, [t.rise, t.set]), out = k * PER_DEGREE * (90 - rise + set - 270) / 2;
    now = { rise: COMPOSED.rise - out, set: COMPOSED.set + out };
  }
  return now;
}

/** how far along its way it is: 0 as it rises, 1 as it sets (below 0 and above 1: before and after) */
export const along = (h: number) => (h - RISE) / (SET - RISE);

/** the light's place in the window. Before it rises and after it has set it waits where it will be, or was */
export function sunAt(h: number, W: number, H: number) {
  const q = clamp01(along(h)), c = course();
  return { x: W * (c.rise + (c.set - c.rise) * q), y: H * (1.02 - Math.sin(Math.PI * q) * 0.78), q };
}

/** Across from the sunset: the middle of the Earth's shadow, a little further out than the sunrise, on purpose. It is always
 *  half a turn away from the sun, so when the sunset moves to the right it moves to the right as well (it doesn't mirror it) */
const SHADOW = 0.06;
export const acrossFromSunset = () => SHADOW + course().set - COMPOSED.set;

/** The middle of the rainbow: it stands across the sky from the sun and wanders the other way, less far. (It is a midday one,
 *  as no real one is, and by then the sun is nearly back in its composed place: the seasons leave it alone) */
export const bowAt = (h: number) => 0.86 - 0.72 * clamp01(along(h));
