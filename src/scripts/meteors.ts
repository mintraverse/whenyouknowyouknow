/**
 * A Little Wish Across the Sky: the seven big meteor showers of the year, and how often a shooting star comes.
 *
 * Real (IMO Meteor Shower Calendar 2027, with AMS and NASA): when each shower peaks, as the Sun's ecliptic longitude
 * (J2000); its first and last days; which showers are the busier, faster or slower ones; when in the night they're at
 * their best; which of them tend to leave a glowing train.
 * Ours (Mintra + พี่เมฆ, 2026-12-27): the colours, the seconds between two stars, how long one takes to cross, and the
 * place each shower seems to come from. Nothing is announced on the page.
 *
 * There is no table of dates. A shower belongs to a place on the Earth's way around the Sun, so asking where the Sun is
 * now says how far along each shower is: every year by itself, leap years and New Year included, the same for everyone.
 */
export type ShowerId = 'QUA' | 'LYR' | 'ETA' | 'PER' | 'ORI' | 'LEO' | 'GEM';
type RGB3 = [number, number, number];

export interface Shower {
  id: ShowerId;
  /** the Sun's longitude at the peak, and how far before and after it the first and last days are (1° is about a day) */
  peak: number; before: number; after: number;
  /** the shape of the season: a flat top (± degrees), then a quick part (`core` of it) and a slow part that fade away over
   *  so many degrees, before and after the peak */
  top: number; core: number; quick: [number, number]; slow: [number, number];
  /** seconds between two stars on the peak night, in its best hours */
  gap: [number, number];
  /** the hour (24 = midnight) it starts to get better and the hour it's at its best; how good the early evening is (0…1) */
  night: { from: number; best: number; early: number };
  /** where they seem to come from, from the middle of the sky, in widths of the sky (y < 0 = up) */
  from: [number, number];
  /** ms to cross, and how long its path is (1 = as always) */
  travel: [number, number]; path: number;
  /** its colour is in the tail and in the soft ring around the head; the head itself stays white */
  tail: RGB3; ring: RGB3; core3: RGB3;
  /** how much of the path the tail covers, how thick it is, how bright the star is */
  length: number; width: number; light: number;
  /** how often one is brighter than the rest, and how often one leaves a train */
  bright: number; train: number;
  /** tiny glints left along the way */
  glints?: boolean;
  /** px around it that still catch it */
  reach?: number;
  /** a calmer rhythm of its own: never closer than `least` seconds (ordinary ones in between count too), now and then
   *  (`often`) a real rest, so many times the longest gap, and a few seconds more after a pair */
  calm?: { least: number; often: number; rest: [number, number]; afterPair: [number, number] };
}

export const SHOWERS: Shower[] = [
  { id: 'QUA', peak: 283.15, before: 6.7, after: 8.6, top: 0.45, core: 0.85, quick: [0.7, 0.7], slow: [3, 3.5], gap: [20, 40],
    night: { from: 22, best: 29, early: 0.5 }, from: [0.55, -0.62], travel: [3500, 3900], path: 1,
    tail: [192, 222, 255], ring: [202, 228, 255], core3: [250, 253, 255], length: 0.3, width: 1.45, light: 1, bright: 0.18, train: 0 },
  { id: 'LYR', peak: 32.32, before: 8, after: 7.6, top: 0.45, core: 0.8, quick: [1.1, 1.1], slow: [4, 4], gap: [28, 50],
    night: { from: 21, best: 28, early: 0.6 }, from: [-0.5, -0.7], travel: [3500, 4000], path: 0.95,
    tail: [208, 192, 248], ring: [212, 200, 248], core3: [253, 251, 255], length: 0.3, width: 1.35, light: 0.92, bright: 0.07, train: 0 },
  { id: 'ETA', peak: 45.5, before: 16.3, after: 21.4, top: 0.8, core: 0.6, quick: [2.6, 3.6], slow: [8, 9], gap: [23, 43],
    night: { from: 24.5, best: 28.5, early: 0.35 }, from: [0.95, -0.4], travel: [3000, 3400], path: 1.08,
    tail: [122, 208, 230], ring: [150, 218, 236], core3: [248, 254, 255], length: 0.36, width: 1.35, light: 0.95, bright: 0.05, train: 0.35 },
  { id: 'PER', peak: 140, before: 25.3, after: 11.1, top: 0.45, core: 0.65, quick: [1.8, 1.4], slow: [12, 5], gap: [17, 35],
    night: { from: 21, best: 28, early: 0.6 }, from: [0.4, -0.8], travel: [3100, 3500], path: 1.05,
    tail: [133, 224, 212], ring: [150, 230, 219], core3: [250, 255, 254], length: 0.35, width: 1.5, light: 1.05, bright: 0.16, train: 0.32, glints: true },
  { id: 'ORI', peak: 208, before: 19, after: 16.8, top: 1, core: 0.5, quick: [2.5, 2.5], slow: [7, 7], gap: [25, 48],
    night: { from: 22, best: 28, early: 0.5 }, from: [-0.8, -0.5], travel: [3000, 3400], path: 1.1,
    tail: [150, 172, 242], ring: [174, 190, 242], core3: [251, 252, 255], length: 0.42, width: 1.05, light: 0.9, bright: 0.08, train: 0.25 },
  { id: 'LEO', peak: 235.27, before: 11.5, after: 12.7, top: 0.45, core: 0.7, quick: [1.1, 1.1], slow: [4, 4], gap: [30, 55],
    night: { from: 23.5, best: 29, early: 0.45 }, from: [0.9, -0.55], travel: [2700, 3000], path: 1.12,
    tail: [238, 243, 250], ring: [236, 241, 250], core3: [255, 255, 255], length: 0.4, width: 1.35, light: 1.05, bright: 0.12, train: 0.3, reach: 48 },
  { id: 'GEM', peak: 262.2, before: 10.1, after: 6.1, top: 0.9, core: 0.8, quick: [1.4, 0.7], slow: [4, 2], gap: [18, 29], calm: { least: 18, often: 0.11, rest: [1.2, 1.55], afterPair: [4, 8] },
    night: { from: 20, best: 25, early: 0.85 }, from: [-0.3, -0.75], travel: [4200, 4800], path: 0.95,
    tail: [255, 214, 142], ring: [255, 220, 160], core3: [255, 253, 246], length: 0.28, width: 1.6, light: 1.1, bright: 0.18, train: 0 },
];

