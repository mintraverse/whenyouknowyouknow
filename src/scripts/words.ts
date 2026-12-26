/**
 * Which words today? One of the 15 or 16 sets of each time of day (data/lines.ts), by the visitor's own date: everyone who
 * comes on the same day, at the same time of day, reads the same words. Nothing is stored, asked for or sent.
 *
 * The day of the words runs 05:00–04:59, so one late night keeps the same words on both sides of midnight.
 * Each time of day goes round its sets, every set once a round, each round in a new order. The same set always rests
 * at least 10 whole days, also where two rounds meet: in the next round it may move up 4 places at most (5 of 16).
 * Sets about the same thing (TOGETHER) keep off neighbouring days.
 * Special days say their own greeting instead, so the times of day they fill completely are skipped, not lost.
 *
 * Changing FIRST_DAY, SEED, LATE, REST, TOGETHER, a set's code or how many there are changes every day's words: leave them alone once this is live.
 * `node scripts/check-daily-words.mjs` prints the days and runs the checks.
 */
export type PhaseCode = 'M' | 'A' | 'S' | 'E' | 'L';

const DAY = 86400000;
const FIRST_DAY = Date.UTC(2026, 11, 1) / DAY; // 1 Dec 2026
const SEED = 751225; // its own, not the sky's (daily.ts)
const LATE = 12; // the late nights' own shuffle, chosen so the very first one (25 Dec 2026, after midnight) is L11 (Mintra)
const REST = 11; // days from a set to the same set again
const SPECIAL = [[1, 1], [5, 31], [12, 15], [12, 25]]; // the greetings in page.ts (dates: nights.ts)

/** codes that shouldn't come on neighbouring days */
const TOGETHER: Record<PhaseCode, string[]> = {
  M: ['01 13', '01 14', '03 09 16'],
  A: ['04 09', '05 07 16', '08 11 12', '06 15'],
  S: ['03 14', '10 17', '12 13'],
  E: ['02 06 08', '11 13 14'],
  L: ['01 03 05 06', '07 09', '08 13 18', '11 14 15', '10 17 19'],
};
const alike = (p: PhaseCode, a: string, b: string) =>
  TOGETHER[p].some((g) => g.split(' ').includes(a.slice(1)) && g.split(' ').includes(b.slice(1)));

/** days whose words were picked by hand (Mintra). Only that turn changes; every other day keeps its own */
const PICKED: Record<number, Partial<Record<PhaseCode, string>>> = {
  [Date.UTC(2026, 11, 26) / DAY]: { L: 'L19' },
};

/** the day the words belong to, as a day number, from the device's own date and time (before 05:00: the day before) */
export const wordsDay = (d = new Date()) =>
  Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY - (d.getHours() < 5 ? 1 : 0);

/** a small, well-known random generator (mulberry32): the same numbers in every browser */
const generator = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

/** how many of this phase's turns were left to a special day before this day. (Late night never is: one side of
 *  midnight is always an ordinary day) */
function skipped(p: PhaseCode, day: number) {
  if (p === 'L') return 0;
  let n = 0;
  for (let y = 2026; y <= new Date(day * DAY).getUTCFullYear(); y++) {
    for (const [m, d] of SPECIAL) {
      const x = Date.UTC(y, m - 1, d) / DAY;
      if (x >= FIRST_DAY && x < day) n++;
    }
  }
  return n;
}

/** each phase's rounds, worked out one after the other from the first day on, as far as needed */
const made = {} as Record<PhaseCode, { random: () => number; rounds: string[][] }>;
function round(p: PhaseCode, codes: string[], n: number) {
  const { random, rounds } = (made[p] ??= { random: generator(SEED * 31 + p.charCodeAt(0) * 7919 + (p === 'L' ? LATE : 0)), rounds: [] });
  const size = codes.length;
  while (rounds.length <= n) {
    const last = rounds[rounds.length - 1];
    let best: string[] = [];
    let fewest = Infinity;
    // a random order that keeps every rest; drawn again until no two neighbours are alike (or as few as can be)
    for (let tries = 0; tries < 400 && fewest > 0; tries++) {
      const o: string[] = Array(size).fill('');
      // the last ones of the round before choose first: they have the fewest places to go
      for (let i = size - 1; i >= 0; i--) {
        const free: number[] = [];
        for (let j = last ? Math.max(0, i - (size - REST)) : 0; j < size; j++) if (!o[j]) free.push(j);
        o[free[Math.floor(random() * free.length)]] = last ? last[i] : codes[i];
      }
      const row = last ? [last[size - 1], ...o] : o;
      const near = row.filter((c, i) => i && alike(p, row[i - 1], c)).length;
      if (near < fewest) { fewest = near; best = o; }
    }
    rounds.push(best);
  }
  return rounds[n];
}

/**
 * The code for a phase on a day (wordsDay). On a skipped turn (the sun moved to the morning just after a special day
 * has ended, before 05:00) it's the next one in line. A clock set before the first day, or absurdly far ahead, simply
 * gets one of the known days.
 */
export function codeOf(p: PhaseCode, codes: string[], day: number) {
  const picked = PICKED[day]?.[p];
  return picked && codes.includes(picked) ? picked : inTurn(p, codes, day);
}
/** the same, without the days picked by hand */
export function inTurn(p: PhaseCode, codes: string[], day: number) {
  const d = FIRST_DAY + ((((day - FIRST_DAY) % 36525) + 36525) % 36525); // 100 years
  const n = d - FIRST_DAY - skipped(p, d);
  return round(p, codes, Math.floor(n / codes.length))[n % codes.length];
}
