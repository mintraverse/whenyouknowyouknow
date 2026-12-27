/**
 * Blue Hour, a little longer (Mintra + พี่เมฆ, 2026-12-27). "Lonely is fine, but not heavy."
 *
 * Between the last peach of the evening and the night, and again before the first pastel of the morning, the sky used to
 * blend its warm horizon straight into blue, and halfway between the two lies grey. Here the warmth goes the long way
 * round instead: peach, rose, violet, blue (and back again before the day), while the sky above leans to a soft indigo.
 *   evening  to stay with today a little longer: all of it ("Velvet Blue")
 *   morning  a new day about to begin: lighter, half of it ("Whisper"), and a golden first light stays as clear as it was
 *
 * It's not a layer over the sky: each height of the gradient, and the light on the clouds, moves its own hue. Each keeps
 * its own lightness (a little more light in the evening; exactly as much in the morning, when the small words need it).
 * The hours are those of the painted sky (season.ts moves them): exactly nothing up to 18:50 and from 05:36 on.
 */
import { lab, luminance, rgb } from './palettes';
import type { Band, RGB, SkyState } from './sky';

/** local preview only: the sky without it */
export const blue = { off: false };

type Part = Band | 'cTop' | 'cBot';
/** at an hour: how colourful, and which hue (OKLCH degrees; below 0 = past red, towards violet) */
type Stop = [h: number, c: number, hue: number];
interface Time {
  from: number; full: number; ebb: number; to: number;
  /** how far it goes, and how much of the day's palette it keeps */
  much: number; scent: number;
  way: Record<Part, Stop[]>;
  /** a little more light (none given: just as light as it was, whatever its hue) */
  lift?: Record<Part, number>;
}

const EVENING: Time = {
  from: 18 + 50 / 60, full: 19, ebb: 19.13, to: 19.36, much: 1, scent: 1,
  way: {
    top: [[19, 0.075, 270]],
    mid: [[19, 0.08, 272.5]],
    s1: [[18.9, 0.054, -48], [19.05, 0.062, -70], [19.25, 0.072, -86]],
    s2: [[18.9, 0.06, 6], [19.05, 0.058, -24], [19.2, 0.062, -60], [19.32, 0.07, -84]],
    hor: [[18.9, 0.082, 36], [19.05, 0.074, 20], [19.16, 0.064, -16], [19.36, 0.068, -80]],
    cTop: [[19, 0.06, 279]],
    cBot: [[18.9, 0.072, 34], [19.05, 0.058, 8], [19.16, 0.054, -30], [19.36, 0.06, -84]],
  },
  lift: { top: 0.01, mid: 0.016, s1: 0.024, s2: 0.028, hor: 0.024, cTop: 0.02, cBot: 0.024 },
};
const MORNING: Time = {
  from: 5.08, full: 5.26, ebb: 5.4, to: 5.6, much: 0.5, scent: 1.5,
  way: {
    top: [[5.3, 0.077, 270]],
    mid: [[5.3, 0.072, 270.5]],
    s1: [[5.1, 0.062, -80], [5.3, 0.058, -66], [5.55, 0.05, -60]],
    s2: [[5.1, 0.052, -56], [5.25, 0.052, -24], [5.4, 0.054, 6], [5.6, 0.054, 27]],
    hor: [[5.1, 0.05, -36], [5.22, 0.056, 4], [5.38, 0.066, 34], [5.6, 0.08, 51]],
    cTop: [[5.3, 0.056, 287]],
    cBot: [[5.1, 0.044, -30], [5.22, 0.048, 8], [5.38, 0.056, 40], [5.6, 0.072, 60]],
  },
};
/** a palette whose morning is golden (Golden Hour, Aqua Dream) keeps this much of its own first light, by height */
const GOLDEN: Partial<Record<Part, number>> = { hor: 0.8, s2: 0.65 };

/** how much of the day's palette stays in it, by height */
const SCENT: Record<Band, number> = { top: 0.3, mid: 0.4, s1: 0.36, s2: 0.44, hor: 0.42 };
/** no palette gets much more colourful than this */
const MOST = 0.076;
const BANDS = ['top', 'mid', 's1', 's2', 'hor'] as const;

const ease = (t: number) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
const along = (way: Stop[], h: number): [c: number, hue: number] => {
  let i = 0;
  while (i < way.length - 2 && way[i + 1][0] <= h) i++;
  const A = way[i], B = way[Math.min(i + 1, way.length - 1)], t = B === A ? 0 : ease((h - A[0]) / (B[0] - A[0]));
  return [A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t];
};
/** 1 when the day's morning horizon is gold rather than peach or rose (smoothly, for when one palette melts into another) */
const goldOf = (hor: RGB) => { const [, a, b] = lab(hor); return ease(((Math.atan2(b, a) * 180) / Math.PI - 60) / 14); };

/** @param clear how much of it the weather lets through (0…1)
 *  @param day the day's palette at a key hour of its evening or morning, and the usual sky there: what lies between them
 *  is the palette's own scent */
export function blueHour(s: SkyState, clear: number, day: (morning: boolean) => { its: Record<Band, RGB>; usual: Record<Band, RGB> }): SkyState {
  const T = [EVENING, MORNING].find((t) => s.hour > t.from && s.hour < t.to);
  if (!T || clear <= 0 || (import.meta.env.DEV && blue.off)) return s;
  const morning = T === MORNING;
  const much = ease((s.hour - T.from) / (T.full - T.from)) * (1 - ease((s.hour - T.ebb) / (T.to - T.ebb))) * T.much * clear;
  const { its, usual } = day(morning);
  const gold = morning ? goldOf(its.hor) : 0;
  const turn = (part: Part, c: RGB): RGB => {
    const w = much * (1 - gold * (GOLDEN[part] ?? 0));
    const [L, a, b] = lab(c);
    const [C, hue] = along(T.way[part], s.hour);
    let ta = C * Math.cos((hue * Math.PI) / 180), tb = C * Math.sin((hue * Math.PI) / 180);
    if (part in SCENT) {
      const p = lab(its[part as Band]), u = lab(usual[part as Band]), k = SCENT[part as Band] * T.scent;
      ta += (p[1] - u[1]) * k; tb += (p[2] - u[2]) * k;
      const far = Math.hypot(ta, tb), soft = far > MOST ? MOST + (far - MOST) * 0.25 : far;
      ta *= soft / far; tb *= soft / far;
    }
    const na = a + (ta - a) * w, nb = b + (tb - b) * w;
    let l = L + (T.lift?.[part] ?? 0) * w, out = rgb([l, na, nb]);
    if (!T.lift) {
      const want = luminance(c) * (1 - 0.03 * w / T.much); // (a breath under, so that no word is ever fainter for it)
      for (let i = 0; i < 2; i++) { l += (want - luminance(out)) / (3 * l * l); out = rgb([l, na, nb]); }
    }
    return out;
  };
  const out = { ...s, cTop: turn('cTop', s.cTop), cBot: turn('cBot', s.cBot) };
  for (const b of BANDS) out[b] = turn(b, s[b]);
  return out;
}