/** seconds between two stars on an ordinary night */
const ORDINARY: [number, number] = [40, 90];
/** never closer together than this, ms from start to start (a pair counts as one) */
export const LEAST = 15000;

/** the Sun's ecliptic longitude (J2000), in degrees: Meeus' short formula, within 0.01°, about a quarter of an hour */
export function sunAt(ms: number): number {
  const T = (ms / 86400000 - 10957.5 + 69 / 86400) / 36525;
  const M = ((357.52911 + 35999.05029 * T) * Math.PI) / 180;
  const l = 280.46646 + 36000.76983 * T - 1.397 * T // (the last part: from the equinox of the date back to J2000)
    + (1.914602 - 0.004817 * T) * Math.sin(M) + 0.019993 * Math.sin(2 * M) + 0.000289 * Math.sin(3 * M) - 0.00569;
  return ((l % 360) + 360) % 360;
}

/** how far along a shower's season is at that moment: 0 outside it, 1 on the peak */
export function seasonOf(s: Shower, ms: number): number {
  const d = ((sunAt(ms) - s.peak + 540) % 360) - 180;
  const i = d < 0 ? 0 : 1, edge = i ? s.after : s.before, x = Math.abs(d);
  if (x >= edge) return 0;
  const far = Math.max(0, x - s.top);
  return (s.core * Math.exp(-far / s.quick[i]) + (1 - s.core) * Math.exp(-far / s.slow[i])) * Math.min(1, (edge - x) / (edge * 0.2));
}
/** …and how good this hour of the night is for it */
export function hourOf({ night: n }: Shower, hour: number): number {
  const h = hour < 12 ? hour + 24 : hour, t = Math.min(1, Math.max(0, (h - n.from) / (n.best - n.from)));
  return n.early + (1 - n.early) * t * t * (3 - 2 * t);
}

export interface Tonight { shower: Shower; season: number; strength: number }
export const tonightAt = (ms: number, hour: number): Tonight[] =>
  SHOWERS.map((shower) => { const season = seasonOf(shower, ms); return { shower, season, strength: season * hourOf(shower, hour) }; })
    .filter((t) => t.strength > 0.004).sort((a, b) => b.strength - a.strength);

/** seconds between two stars, from … to …: showers that overlap don't add up, the weaker ones only help a little */
export function gapRange(all: Tonight[]): [number, number] {
  const one = (k: 0 | 1) => {
    const base = 1 / ORDINARY[k];
    const more = all.map((t) => t.strength * (1 / t.shower.gap[k] - base)).sort((a, b) => b - a);
    return 1 / Math.min(1 / (k ? 29 : 15), base + (more[0] ?? 0) + 0.25 * more.slice(1).reduce((a, b) => a + b, 0));
  };
  return [one(0), one(1)];
}
/** ms from the start of one to the start of the next, at the very least */
export const leastOf = (all: Tonight[]) => Math.max(LEAST, (all[0]?.shower.calm?.least ?? 0) * 1000);
/** ms until the next one: never the same twice, and now and then the sky rests a little longer */
export function nextGap(all: Tonight[], pair = false): number {
  const [a, b] = gapRange(all), calm = all[0]?.shower.calm;
  if (calm) {
    const k = Math.min(1, all[0].strength); // (at the edges of its season it's an ordinary night)
    const s = Math.random() < 0.125 + (calm.often - 0.125) * k
      ? b * (1 + (rand(...calm.rest) - 1) * k + (1 - k) * rand(0, 0.45))
      : rand(a, b);
    return Math.max(leastOf(all), (s + (pair ? rand(...calm.afterPair) : 0)) * 1000);
  }
  const s = (a + (b - a) * Math.random()) * (Math.random() < 0.125 ? 1.2 + Math.random() * 0.25 : 1);
  return Math.max(LEAST, s * 1000);
}

