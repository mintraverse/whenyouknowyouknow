/** Local preview only: the first kiss of light (firstkiss.ts), on the page of dev-season.ts.
 *  ?season&kiss=0|1 &occur=force|natural &form=cumulus… &begin=-10 (min from sunrise) &best &seed=7
 *  Keys 0 1, F = force / natural, R = replay, B = hold the best moment, H hides the panel */
import { calendarDay, kiss, morningOf } from './firstkiss';
import { season } from './season';
import { clock, forms } from './sky';
import { skyTime, slotAt, type Kind } from './timeline';

interface Tools {
  q: URLSearchParams;
  row(name: string): (text: string, fn: () => void) => HTMLButtonElement;
  keep(k: string, v: string | null): void;
  at(h: number): void; stop(): void; whenIs(light: number): number;
}
interface Bit { x: number; speed: number; w: number }
const KINDS: Kind[] = ['cumulus', 'altocumulus', 'cirrus', 'cirrocumulus', 'stratocumulus']; // (the last two never have it)
const hms = (h: number) => { const s = Math.round(h * 3600); return [s / 3600, (s / 60) % 60, s % 60].map((v) => String(Math.floor(v)).padStart(2, '0')).join(':'); };
export function mountKiss({ q, row, keep, at, stop, whenIs }: Tools) {
  const win = window as unknown as { __kissing: { lit: { c: Bit } | null; begin: number; plan: { on: boolean; long: number }; reset(): void; giveUp(): void } | null; __light0: { clouds: Bit[]; W: number }; __frame(ms: number): void };
  const all: (() => void)[] = [], paint = () => all.forEach((f) => f());
  const pick = <T,>(name: string, opts: [string, T][], now: () => T, set: (v: T) => void) => {
    const add = row(name);
    for (const [text, v] of opts) { const b = add(text, () => { set(v); paint(); }); all.push(() => b.classList.toggle('is-on', now() === v)); }
    return add;
  };
  const look = (off: boolean) => { kiss.off = off; keep('kiss', off ? '0' : '1'); again(); };
  const natural = (): Kind => slotAt(Date.parse(`${season.date ?? new Date().toISOString().slice(0, 10)}T00:00+07:00`) + (win.__kissing ? whenIs(win.__kissing.begin) : 6.5) * 3600000).kind;
  let form: Kind | 'date' = (KINDS.includes(q.get('form') as Kind) ? q.get('form') as Kind : 'date');
  const hold = () => { skyTime.held = form === 'date' ? natural() : form; skyTime.moved++; from = null; };

  // the clouds as they stood when the event was first looked at, so that every replay and every version has the same sky
  let from: Map<Bit, number> | null = null, rate = 1, raf = 0, t = 0;
  const halt = () => { cancelAnimationFrame(raf); raf = 0; };
  const put = (s: number) => { const c = win.__light0.clouds; from ??= new Map(c.map((o) => [o, o.x])); for (const o of c) if (from.has(o)) o.x = from.get(o)! + o.speed * s; };
  const begin = () => whenIs(win.__kissing!.begin);
  /** s seconds into it, chosen as it would have been at its beginning */
  const seek = (s: number) => {
    stop(); halt();
    skyTime.run(0); kiss.still = true;
    win.__kissing!.reset();
    put(0); at(begin() + 0.4 / 3600); win.__frame(16); win.__frame(16); win.__kissing!.giveUp();
    put(s); at(begin() + s / 3600); win.__frame(16); win.__frame(16);
    t = s;
  };
  const go = () => {
    halt();
    skyTime.run(rate); kiss.still = false;
    let last = performance.now();
    const step = () => { // (the clouds move by the sky's own frames; this only moves the clock along)
      const n = performance.now();
      t += (Math.min(100, n - last) / 1000) * rate; last = n;
      at(begin() + t / 3600);
      raf = t < kiss.now.all + 12 || t < 5 ? requestAnimationFrame(step) : 0;
      if (!raf) skyTime.run(1);
    };
    step();
  };
  const replay = () => { seek(0); put(-6); t = -6; win.__kissing!.reset(); go(); };
  const best = () => seek(win.__kissing!.plan.long * 0.46);
  let held = false;
  const again = () => { if (raf) replay(); else if (held) seek(t); };

  if (q.has('hurry')) forms.hurry = true;
  kiss.off = q.get('kiss') === '0';
  kiss.force = q.get('occur') !== 'natural';
  if (q.get('begin')) kiss.start = Number(q.get('begin'));
  pick('first kiss (0 / 1)', [['0 Current', true], ['1 Final', false]], () => kiss.off, look);
  const force = (v: boolean) => { kiss.force = v; keep('occur', v ? 'force' : 'natural'); };
  pick('occurrence (F)', [['Force', true], ['Natural (this date)', false]], () => kiss.force, force);
  const start = (v: number | null) => { kiss.start = v; keep('begin', v === null ? null : String(v)); hold(); again(); };
  pick<number | null>('begins, min from sunrise', [['by date', null], ['−10', -10], ['0', 0], ['+10', 10], ['+20', 20]], () => kiss.start, start);
  pick<Kind | 'date'>('kind of cloud', [['by date', 'date'], ...KINDS.map((k): [string, Kind] => [k, k])], () => form, (k) => { form = k; keep('form', k === 'date' ? null : k); hold(); });
  const play = row('event');
  play('▶ replay (R)', () => { held = false; replay(); });
  const b = play('‖ best moment (B)', () => { held = !held; if (held) best(); else go(); paint(); });
  all.push(() => b.classList.toggle('is-on', held));
  pick('speed', [['×1', 1], ['×5', 5], ['×10', 10]], () => rate, (v) => { rate = v; if (raf) skyTime.run(v); });
  play('↺ back to the clock', () => { halt(); held = kiss.still = false; skyTime.run(1); at(new Date().getHours() + new Date().getMinutes() / 60); paint(); });
  const bar = document.createElement('input');
  Object.assign(bar, { type: 'range', min: '0', step: '1' });
  bar.style.width = '100%';
  bar.addEventListener('input', () => { held = true; seek(+bar.value); paint(); });
  const said = document.createElement('div');
  said.className = 'dev-clouds';
  const spare = play('', () => {});
  spare.parentElement!.after(bar, said);
  spare.remove();
  document.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.target === bar) return;
    const k = e.key.toLowerCase();
    if (k === '0' || k === '1') look(k === '0'); else if (k === 'f') force(!kiss.force); else if (k === 'r') { held = false; replay(); } else if (k === 'b') b.click(); else return;
    paint();
  });
  const tell = () => {
    const K = win.__kissing;
    if (!K) { said.textContent = 'it went wrong, and the sky went on without it'; return; }
    const N = kiss.now, on = N.t >= 0 && N.t < N.all, d0 = calendarDay(), next: string[] = [];
    for (let i = 0; next.length < 6 && i < 60; i++) { const m = morningOf(d0 + i), d = new Date((d0 + i) * 86400000), md = `${d.getUTCMonth()}-${d.getUTCDate()}`; if (m.on && md !== '0-1' && md !== '4-31') next.push(`${d.getUTCDate()}/${d.getUTCMonth() + 1}`); }
    bar.max = String(Math.ceil(N.all));
    if (document.activeElement !== bar) bar.value = String(clampTo(N.t, 0, N.all));
    const phase = !on ? (N.t < 0 ? `begins in ${Math.round(-N.t)} s` : 'over') : `${Math.round(N.t)} s of ${Math.round(N.all)} s`;
    said.textContent = `${kiss.off ? 'Current' : 'Final'}: ${phase}${kiss.now.why ? ` (${kiss.now.why})` : ''}
light ${Math.round(N.shown * 100)}% on ${N.cloud || 'no cloud'}${N.cloud ? `, leaves in ${Math.round(N.left)} s` : ''}
begins ${hms(begin())}, planned ${Math.round(K.plan.long)} s
actual ${hms(clock.hour())}, visual ${hms(clock.light())}
natural mornings from here (before clouds and weather): ${next.join(', ')}`;
  };
  const clampTo = (v: number, a: number, z: number) => Math.min(z, Math.max(a, v));
  window.setInterval(tell, 250); paint();
  const open = () => { if (!win.__kissing) { window.setTimeout(open, 200); return; } hold(); at(begin() - 8 / 3600); paint(); if (q.has('best')) window.setTimeout(() => { held = true; best(); paint(); }, 3500); };
  window.setTimeout(open, 300);
  Object.assign(window, { __kiss: kiss, __forms: forms, __skyTime: skyTime, __seek: seek, __replay: replay, __hold: hold, __put: put, __rate: (v: number) => { rate = v; } });
}
