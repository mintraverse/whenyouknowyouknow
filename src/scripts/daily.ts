/**
 * Which sky today? One of the six palettes (palettes.ts), by the date in Thailand: the same for everyone, on every
 * device, all day long, and never announced. Nothing is stored, asked for or sent; it's only arithmetic on the date.
 *
 * The days come in rounds of six, counted from a fixed first day. Each round shows all six skies once, in a shuffled
 * order of its own: unlike any of the 60 rounds before it (about a year), and a sky always rests for at least two days
 * before it comes back, also where two rounds meet.
 *
 * Changing FIRST_DAY, SEED or the order of DAILY changes every day's sky: leave them alone once this is live.
 */
export const DAILY = ['original', 'peach', 'lavender', 'aqua', 'candy', 'golden'] as const;
export type PaletteId = (typeof DAILY)[number];

const DAY = 86400000;
const FIRST_DAY = Date.UTC(2026, 11, 24) / DAY; // 24 Dec 2026
const SEED = 1224;

/** the day in Thailand, as a day number (UTC+7 all year: no summer time) */
export const thaiDay = (ms = Date.now()) => Math.floor((ms + 7 * 3600000) / DAY);
/** the day where the visitor is, by their own clock. Only for the sky of 1 January (sky.ts): it comes with their own New Year */
export const visitorDay = (ms = Date.now()) => { const d = new Date(ms); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY; };
/** is this day (a day number) that date, in whatever year? */
export const isDay = (day: number, month: number, date: number) => { const d = new Date(day * DAY); return d.getUTCMonth() === month - 1 && d.getUTCDate() === date; };
/** is this day a 1 January? */
export const isFirstDay = (day: number) => isDay(day, 1, 1);

/** a small, well-known random generator (mulberry32): the same numbers in every browser */
let state = SEED;
const random = () => {
  state = (state + 0x6d2b79f5) | 0;
  let t = Math.imul(state ^ (state >>> 15), 1 | state);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
function shuffled() {
  const o = DAILY.map((_, i) => i);
  for (let i = o.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [o[i], o[j]] = [o[j], o[i]];
  }
  return o;
}

const rounds: number[][] = []; // worked out one after the other from the first day on, as far as needed
function round(n: number) {
  while (rounds.length <= n) {
    const last = rounds[rounds.length - 1];
    const lately = rounds.slice(-60).map(String);
    let o = shuffled();
    while (last && (o[0] === last[5] || o[0] === last[4] || o[1] === last[5] || lately.includes(String(o)))) o = shuffled();
    rounds.push(o);
  }
  return rounds[n];
}

/** the sky for a day number; a clock set before the first day (or absurdly far ahead) simply gets one of the known days */
export function paletteOf(day: number): PaletteId {
  const n = (((day - FIRST_DAY) % 21900) + 21900) % 21900; // 60 years
  return DAILY[round(Math.floor(n / 6))[n % 6]];
}
