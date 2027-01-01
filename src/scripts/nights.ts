/**
 * Which night is it? Ordinary nights and special nights, from the visitor's own date.
 * A night is named by its evening: before 06:00 still counts as the evening before.
 */
import { isDay, thaiDay } from './daily';
import { nightEnds, season } from './season';

// the nights of our own: the mission log (15 Dec), Christmas Eve and Christmas night, and New Year's Eve. They keep their
// own shooting stars; the real meteor showers have seasons now (meteors.ts) and wait while one of these is on
const SPECIAL_NIGHTS = new Set(['12-15', '12-24', '12-25', '12-31']);
const CHRISTMAS_NIGHTS = new Set(['12-24', '12-25']);

/** the evening this night belongs to, as MM-DD. What's up in the sky stays until its night is really over (season.ts: in
 *  winter it's still dark at 06:00) */
const evening = (ends = 6) => {
  const d = new Date();
  if (d.getHours() + d.getMinutes() / 60 < ends) d.setDate(d.getDate() - 1);
  return `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

// local preview only (see the dev hooks in sky.ts): pretend tonight is a certain evening, null = the real date
let forced: string | null = null;
export const forceEvening = (mmdd: string | null) => { forced = mmdd; if (import.meta.env.DEV) season.day = mmdd && `2027-${mmdd}`; };
const tonight = () => forced ?? evening(nightEnds());

/** (15 Dec begins at midnight, like its greeting; the other nights at dusk) */
export const isSpecialNight = () => SPECIAL_NIGHTS.has(tonight()) || isMissionDay();
export const isChristmasNight = () => CHRISTMAS_NIGHTS.has(tonight());

// ───────── the calendar date (not the night): 25 December, 00:00–23:59 ─────────
const today = () => {
  const d = new Date();
  return `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
let forcedDay: string | null = null; // local preview only (?day=12-25)
export const forceDay = (mmdd: string | null) => { forcedDay = mmdd; if (import.meta.env.DEV) season.day = mmdd && `2027-${mmdd}`; };
/** local preview only: the pretended date, as a day number (daily.ts) */
export const pretendDay = () => (forcedDay ? Date.UTC(new Date().getFullYear() + 1, Number(forcedDay.slice(0, 2)) - 1, Number(forcedDay.slice(3))) / 86400000 : null);
export const isChristmasDay = () => (forcedDay ?? today()) === '12-25';
export const isNewYearDay = () => (forcedDay ?? today()) === '01-01';
/** 29, 30, 31 Dec (calendar date): one, two, three little stars around the hello smile. A countdown without a number:
 *  on 1 Jan they become the fireworks (page.ts) */
export const newYearStars = (): number => {
  const m = /^12-(29|30|31)$/.exec(forcedDay ?? today());
  return m ? Number(m[1]) - 28 : 0;
};
/** 30, 20, 3, 2 and 1 days before 25 Dec (25 Nov, 5, 22, 23, 24 Dec; Mintra, 2027-01-01): the days left, for the hello smile's
 *  little countdown; otherwise null. (Not 10: that is 15 Dec, the two shooting stars' own day.)
 *  Counted like the nights (Mintra, 2026-12-21): before 06:00 it's still the day before, so "one more sleep"
 *  starts at 06:00 on 24 Dec, once there really is just one sleep left. (25 Dec itself is the tree from 00:00.) */
export const daysToChristmas = (): number | null => {
  const t = forcedDay ?? evening();
  const left = Math.round((Date.UTC(2027, 11, 25) - Date.UTC(2027, Number(t.slice(0, 2)) - 1, Number(t.slice(3)))) / 86400000); // (any year: no 29 Feb in between)
  return [30, 20, 3, 2, 1].includes(left) ? left : null;
};
/** 15 Dec (calendar date): the two shooting stars greeting, and shooting star pairs always mint + lavender */
export const isMissionDay = () => (forcedDay ?? today()) === '12-15';
/** one quiet day in the year: a little gift opens instead of the hello smile, and the sky has clouds and a light of its
 *  own (undulatus.ts, daylight.ts). By the date in Thailand, for everyone, like 1 January's clouds (Mintra, 2026-12-27) */
export const isGiftDay = (ms = Date.now()) => (forcedDay ? forcedDay === '05-31' : isDay(thaiDay(ms), 5, 31));

// ───────── full moon nights (the evening nearest each full moon, Thai time) ─────────
// worked out with Meeus' algorithm and checked against Starwalk / USNO (2026-12-16): within a minute
const FULL_MOON_EVENINGS = new Set([
  '2026-12-23', // full 24 Dec 08:28
  '2026-12-24', // still as good as full, and the closest one since 2018: a second night for it (Mintra)
  '2027-01-22', '2027-02-20', '2027-03-22', '2027-04-20', '2027-05-20', '2027-06-18',
  '2027-07-18', '2027-08-17', '2027-09-15', '2027-10-15', '2027-11-13', '2027-12-13',
]);
const eveningYMD = () => {
  const d = new Date();
  if (d.getHours() + d.getMinutes() / 60 < nightEnds()) d.setDate(d.getDate() - 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
/** tonight the moon is full (a pretend evening, ?night=MM-DD, matches that date in any year) */
export const isFullMoonNight = () =>
  forced ? [...FULL_MOON_EVENINGS].some((d) => d.endsWith(forced!)) : FULL_MOON_EVENINGS.has(eveningYMD());
