/**
 * Local preview only: the seasons of Chiang Mai (season.ts). Opens with ?season
 *   &date=2027-06-21   as if the visitor's calendar said so    &at=18:30   the time on their clock
 *   &sun=now           the sky as it is on the live site        &play=dawn|dusk
 */
import { forceDay } from './nights';
import { lightOf, season, sunHours, today } from './season';
import { clock } from './sky';
import { mountBlue } from './dev-blue';
import { mountVenus } from './dev-venus';
import { mountKiss } from './dev-kiss';

const DATES = ['2027-01-01', '2027-03-20', '2027-05-31', '2027-06-21', '2027-08-03', '2027-09-23', '2027-12-21'];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const hm = (h: number) => { const m = Math.round(h * 60) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/** when the clock says so, for an hour of the painted sky */
export const whenIs = (light: number) => { let a = 0, b = 24; for (let i = 0; i < 40; i++) { const c = (a + b) / 2; if (lightOf(c) < light) a = c; else b = c; } return (a + b) / 2; };

interface Tools {
  q: URLSearchParams;
  row(name: string): (text: string, fn: () => void) => HTMLButtonElement;
  keep(k: string, v: string | null): void;
  /** the dial and the words follow the clock; the hello is skipped */
  dial(): void; clear(): void;
}
export function mountSeason({ q, row, keep, dial, clear }: Tools) {
  const date = /^\d{4}-\d{2}-\d{2}$/.test(q.get('date') ?? '') ? q.get('date')! : null;
  if (date) {
    forceDay(date.slice(5));
    season.date = date;
  }
  season.off = q.get('sun') === 'now';
  let raf = 0;
  const stop = () => { cancelAnimationFrame(raf); raf = 0; };
  const at = (h: number) => { clear(); clock.pretendNow(h * 60); dial(); };
  const jump = (h: number) => { stop(); at(h); keep('at', hm(h)); paint(); };

  const which = row('light');
  const modes = ([['Seasonal', false], ['Current (live)', true]] as const).map(([text, off]) => ({ off, b: which(text, () => { season.off = off; keep('sun', off ? 'now' : null); dial(); paint(); }) }));

  const days = row('date');
  const open = (d: string | null) => { const u = new URLSearchParams(location.search); if (d) u.set('date', d); else u.delete('date'); u.delete('play'); location.search = u.toString(); };
  for (const d of DATES) days(`${+d.slice(8)} ${MON[+d.slice(5, 7) - 1]}`, () => open(d)).classList.toggle('is-on', d === date);
  const field = (after: HTMLElement, type: string, value: string, fn: (v: string) => void) => {
    const i = document.createElement('input');
    i.type = type; i.value = value;
    i.addEventListener('change', () => i.value && fn(i.value));
    i.addEventListener('keydown', (e) => e.stopPropagation());
    after.after(i);
    return i;
  };
  field(days('today', () => open(null)), 'date', date ?? ymd(new Date()), open);

  const times = row('clock');
  for (const t of ['06:00', '07:00', '12:00', '17:00', '17:50', '18:30', '18:50', '19:10']) times(t, () => jump(+t.slice(0, 2) + +t.slice(3) / 60));
  const now = times('↺ Now', () => { stop(); clear(); clock.pretendNow(new Date().getHours() * 60 + new Date().getMinutes()); keep('at', null); dial(); paint(); });
  field(now, 'time', q.get('at') ?? '', (v) => jump(+v.slice(0, 2) + +v.slice(3) / 60));

  // the moments we love, wherever they are today
  const loved = row('same light as');
  for (const [t, h] of [['05:36', 5.6], ['17:50', 17 + 50 / 60], ['18:30', 18.5], ['18:50', 18 + 50 / 60]] as const) loved(t, () => jump(whenIs(h)));

  // from one light to another, 45 s; only the light runs, the clouds drift as they always do. (It ends before it's dark)
  const play = (name: string, from: number, to: number) => {
    stop(); keep('play', name);
    const a = whenIs(from), b = whenIs(to), t0 = performance.now();
    const step = () => { const k = Math.min(1, (performance.now() - t0) / 45000); at(a + (b - a) * k); paint(); raf = k < 1 ? requestAnimationFrame(step) : 0; };
    step();
  };
  const film = row('timelapse');
  const dawn = () => play('dawn', 4.9, 8), dusk = () => play('dusk', 16.4, 19.6);
  film('▶ dawn', dawn); film('▶ sunset → twilight', dusk); film('■ stop', () => { stop(); keep('play', null); });

  const said = document.createElement('div');
  said.className = 'dev-clouds';
  film('', () => {}).parentElement!.after(said);
  said.previousElementSibling!.lastElementChild!.remove();
  function paint() {
    modes.forEach((m) => m.b.classList.toggle('is-on', m.off === season.off));
    const n = new Date(`${season.date ?? ymd(new Date())}T12:00`), one = (alt?: number) => sunHours(n.getFullYear(), n.getMonth() + 1, n.getDate(), alt);
    const [r, s] = one(), tw = [-6, -12, -18].map((x) => one(x).map(hm)), h = clock.hour();
    said.textContent = `Chiang Mai, ${n.getDate()} ${MON[n.getMonth()]} ${n.getFullYear()}: sunrise ${hm(r)}, sunset ${hm(s)}
twilight begins / ends: civil ${tw[0].join(' / ')}, nautical ${tw[1].join(' / ')}, astronomical ${tw[2].join(' / ')}
actual time ${hm(h)} → visual time ${hm(clock.light())}
the old 05:36 is at ${hm(whenIs(5.6))}, the old 18:50 at ${hm(whenIs(18 + 50 / 60))}${today() ? '' : ' (current: nothing moves)'}`;
  }
  window.setInterval(paint, 500);
  paint();
  if (q.get('play') === 'dawn') window.setTimeout(dawn, 1500);
  if (q.get('play') === 'dusk') window.setTimeout(dusk, 1500);
  if (q.has('kiss')) mountKiss({ q, row, keep, at, stop, whenIs });
  else if (q.has('venus')) mountVenus({ q, row, keep, play, jump, whenIs });
  else mountBlue({ q, row, keep, play });
  Object.assign(window, { __season: season, __light: (h: number) => lightOf(h), __when: whenIs, __at: at });
}
