/**
 * Which constellations are really up over Chiang Mai.
 *
 * The visitor's own date and clock are read as Chiang Mai's, the same way season.ts does it for the sun. From them: sidereal
 * time, then how high a group's stars stand. No tables, nothing to renew each year; leap years and New Year are ordinary days.
 */
import { LAT, LON, RAD, ZONE, dayNumber } from './season';

/** well placed: the whole shape clears the haze and the hills, and its middle stands properly up */
const LOWEST = 10, MIDDLE = 20;

/** J2000 → the sky of that year (good to a few hundredths of a degree for a century) */
const ofYear = (ra: number, dec: number, y: number): [number, number] =>
  [ra + y * (0.0128125 + 0.0055675 * Math.sin(ra * RAD) * Math.tan(dec * RAD)), dec + y * 0.0055675 * Math.cos(ra * RAD)];

export function isUp(stars: { ra: number; dec: number }[], hour: number, on?: [y: number, m: number, d: number]): boolean {
  const now = new Date();
  const d = dayNumber(...(on ?? ([now.getFullYear(), now.getMonth() + 1, now.getDate()] as const))) + (hour - ZONE) / 24; // days since J2000
  const turn = 280.46061837 + 360.98564736629 * d + LON;
  const high = (ra: number, dec: number) => {
    const [a, b] = ofYear(ra, dec, d / 365.25);
    return Math.asin(Math.sin(LAT * RAD) * Math.sin(b * RAD) + Math.cos(LAT * RAD) * Math.cos(b * RAD) * Math.cos((turn - a) * RAD)) / RAD;
  };
  const n = stars.length, mid = stars.reduce((s, p) => [s[0] + p.ra / n, s[1] + p.dec / n], [0, 0]);
  return high(mid[0], mid[1]) >= MIDDLE && stars.every((p) => high(p.ra, p.dec) >= LOWEST);
}