/** which shower the next one belongs to; null = one of the ordinary ones that come all year */
export function pickShower(all: Tonight[], first = false): Tonight | null {
  if (!all.length) return null;
  const share = 0.85 * all[0].strength ** 0.42;
  if (Math.random() >= Math.min(0.9, share * (first ? 1.6 : 1))) return null;
  let r = Math.random() * all.reduce((a, t) => a + t.strength, 0);
  return all.find((t) => (r -= t.strength) <= 0) ?? all[0];
}
/** two together: only around a peak, about one time in twelve */
export const pairNow = (t: Tonight) => Math.random() < 0.085 * Math.min(1, Math.max(0, (t.season - 0.6) / 0.25));

/** how one star of a shower looks: like its sisters, never quite the same */
export interface Look {
  id: ShowerId; length: number; width: number; light: number; head: number; reach: number; glints: number[];
  /** ms its train stays after the star is gone (0 = none), and which way it sags */
  train: number; sag: number;
}
export interface Path { x: number; y: number; dx: number; dy: number }
const rand = (a: number, b: number) => a + Math.random() * (b - a);
const near = (c: RGB3, by: number): RGB3 => { const k = rand(-by, by); return c.map((v) => Math.min(255, Math.max(0, Math.round(v + (255 - v) * Math.max(0, k) - 14 * Math.max(0, -k))))) as RGB3; };

export function makeStar(s: Shower, W: number, H: number, beside?: Path) {
  const R = Math.max(W, 700), ox = W / 2 + s.from[0] * R, oy = H * 0.3 + s.from[1] * R;
  let path: Path, tries = 0;
  if (beside) { // the second of two: close by, from the same place
    const a = Math.atan2(beside.dy, beside.dx), off = rand(20, 46) * (Math.random() < 0.5 ? 1 : -1), k = rand(0.75, 0.95), b = a + rand(-0.03, 0.03), L = Math.hypot(beside.dx, beside.dy) * k;
    path = { x: beside.x - Math.sin(a) * off, y: beside.y + Math.cos(a) * off, dx: Math.cos(b) * L, dy: Math.sin(b) * L };
  } else do {
    const x = rand(0.06, 0.94) * W, y = rand(0.05, 0.32) * H;
    // away from where they come from, give or take 2°; the further from there, the longer the path
    const a = Math.atan2(y - oy, x - ox) + rand(-0.035, 0.035), away = Math.hypot(x - ox, y - oy) / R;
    const L = rand(0.24, 0.32) * R * s.path * Math.min(1.12, Math.max(0.72, 0.5 + away * 0.55));
    path = { x, y, dx: Math.cos(a) * L, dy: Math.sin(a) * L };
    // (stay in the upper sky, and mostly on the page)
  } while (++tries < 30 && (path.y + path.dy > 0.56 * H || path.x + path.dx < -0.04 * W || path.x + path.dx > 1.04 * W));
  const bright = !beside && Math.random() < s.bright;
  const light = s.light * (bright ? 1.22 : rand(0.8, 1.05));
  const look: Look = {
    id: s.id, length: s.length * rand(0.88, 1.14), width: s.width * (bright ? 1.25 : rand(0.85, 1.1)), light, head: bright ? 1.25 : rand(0.88, 1.06),
    reach: s.reach ?? 40,
    glints: s.glints ? Array.from({ length: 3 }, (_, i) => 0.3 + i * 0.2 + rand(-0.06, 0.06)) : [],
    train: !beside && Math.random() < s.train * (bright ? 1.6 : 1) ? rand(1800, 3200) : 0, sag: rand(3, 7) * (Math.random() < 0.5 ? 1 : -1),
  };
  return { ...path, travel: rand(...s.travel), melt: rand(600, 800), look, tint: { tail: near(s.tail, 0.14), core: s.core3, mid: near(s.ring, 0.14) } };
}

/** local preview only (dev-meteors.ts); the built site never looks at it */
export const review = {
  /** as if it were this moment, for the season */
  at: null as number | null,
  /** the system as it was before (every night) */
  old: null as ((mmdd?: string) => boolean) | null,
  /** the waiting goes this much faster; the stars themselves don't */
  hurry: 1,
  /** always this shower (or 'none': only ordinary ones) */
  only: null as ShowerId | 'none' | null,
  /** …also out of its season */
  held: null as Tonight | null,
  log: [] as { at: number; id: string; pair: boolean; train: boolean }[],
  most: 0,
};
