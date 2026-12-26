/** local preview only: the clouds of 1 January (nacreous.ts), on any day, and a quick dusk or dawn */
import type { Tools } from './dev-clouds';
import { pearls } from './nacreous';
import { skyTime } from './timeline';

const DAY = 86400000, THAI = 7 * 3600000, PLAY = 60; // s
/** the hours a quick dusk or dawn goes through (the light does nothing new outside of them) */
const PLAYS = { dusk: [17.25, 19.9], dawn: [4.5, 7.5] } as const;
type Play = keyof typeof PLAYS;
/** auto: only on 1 January, as in the built site (?day=01-01, or a time moved there) */
type Choice = 'auto' | 'on' | 'off';

export function mountNacre({ q, row, keep, dial }: Pick<Tools, 'q' | 'row' | 'keep' | 'dial'>) {
  let last: Play | null = null, stop = 0, pace = 0, held = 0, choice: Choice = 'auto';
  pearls.hurry = q.has('hurry');
  pearls.seed = Number(q.get('nacreseed')) || Number(q.get('seed')) || 0;
  const add = row('1 January');
  const btns = ([['auto', 'only on the day'], ['on', 'here now'], ['off', 'without']] as [Choice, string][]).map(([k, text]) => ({ k, b: add(text, () => set(k)) }));
  const other = add('', () => { pearls.seed = (pearls.seed % 99) + 1; keep('nacreseed', String(pearls.seed)); pearls.again(); paint(); });
  const paint = () => { btns.forEach((o) => o.b.classList.toggle('is-on', o.k === choice)); other.textContent = `other shapes ↻${pearls.seed || ''}`; };
  function set(k: Choice) {
    choice = k;
    pearls.held = k === 'auto' ? null : k === 'on';
    keep('nacre', k === 'auto' ? null : k);
    paint();
  }
  // only the light goes quickly: the clouds keep their own calm pace
  const time = row('its light');
  const play = (p: Play) => {
    const [a, b] = PLAYS[p], day = Math.floor((skyTime.now() + THAI) / DAY) * DAY - THAI;
    last = p; held = 0;
    skyTime.set(day + a * 3600000);
    skyTime.light = true;
    stop = day + b * 3600000; pace = 0;
    window.setTimeout(() => { pace = ((b - a) * 3600) / PLAY; }, 2500);
    keep('light', p); keep('at', null);
  };
  let was = performance.now();
  const tick = (now: number) => {
    const dt = Math.min(100, now - was);
    was = now;
    if (last && skyTime.light) {
      if (pace && skyTime.now() < stop) skyTime.off += dt * (pace - 1);
      else skyTime.off -= dt; // held at the end, or paused
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  time('▶ dusk (60 s)', () => play('dusk'));
  time('▶ dawn (60 s)', () => play('dawn'));
  time('replay (R)', () => { if (last) play(last); });
  const pause = () => { [pace, held] = [held, pace]; };
  time('pause (P)', pause);
  window.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.target instanceof HTMLInputElement) return;
    const k = e.key.toLowerCase();
    if (k === 'r' && last) play(last);
    else if (k === 'p') pause();
  });
  window.setInterval(() => { if (skyTime.light && last) dial(); }, 250);
  const want = q.get('nacre'), p = q.get('light');
  set(want === 'on' || want === 'off' ? want : 'auto');
  if (pearls.seed) pearls.again(); // (the page may have been quicker, and thrown its own)
  if (p === 'dusk' || p === 'dawn') play(p);
  Object.assign(window, { __nacre: {
    set: (k: string) => set(k === 'auto' || k === 'off' ? k : 'on'),
    get now() { return pearls.now; }, get state() { return pearls.state; }, get playing() { return { last, pace, left: stop - skyTime.now() }; },
    play, seed(n: number) { pearls.seed = n; pearls.again(); }, set fast(v: boolean) { pearls.hurry = v; },
  } });
}
