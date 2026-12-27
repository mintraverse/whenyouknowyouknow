/** Local preview only: the other side of light (venus.ts), on the page of dev-season.ts. ?season&venus=1 (0 = the sky without
 *  it) &occur=force|natural. Keys 0 1, F = force / natural, H hides the panel */
import { chanceOf, DUSK, venus } from './venus';
import { season } from './season';
import { clock } from './sky';

interface Tools {
  q: URLSearchParams;
  row(name: string): (text: string, fn: () => void) => HTMLButtonElement;
  keep(k: string, v: string | null): void;
  play(name: string, from: number, to: number): void;
  jump(h: number): void;
  whenIs(light: number): number;
}
const hm = (h: number) => { const m = Math.round(h * 60) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
const dayOf = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000;
export function mountVenus({ q, row, keep, play, jump, whenIs }: Tools) {
  const all: (() => void)[] = [], paint = () => all.forEach((f) => f());
  const two = (name: string, names: [string, string], now: () => number, set: (n: number) => void) => {
    const add = row(name);
    names.forEach((t, n) => { const b = add(t, () => { set(n); paint(); }); all.push(() => b.classList.toggle('is-on', now() === n)); });
  };
  const show = (n: number) => { venus.off = !n; keep('venus', String(n)); };
  const force = (n: number) => { venus.force = !n; keep('occur', n ? 'natural' : 'force'); };
  venus.off = q.get('venus') === '0';
  venus.force = q.get('occur') !== 'natural';
  two('other side of light', ['0 Current', '1 Final A'], () => +!venus.off, show);
  two('occurrence (F)', ['Force', 'Natural (this date)'], () => +!venus.force, force);
  const go = row('go to');
  go('before (18:50)', () => jump(whenIs(DUSK.from)));
  go('clearest', () => jump(whenIs((DUSK.full + DUSK.ebb) / 2)));
  go('after (19:16)', () => jump(whenIs(DUSK.to)));
  go('▶ golden hour → night', () => play('venus', 17.9, 19.6));
  const said = document.createElement('div');
  said.className = 'dev-clouds';
  go('', () => {}).parentElement!.after(said);
  said.previousElementSibling!.lastElementChild!.remove();
  document.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (/^[01]$/.test(e.key)) show(+e.key); else if (e.key.toLowerCase() === 'f') force(+venus.force); else return;
    paint();
  });
  const tell = () => {
    const n = season.date ? new Date(`${season.date}T12:00`) : new Date(), w = (h: number) => hm(whenIs(h));
    // the next evenings the date alone would give, from this one on
    const next: string[] = [];
    for (let i = 0; next.length < 5 && i < 60; i++) { const d = new Date(n.getFullYear(), n.getMonth(), n.getDate() + i, 12), c = chanceOf(dayOf(d)), md = `${d.getMonth()}-${d.getDate()}`; if (c && md !== '0-1' && md !== '4-31') next.push(`${d.getDate()}/${d.getMonth() + 1} (${Math.round(c * 100)}%)`); }
    said.textContent = `this evening ${w(DUSK.from)}–${w(DUSK.to)}, clearest ${w(DUSK.full)}–${w(DUSK.ebb)}
now: actual ${hm(clock.hour())}, visual ${hm(clock.light())}, shown ${Math.round(venus.now.shown * 100)}% (date ${Math.round(venus.now.chance * 100)}%, weather ${Math.round(venus.now.through * 100)}%)
natural evenings from here: ${next.join(', ')}`;
  };
  window.setInterval(tell, 500); tell(); paint();
  if (q.get('play') === 'venus') window.setTimeout(() => play('venus', 17.9, 19.6), 1500);
  Object.assign(window, { __venus: venus });
}
