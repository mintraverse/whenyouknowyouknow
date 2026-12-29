/**
 * A Little Sky to Keep: what the bars along the edge of our film say, by the real plan.
 *
 * The DX film edge code with a picture's number, 31 steps (ISO 1007:2000, adopted unchanged as GB/T 9185-2003 § 7.2; Kodak's
 * US 4,965,628; the same in the open readers ZXing and Zint). Two rows that touch:
 *   the clock, by the holes, alike on every film   11111 · 01 eleven times · 0111
 *   what it says, at the film's edge, steps 1–31   101010 · 7 kind of film · 0 · 4 which of that kind · 6 picture · 1 half (A) · 0 · 1 check · 0101
 * Highest bit first. The check makes the number of ones even. Only the picture, its half and the check ever change.
 */

/** a kind of film, and which of that kind: made up, and registered nowhere (I3A's last public list, February 2008; the Big
 *  Film Database, October 2026) */
const FILM = [41, 11];
const CLOCK = '11111' + '01'.repeat(11) + '0111';
const bits = (n: number, long: number) => n.toString(2).padStart(long, '0');

/** the two rows for one place on the roll: picture 7 is (7, 0), 7A is (7, 1) */
export function edgeCode(no: number, half: 0 | 1) {
  const says = bits(FILM[0], 7) + bits(FILM[1], 4) + bits(no & 63, 6) + half, check = [...says].filter((b) => b === '1').length % 2;
  return { clock: CLOCK, data: `101010${says.slice(0, 7)}0${says.slice(7)}0${check}0101` };
}
