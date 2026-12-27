/** local preview only: 31 May (undulatus.ts, daylight.ts). ?day=05-31, ?rays=B|C|off (the light held at its gentle or its
 *  golden strength, or away), &t=2027-05-31T17:15 (any moment), &dawn (dawn to dusk in 90 s) */
import type { Tools } from './dev-clouds';
import { daylight } from './daylight';
import { skyTime } from './timeline';

export function mountGift({ q, row, keep }: Pick<Tools, 'q' | 'row' | 'keep'>) {
  const a = row('31 May light'), KINDS: [string, typeof daylight.held, string][] = [['', null, 'final'], ['B', 0, 'B all day'], ['C', 1, 'C all day'], ['off', 'off', 'none']];
  const bs = KINDS.map(([k, v, text]) => ({ v, b: a(text, () => { daylight.held = v; keep('rays', k || null); paint(); }) }));
  const paint = () => bs.forEach((o) => o.b.classList.toggle('is-on', o.v === daylight.held));
  daylight.held = KINDS.find(([k]) => k === (q.get('rays') ?? ''))?.[1] ?? null;
  const go = (t: string, dawn = false) => {
    const u = new URLSearchParams(location.search);
    u.set('day', '05-31'); u.set('t', `2027-05-31T${t}`); u.delete('at'); u.delete('dawn');
    if (dawn) u.set('dawn', '');
    location.search = u.toString();
  };
  const h = row('31 May at');
  for (const t of ['06:30', '08:00', '12:00', '15:00', '16:00', '17:15', '17:50', '18:30']) h(t, () => go(t));
  h('▶ dawn to dusk', () => go('05:15', true));
  if (q.has('dawn')) window.setTimeout(() => { skyTime.light = true; skyTime.run(560); }, 2500);
  paint();
}
