/** local preview only: the shooting stars (meteors.ts).
 *  ?met=old (as it was) | new | none (ordinary ones only) | QUA LYR ETA PER ORI LEO GEM (only that shower)
 *  &on=2027-08-12 the evening, &h=22:00 the hour (before 06:00 = later that same night), &hurry=6 the waiting goes 6× faster */
import type { Tools } from './dev-clouds';
import { gapRange, review, SHOWERS, sunAt, tonightAt, type Shower, type ShowerId } from './meteors';
import { forceDay, forceEvening, isSpecialNight } from './nights';
import { clock } from './sky';

const OLD = new Set(['01-03', '04-22', '05-05', '08-12', '10-21', '11-17', '12-13', '12-14', '12-15', '12-24', '12-25', '12-31']);
const two = (n: number) => String(n).padStart(2, '0');
const ymd = (d: Date) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
/** the moment nearest to `near` when the Sun is `off` degrees from the shower's peak */
export function when(s: Shower, off: number, near: number): number {
  let t = near;
  for (let i = 0; i < 8; i++) t += ((((s.peak + off - sunAt(t) + 540) % 360) + 360) % 360 - 180) * 1.014561 * 86400000;
  return t;
}

export function mountMeteors({ q, row, keep, clear, dial }: Pick<Tools, 'q' | 'row' | 'keep'> & { clear(): void; dial(): void }) {
  let met = q.get('met') ?? 'new', on = q.get('on'), h = q.get('h') ?? '22:00';
  const all: { b: HTMLButtonElement; is: () => boolean }[] = [];
  const paint = () => { all.forEach((o) => o.b.classList.toggle('is-on', o.is())); tell(); };
  const pick = (add: ReturnType<typeof row>, text: string, is: () => boolean, fn: () => void) => all.push({ b: add(text, () => { fn(); go(); paint(); }) as HTMLButtonElement, is });
  /** is that evening, or the hours after its midnight, one of our own nights? */
  const ours = (d: string) => {
    const e = d.slice(5), next = new Date(`${d}T12:00`);
    next.setDate(next.getDate() + 1);
    return ['12-15', '12-24', '12-25', '12-31'].includes(e) || ymd(next).slice(5) === '12-15';
  };
  const go = () => {
    review.old = null; review.only = null;
    if (met === 'none' || SHOWERS.some((s) => s.id === met)) review.only = met as ShowerId;
    const s = SHOWERS.find((x) => x.id === met);
    review.held = s ? { shower: s, season: 0.3, strength: 0.3 } : null;
    if (on) {
      const [y, m, d] = on.split('-').map(Number), [hh, mm] = h.split(':').map(Number);
      const day = new Date(y, m - 1, d + (hh < 6 ? 1 : 0), hh, mm);
      review.at = day.getTime();
      forceEvening(on.slice(5));
      forceDay(ymd(day).slice(5));
      clear();
      clock.pretendNow(hh * 60 + mm);
      dial();
    }
    if (met === 'old') { const e = (on ?? ymd(new Date())).slice(5); review.old = () => OLD.has(e); }
    keep('met', met === 'new' ? null : met); keep('on', on); if (on) keep('h', h);
  };
  const kinds = row('stars');
  for (const [k, text] of [['new', 'new'], ['old', 'as before'], ['none', 'ordinary'], ...SHOWERS.map((s) => [s.id, s.id])]) pick(kinds, text, () => met === k, () => { met = k; });
  const season = row('season');
  const STAGES: [string, (s: Shower) => number][] = [['start', (s) => -s.before * 0.9], ['before', (s) => -Math.max(1.6, s.quick[0] * 1.4)], ['peak', () => 0], ['after', (s) => Math.max(1.6, s.quick[1] * 1.4)], ['end', (s) => s.after * 0.9]];
  let stage = '';
  for (const [text, off] of STAGES) pick(season, text, () => stage === text, () => {
    const s = SHOWERS.find((x) => x.id === met) ?? SHOWERS[3], near = new Date(`${on ?? '2027-07-01'}T12:00`).getFullYear();
    // the evening whose midnight is the closest
    stage = text;
    const at = when(s, off(s), when(s, 0, Date.UTC(near, 0, 1) + (((s.peak + 80) % 360) / 360) * 365.25 * 86400000));
    on = ymd(new Date(at - 12 * 3600000));
    // …but never one of our own nights: those keep their own stars (the Geminids' peak often meets 15 Dec)
    for (let i = 1; ours(on) && i < 4; i++) on = ymd(new Date(at - (12 + 24 * i) * 3600000));
  });
  const nights = row('our nights');
  for (const [d, text] of [['12-15', '15 Dec'], ['12-24', '24 Dec'], ['12-25', '25 Dec'], ['12-31', '31 Dec']]) pick(nights, text, () => on?.slice(5) === d, () => { on = `2027-${d}`; stage = ''; if (SHOWERS.some((s) => s.id === met)) met = 'new'; });
  const hours = row('hour');
  for (const t of ['20:00', '22:00', '00:00', '02:00', '04:00']) pick(hours, t, () => h === t, () => { h = t; on ??= ymd(new Date()); });
  const date = document.createElement('input');
  date.type = 'date';
  hours('▸ date', () => { if (date.value) { on = date.value; stage = ''; go(); paint(); } }).before(date);
  const wait = row('waiting');
  for (const k of [1, 6, 15]) pick(wait, k === 1 ? 'real' : `${k}× faster`, () => review.hurry === k, () => { review.hurry = k; keep('hurry', k === 1 ? null : String(k)); const w = window as unknown as { __shoot(): void; __wait(): void }; if (k === 1) w.__wait(); else w.__shoot(); });
  wait('one now ☄', () => (window as unknown as { __shoot(): void }).__shoot());
  const said = document.createElement('div');
  wait('', () => {}).replaceWith(said);
  function tell() {
    const t = tonightAt(review.at ?? Date.now(), clock.hour()), [a, b] = gapRange(t);
    if (on) date.value = on;
    said.textContent = review.old ? (review.old() ? 'special: 6–14 s' : '25–45 s') : isSpecialNight() ? 'our own night: 6–14 s, no showers' : `${t.map((x) => `${x.shower.id} ${(x.season * 100).toFixed(0)}%`).join(' · ') || 'no shower'} · ${a.toFixed(0)}–${b.toFixed(0)} s`;
  }
  review.hurry = Number(q.get('hurry')) || 1;
  (window as unknown as { __met: unknown }).__met = review;
  if (on || met !== 'new') go();
  paint();
  window.setInterval(tell, 5000);
}
