/**
 * Which clouds may pass by now? One long line of hours, the same for everyone, everywhere (Mintra, 2026-12-26).
 *
 * Each kind stays the main one for 2 to 4 hours, then the next takes over during 20 to 40 minutes around the border
 * between them (half and half on the border itself). It's only arithmetic on the time that has passed since a fixed
 * first moment, so nothing is stored, asked for or sent; midnight, the new year and 29 February are ordinary moments
 * in it. It says what kind there MAY be, never where or how: that stays different on every screen.
 *
 * It has numbers of its own, apart from the palettes (daily.ts) and the words (words.ts), so any sky can meet any cloud.
 * Only + - * / and whole numbers here (no sin or exp, which may differ a hair between browsers).
 *
 * Changing FIRST, SEED or any number below changes every hour's clouds: leave them alone once this is live.
 */
export type Kind = 'cumulus' | 'cirrus' | 'cirrocumulus' | 'altocumulus' | 'stratocumulus';
export interface Slot {
  n: number; kind: Kind;
  /** ms since 1970; it's the main kind from start to end */
  start: number; end: number;
  /** how long the next one takes to take over, in ms, half of it before `end` and half after */
  turn: number;
}

const MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR, THAI = 7 * HOUR;
const FIRST = Date.UTC(2026, 10, 30, 17, 23); // 1 Dec 2026, 00:23 in Thailand
const SEED = 5150;
const ROUND = 21900 * DAY; // 60 years: a clock set before the first moment simply gets some other known day

/**
 * How often each is wanted, of the time: cumulus 35, cirrus 25, altocumulus 20, stratocumulus 12, cirrocumulus 8 %.
 * No kind follows itself, which takes most from the commonest one; these numbers make up for that, so that over the
 * years the shares come out as wanted.
 */
const PULL: [Kind, number][] = [['cumulus', 49.3], ['cirrus', 23.1], ['altocumulus', 15.1], ['stratocumulus', 7.7], ['cirrocumulus', 4.8]];
/** the hour leans it a little, by the time in Thailand: at most this much more than usual for one kind */
const LEAN = 0.18;
const ramp = (v: number, a: number, b: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const during = (h: number, a: number, b: number) => ramp(h, a - 1, a + 1) * (1 - ramp(h, b - 1, b + 1));
export function leanOf(kind: Kind, h: number) {
  const k = kind === 'cirrus' ? during(h, 5.5, 10) : kind === 'cumulus' ? during(h, 10.5, 15) : kind === 'altocumulus' ? during(h, 15.5, 19) : 0;
  return 1 + LEAN * k;
}

let state = SEED;
const random = () => { // mulberry32, as in daily.ts
  state = (state + 0x6d2b79f5) | 0;
  let t = Math.imul(state ^ (state >>> 15), 1 | state);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

// worked out one after the other from the first moment on, as far as needed; only the latest stay in memory
let known: Slot[] = [], lately: Kind[] = [];
function more() {
  const last = known[known.length - 1], start = last ? last.end : FIRST;
  const long = (120 + Math.floor(random() * 121)) * MIN;
  const h = ((start + long / 2 + THAI) % DAY) / HOUR; // the hour in the middle of it
  // never the same again, nor the end of a little tune: A B A B, A B C A B C, A B C D A B C D
  const no = (k: Kind) => [1, 2, 3, 4].some((n) => k === lately[n - 1] && lately.slice(0, n - 1).every((x, i) => x === lately[n + i]));
  const all = PULL.map(([k, p]): [Kind, number] => [k, no(k) ? 0 : p * leanOf(k, h)]);
  let r = random() * all.reduce((n, [, p]) => n + p, 0);
  const kind = (all.find(([, p]) => (r -= p) < 0) ?? all.find(([, p]) => p > 0)!)[0];
  known.push({ n: last ? last.n + 1 : 0, kind, start, end: start + long, turn: (20 + Math.floor(random() * 21)) * MIN });
  lately = [kind, ...lately].slice(0, 7);
  if (known.length > 700) known = known.slice(-500);
}
let here = 0;
/** the part of the line this moment is in */
export function slotAt(ms: number): Slot {
  let t = ms;
  if (t < FIRST) t += Math.ceil((FIRST - t) / ROUND) * ROUND;
  if (!known.length || t < known[0].start) { known = []; lately = []; state = SEED; more(); }
  while (known[known.length - 1].end <= t) more();
  if (!(known[here]?.start <= t && t < known[here].end)) {
    let lo = 0, hi = known.length - 1;
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (known[mid].start <= t) lo = mid; else hi = mid - 1; }
    here = lo;
  }
  const s = known[here];
  return t === ms ? s : { ...s, start: s.start - (t - ms), end: s.end - (t - ms) };
}
/** how much of the sky's clouds may be of this kind now, 0…1 (all kinds together: 1) */
export function shareOf(kind: Kind, ms: number): number {
  const s = slotAt(ms);
  let own = s.kind === kind ? 1 : 0;
  const after = ms - s.start, left = s.end - ms;
  // (a part lasts at least two hours and a turn 40 minutes at most: only one of the two can be going on)
  if (after < 20 * MIN) {
    const p = slotAt(s.start - 1), k = ramp(after, -p.turn / 2, p.turn / 2);
    own = own * k + (p.kind === kind ? 1 - k : 0);
  } else if (left <= 20 * MIN) {
    const n = slotAt(s.end), k = ramp(-left, -s.turn / 2, s.turn / 2);
    own = own * (1 - k) + (n.kind === kind ? k : 0);
  }
  return own;
}

/** the time the clouds go by. It's simply now; only the local preview may move it, let it run faster, or hold one kind */
export const skyTime = {
  off: 0, since: 0, rate: 1, held: null as Kind | null,
  /** goes up each time it was moved by hand, so the sky looks again at once */
  moved: 0,
  /** the light goes by this time too (Thai time) */
  light: false,
  hour(): number { return ((this.now() / 3600000 + 7) % 24 + 24) % 24; },
  now(): number { const d = Date.now(); return import.meta.env.DEV ? d + this.off + (d - this.since) * (this.rate - 1) : d; },
  set(ms: number) { if (import.meta.env.DEV) { this.rate = 1; this.off = ms - Date.now(); this.moved++; } },
  run(rate: number) { if (import.meta.env.DEV) { this.off = this.now() - Date.now(); this.since = Date.now(); this.rate = rate; } },
};
export const shareNow = (kind: Kind, ms: number) => (import.meta.env.DEV && skyTime.held ? +(skyTime.held === kind) : shareOf(kind, ms));
