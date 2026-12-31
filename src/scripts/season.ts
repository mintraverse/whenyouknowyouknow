/**
 * In the seasons of Chiang Mai (Mintra + พี่เมฆ, 2026-12-27): everyone has their own time, and everyone shares one season.
 *
 *   the visitor's own clock  →  this file  →  the hour the sky was painted for  →  the sky
 *
 * The sky's colours were made for one day, with the sun up at 05:48 and down at 18:42. This finds when the sun really
 * rises and sets in Chiang Mai on the visitor's own calendar date, as Chiang Mai's clock shows it, and reads those as hours
 * on the visitor's clock (sunset at 19:00 there is sunset at 19:00 in New York). Nothing is asked for, sent or stored.
 *
 * Only the light goes by this hour (clock.light() in sky.ts). Words, dates, the dial, the weather, the kinds of clouds and
 * the seasons of the shooting stars keep the time they always had, and nothing moves faster or slower because of it.
 */

export const LAT = 18.7883, LON = 98.9853; // Chiang Mai, as in scripts/fetch-weather.mjs
export const ZONE = 7; // hours; Thailand has no summer time
export const RAD = Math.PI / 180;
/** the sun's upper edge on the horizon, with the air bending its light */
const HORIZON = -0.833;

/**
 * When the sun stands `alt` degrees high in Chiang Mai on that calendar date (month 1–12), in hours on Chiang Mai's clock:
 * in the morning and in the evening. Meeus' low-precision sun (Astronomical Algorithms, ch. 25), good to well under a
 * minute here, for any year: leap years and New Year are ordinary days in it.
 */
export const dayNumber = (y: number, m: number, d: number) => Date.UTC(y, m - 1, d) / 86400000 - 10957.5; // days since J2000, at 00:00 UT
/** the sun at an hour of a day: how far north of the equator it stands (radians), and the equation of time (degrees) */
function sunOn(day: number, h: number) {
  const T = (day + (h - ZONE) / 24) / 36525;
  const M = (357.52911 + 35999.05029 * T) * RAD, L = 280.46646 + 36000.76983 * T, N = (125.04 - 1934.136 * T) * RAD;
  const C = (1.914602 - 0.004817 * T) * Math.sin(M) + 0.019993 * Math.sin(2 * M) + 0.000289 * Math.sin(3 * M);
  const lon = (L + C - 0.00569 - 0.00478 * Math.sin(N)) * RAD, tilt = (23.439291 - 0.0130042 * T + 0.00256 * Math.cos(N)) * RAD;
  const dec = Math.asin(Math.sin(tilt) * Math.sin(lon)), ra = Math.atan2(Math.cos(tilt) * Math.sin(lon), Math.cos(lon)) / RAD;
  return { dec, late: ((((L - 0.0057183 - ra) % 360) + 540) % 360) - 180 };
}
export function sunHours(y: number, m: number, d: number, alt = HORIZON): [rise: number, set: number] {
  const day = dayNumber(y, m, d);
  const find = (side: 1 | -1) => {
    let h = 12 + side * 6;
    for (let i = 0; i < 4; i++) { // (the sun moves on a little during the day)
      const { dec, late } = sunOn(day, h);
      const H = Math.acos((Math.sin(alt * RAD) - Math.sin(LAT * RAD) * Math.sin(dec)) / (Math.cos(LAT * RAD) * Math.cos(dec))) / RAD;
      h = 12 + ZONE - (LON + late) / 15 + (side * H) / 15;
    }
    return h;
  };
  return [find(-1), find(1)];
}
/** which way it rises and sets there that day, in degrees from north by east: 90 is due east, 270 due west. (sunHours gives
 *  the hours, so nothing is allowed for twice: the bending of the light is in HORIZON, once) */
export function sunSides(y: number, m: number, d: number, [rise, set] = sunHours(y, m, d)): [rise: number, set: number] {
  const day = dayNumber(y, m, d), from = (h: number) => Math.acos((Math.sin(sunOn(day, h).dec) - Math.sin(LAT * RAD) * Math.sin(HORIZON * RAD)) / (Math.cos(LAT * RAD) * Math.cos(HORIZON * RAD))) / RAD;
  return [from(rise), 360 - from(set)];
}

/** sunrise and sunset in the sky as it was painted: where sunway.ts has them */
export const RISE = 5.8, SET = 18.7;
/** the hours around them that move as one piece, never stretched: from the last of the night (04:18) until the morning is
 *  there (07:48), and from before golden hour (16:12) until it's dark (20:00) */
const DAWN: [number, number] = [1.5, 2], DUSK: [number, number] = [2.5, 1.3];

/** local preview only (dev-season.ts): the sky as it was, or a pretended date (YYYY-MM-DD) */
export const season = { off: false, date: null as string | null, day: null as string | null, broken: false };

interface Today { rise: number; set: number; /** the date it belongs to */ on?: [y: number, m: number, d: number] }
let key = -1, sun: Today | null = null;
/** today's sun; worked out once for each date, and again when the date has changed. null: the hours as they always were */
export function today(): Today | null {
  const p = import.meta.env.DEV ? season.date ?? season.day : null, n = p ? new Date(`${p}T12:00`) : new Date();
  const k = n.getFullYear() * 400 + n.getMonth() * 32 + n.getDate();
  if (k !== key) {
    key = k;
    try {
      const on: [number, number, number] = [n.getFullYear(), n.getMonth() + 1, n.getDate()], [rise, set] = sunHours(...on);
      sun = rise > 5 && rise < 7.6 && set > 17 && set < 19.8 ? { rise, set, on } : null; // (nothing else is possible there)
    } catch { sun = null; }
  }
  return import.meta.env.DEV && (season.off || season.broken) ? null : sun;
}

const ease = (t: number) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
/**
 * The hour the sky was painted for, for an hour of today. Dawn and dusk are only moved; the calm middle of the day and the
 * deep of the night give or take the difference, easing in and out of it, so the light never jumps, halts or turns back.
 * Midnight stays midnight: one date hands over to the next where both of them agree.
 */
export function lightOf(h: number, t = today()): number {
  if (!t) return h;
  const a = RISE - t.rise, b = SET - t.set;
  if (h < t.rise + DAWN[1]) return h + a * ease(h / (t.rise - DAWN[0]));
  if (h < t.set + DUSK[1]) return h + a + (b - a) * ease((h - t.rise - DAWN[1]) / (t.set - DUSK[0] - t.rise - DAWN[1]));
  return h + b * (1 - ease((h - t.set - DUSK[1]) / (24 - t.set - DUSK[1])));
}
/** when a night is over for what's up there (the full moon, the tree's star): 06:00 in the painted sky */
export const nightEnds = () => { const t = today(); return t ? 6 + t.rise - RISE : 6; };
