/**
 * A Little Sky to Keep: the roll of film in the little camera. 36 pictures, then a new one: 01 again.
 *
 * The roll stays in the camera: closing the tab or the browser doesn't take it out. All that is remembered is the last
 * picture's number and whether light got in ("7" or "7*"), on this device, and nothing is ever sent. Its chances are its own:
 * they come from the browser's crypto, never from Math.random, so a picture can't touch the clouds or the stars.
 */
export type Burn = 0 | 1 | 2; // none · amber edge · sprocket burn
export type Level = 'soft' | 'standard';
/** where the roll is: the last picture's number (0: a new roll), and whether light got into that one */
interface Roll { no: number; burnt: boolean }
/** one picture of it. The seed decides everything about its film, for as long as it's looked at */
export interface Frame { no: number; seed: number; burn: Burn; level: Level }

const EXPOSURES = 36;
/** how often a little light gets in: the first of every roll was half out of its tin already */
const FIRST = 0.3, OTHERS = 0.1, SOFT = 0.7, AMBER = 0.55;

/** the next picture. Never two with light in them one after the other, not from one roll to the next either */
function advance(last: Roll, luck: () => number): Frame {
  const no = (last.no % EXPOSURES) + 1, chance = no === 1 ? FIRST : OTHERS;
  const [a, b, c, seed] = [luck(), luck(), luck(), luck()]; // (always four, whatever comes of them)
  return { no, seed: Math.floor(seed * 4294967296) >>> 0, burn: !last.burnt && a < chance ? (b < AMBER ? 1 : 2) : 0, level: c < SOFT ? 'soft' : 'standard' };
}
/** between 0 and 1, and nobody else's */
function own() {
  try { return crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296; } catch { return (performance.now() * 997.13) % 1; }
}

const KEY = 'wykyk.film';
type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
const write = (r: Roll) => `${r.no}${r.burnt ? '*' : ''}`;
/** anything that isn't a picture of a roll is a new roll */
function read(raw: string | null | undefined): Roll {
  const m = /^(\d{1,2})(\*?)$/.exec(raw ?? ''), no = m ? Number(m[1]) : 0;
  return no >= 1 && no <= EXPOSURES ? { no, burnt: m![2] === '*' } : { no: 0, burnt: false };
}

/** the camera's memory: this browser; if it won't, this tab; if that won't either, for as long as the page is open */
function camera(stores: (() => Store)[]) {
  let mine: string | null = null, alone = false; // what this page knows: only used when nothing else remembers
  const now = () => {
    if (alone) return mine;
    let asked = false;
    for (const s of stores) try { const v = s().getItem(KEY); asked = true; if (read(v).no) return v; } catch { /* the next one */ }
    return asked ? null : mine;
  };
  const keep = (v: string | null) => {
    mine = v; alone = false;
    for (const [i, s] of stores.entries()) try {
      if (v === null) s().removeItem(KEY); else s().setItem(KEY, v);
      stores.slice(i + 1).forEach((o) => { try { o().removeItem(KEY); } catch { /* wasn't there */ } });
      return;
    } catch { /* the next one */ }
    alone = true;
  };
  return {
    /** one more picture taken. Looked up afresh every time: another tab may have taken one since. And a way to give it back
     *  if it turned out there was none (unless another tab has gone on from it) */
    next() {
      const before = now(), frame = advance(read(before), own), after = write({ no: frame.no, burnt: frame.burn > 0 });
      keep(after);
      let given = false;
      return { frame, giveBack: () => { if (!given && now() === after) keep(before); given = true; } };
    },
  };
}
const roll = camera([() => localStorage, () => sessionStorage]);
export const nextFrame = () => roll.next();
