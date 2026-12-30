/**
 * First Light of Mintraverse: mother-of-pearl (nacreous) clouds, on 1 January only (Mintra, 2026-12-26).
 *
 * Once a year the whole sky lies under one thin veil of pearl (pearlveil.ts). About two and a half hours before sunrise there is a
 * thread of silver in it here and there; with the first light it takes its colours, keeps a hint of them all day, has them all
 * again at sunset, and goes grey and thin among the stars until two hours later. The same folds from morning to night. Nobody is
 * told. That day has no other cloud and no rainbow (sky.ts), and whatever the weather in Chiang Mai, this sky is the same.
 *
 * The day is the day in Thailand, like the palettes (daily.ts); the light is the page's own hour, so the sun on its dial
 * moves it too. It has dice of its own: the usual clouds and their timeline are the same with or without it. On every other
 * day, and in the middle of the night, nothing here is made or drawn.
 *
 * Looked at first: the WMO International Cloud Atlas (nacreous clouds: very marked irisation, most brilliant when the sun is
 * several degrees below the horizon; after the last colour thin and grey against the stars for up to about two hours, and the
 * same the other way round before sunrise: 1975 edition, II.6.1.3). The hours and the light are Mintra's and พี่เมฆ's choice
 * (2026-12-30): leave the numbers alone.
 */
import { isFirstDay, thaiDay } from './daily';
import { pretendDay } from './nights';
import { createVeil, rooms, type Lent } from './pearlveil';
import type { SkyState } from './sky';
import { skyTime } from './timeline';

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const ramp = (v: number, a: number, b: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

// ───────── the light on it ─────────
/** by the painted hour: how much of it is there, how much colour, and the one last warm colour before the light goes (or as it comes) */
const LIGHT: [number, number, number, number][] = [
  [4.65, 0, 0, 1], [4.95, 0.3, 0.2, 0.8], [5.25, 0.72, 0.75, 0.3], [5.55, 0.86, 1, 0.05], [6, 0.8, 0.8, 0], [6.5, 0.68, 0.46, 0], [7.5, 0.55, 0.2, 0], [9, 0.48, 0.12, 0],
  [15.2, 0.48, 0.12, 0], [16.6, 0.56, 0.22, 0], [17.3, 0.66, 0.42, 0], [17.85, 0.76, 0.66, 0], [18.25, 0.86, 0.9, 0], [18.5, 0.9, 1, 0], [18.8, 0.86, 1, 0.05], [19, 0.74, 0.8, 0.28], [19.2, 0.5, 0.5, 0.6], [19.45, 0.2, 0.25, 0.9], [19.7, 0, 0, 1],
];
/** The grey hours: what is left of the pearl before its first colour and after its last */
const SILVER = { much: 0.28, from: 3.45, full: 4.55, over: 5.02, back: 19.22, whole: 19.62, gone: 20.68 };
const silverAt = (h: number) => SILVER.much * (h < 12 ? ramp(h, SILVER.from, SILVER.full) * (1 - ramp(h, SILVER.full + 0.1, SILVER.over)) : ramp(h, SILVER.back, SILVER.whole) * (1 - ramp(h, SILVER.whole, SILVER.gone)));
function lightAt(h: number) {
  const silver = silverAt(h);
  if (h <= LIGHT[0][0] || h >= LIGHT[LIGHT.length - 1][0]) return { a: 0, p: 0, last: 1, silver };
  let i = 0;
  while (LIGHT[i + 1][0] < h) i++;
  const A = LIGHT[i], B = LIGHT[i + 1], t = (h - A[0]) / (B[0] - A[0]);
  return { a: lerp(A[1], B[1], t), p: lerp(A[2], B[2], t), last: lerp(A[3], B[3], t), silver };
}

// ───────── the day ─────────
const MELT = 90000; // ms: where it's light as the day turns in Thailand (abroad), it comes and goes as slowly as the palettes
const REST = 120000; // ms of night before its pictures are let go

/** local preview only: hold it there or away on any day (dev-nacre.ts), which one, and no waiting for the drawing */
export const pearls = { held: null as boolean | null, seed: 0, hurry: false, get now() { return up; }, state: { day: 0, due: false, here: 0 }, again() { up?.end(); up = null; } };
let up: ReturnType<typeof createVeil> | null = null;

export function createFirstLight() {
  let day = NaN, due = false, here = 0, rest = 0, mine = 0;
  /** @param away no frames for a while (the page was in the background): be right at once */
  return (g: CanvasRenderingContext2D, s: SkyState, lent: Lent, away: boolean) => {
    rooms.on = false;
    if (rooms.lost) return;
    const d = import.meta.env.DEV ? pretendDay() ?? thaiDay(skyTime.now()) : thaiDay(), first = Number.isNaN(day);
    if (d !== day) { day = d; due = isFirstDay(d); }
    const want = (import.meta.env.DEV ? pearls.held ?? due : due) ? 1 : 0;
    if (import.meta.env.DEV) pearls.state = { day: d, due, here };
    if (!want && !here) { if (up) { up.end(); up = null; } return; } // every other day of the year
    here = first || away || (import.meta.env.DEV && pearls.held !== null) ? want : clamp(here + (want ? 1 : -1) * (lent.dt / MELT));
    const { a, silver } = lightAt(s.hour);
    if (!a && !silver) { // night: the usual sky
      here = want; // (nobody sees it turn)
      rest += lent.dt;
      if (up && rest > REST) { up.end(); up = null; }
      return;
    }
    rest = 0;
    const { line } = lent;
    line.a = lent.still || away || (import.meta.env.DEV && pearls.hurry) ? line.target : line.a + (line.target - line.a) * Math.min(1, lent.dt / 1200);
    mine ||= (Date.now() % 1e9) + 1; // (the same one for as long as the page is open)
    up ??= createVeil((import.meta.env.DEV && pearls.seed) || mine, lightAt);
    rooms.on = true;
    // (it's here one day a year: should anything ever go wrong with it, the sky goes on without it, and the usual clouds come back)
    try {
      up.draw(g, s, lent, ramp(here, 0, 1), import.meta.env.DEV && pearls.hurry);
    } catch (e) {
      if (import.meta.env.DEV) throw e;
      rooms.lost = true; rooms.on = false;
      g.globalAlpha = 1;
    }
  };
}
