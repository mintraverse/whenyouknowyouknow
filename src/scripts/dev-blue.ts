/** Local preview only: the Blue Hour (bluehour.ts). &blue=0 = the sky without it, or the keys 0 and 1; time-lapses of just that hour */
import { blue } from './bluehour';

interface Tools {
  q: URLSearchParams;
  row(name: string): (text: string, fn: () => void) => HTMLButtonElement;
  keep(k: string, v: string | null): void;
  play(name: string, from: number, to: number): void;
}
export function mountBlue({ q, row, keep, play }: Tools) {
  const which = row('blue hour');
  const set = (n: number) => { blue.off = !n; keep('blue', n ? null : '0'); paint(); };
  const all = ['0 Current', '1 Final B+'].map((t, n) => which(t, () => set(n)));
  const paint = () => all.forEach((b, n) => b.classList.toggle('is-on', n === +!blue.off));
  blue.off = q.get('blue') === '0';
  document.addEventListener('keydown', (e) => { if (/^[01]$/.test(e.key) && !e.metaKey && !e.ctrlKey && !e.altKey) set(+e.key); });
  const film = row('blue hour film');
  film('▶ evening', () => play('blue-eve', 18.62, 19.6));
  film('▶ morning', () => play('blue-morn', 4.9, 5.8));
  paint();
  Object.assign(window, { __blue: set });
}
