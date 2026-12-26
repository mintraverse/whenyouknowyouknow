/** local preview only: look at the cloud timeline (timeline.ts) at any moment, or let one change go by quickly */
import { thaiDay, type PaletteId } from './daily';
import { dayOf, forms, skyAt } from './sky';
import { shareOf, skyTime, slotAt, type Kind, type Slot } from './timeline';

const HOUR = 3600000, DAY = 24 * HOUR, THAI = 7 * HOUR;
const KINDS: Kind[] = ['cumulus', 'cirrus', 'cirrocumulus', 'altocumulus', 'stratocumulus'];
const HUE: Record<Kind, string> = { cumulus: '#7fb2e6', cirrus: '#c9d8ea', cirrocumulus: '#b9a7e0', altocumulus: '#f2c6a0', stratocumulus: '#93a5b8' };
const CHANGES: [Kind, Kind][] = [['cirrus', 'cumulus'], ['cumulus', 'cirrocumulus'], ['cirrocumulus', 'altocumulus'], ['altocumulus', 'stratocumulus'], ['stratocumulus', 'cirrus']];
const iso = (ms: number) => new Date(ms + THAI).toISOString().slice(0, 16);
const hm = (ms: number) => iso(ms).slice(11);
const cap = (k: string) => k[0].toUpperCase() + k.slice(1);

export interface Tools {
  q: URLSearchParams;
  row(name: string): (text: string, fn: () => void) => HTMLButtonElement;
  keep(k: string, v: string | null): void;
  /** the light of this minute, and the palette of this day (unless one is held) */
  light(minute: number, day: number): void;
  home(): void;
  /** the sun on its dial, where the light is now */
  dial(): void;
}
export type { PaletteId };

/** the next time one kind follows another while it's bright day in Thailand */
export function nextChange(a: Kind, b: Kind, from = Date.now()): Slot | null {
  for (let s = slotAt(from), i = 0; i < 4000; i++, s = slotAt(s.end)) {
    const h = ((s.end + THAI) % DAY) / HOUR;
    if (s.kind === a && slotAt(s.end).kind === b && h > 8.5 && h < 16.5) return s;
  }
  return null;
}

/** when the evening hands over to the night, and the night to the morning: read off the sky itself (hours) */
export const HANDOVER = (() => {
  const step = 1 / 120, find = (from: number, to: number) => {
    let a = NaN, b = NaN;
    for (let h = from; h <= to; h += step) { const d = dayOf(skyAt(h)); if (d > 0.001 && d < 0.999) { if (Number.isNaN(a)) a = h; b = h; } }
    return [a, b];
  };
  return { night: find(16, 23), morning: find(2, 10) };
})();
/** the next evening or morning in the timeline when this kind, and only this one, is there from half an hour before to half an hour after */
export function nextHandover(kind: Kind, to: 'night' | 'morning', from = Date.now()): { start: number; end: number } | null {
  const [a, b] = HANDOVER[to], day0 = thaiDay(from) * DAY - THAI;
  for (let d = 0; d < 400; d++) {
    const start = day0 + d * DAY + Math.round((to === 'night' ? 18.25 : a - 0.5) * 60) * 60000, end = day0 + d * DAY + Math.round((to === 'night' ? 19.75 : b + 0.5) * 60) * 60000;
    if (start > from && shareOf(kind, start) === 1 && shareOf(kind, end) === 1 && slotAt(start).n === slotAt(end).n) return { start, end };
  }
  return null;
}

export function mountDevClouds(o: Tools) {
  const { q, row, keep } = o;
  const f = q.get('form');
  if (f) { skyTime.held = f === 'original' ? 'cumulus' : KINDS.includes(f as Kind) ? (f as Kind) : null; skyTime.moved++; } // (at once, whatever the timeline has now)
  if (q.has('hurry')) forms.hurry = true;
  let roll = Number(q.get('roll')) || 0, stopAt = 0;
  if (roll) forms.roll(roll);

  // which kind
  const kinds = row('kind');
  const btns: [string, HTMLButtonElement][] = [];
  const pick = (k: Kind | null) => { skyTime.held = k; skyTime.moved++; keep('form', k); paint(); };
  btns.push(['auto', kinds('Auto Timeline', () => pick(null))]);
  for (const k of KINDS) btns.push([k, kinds(k, () => pick(k))]);
  const other = kinds(`other clouds ↻${roll || ''}`, () => { forms.roll(++roll); keep('roll', String(roll)); other.textContent = `other clouds ↻${roll}`; });

  // what's going on
  const line = row('');
  const info = document.createElement('div');
  info.className = 'dev-clouds';
  const when = row('Thai time');
  const box = when('', () => {}).parentElement!;
  box.lastElementChild!.remove();
  const input = document.createElement('input');
  input.type = 'datetime-local';
  box.append(input);
  line('', () => {}).replaceWith(info);
  let waitT = 0, again: (() => void) | null = null;
  const go = (ms: number, k = true) => {
    window.clearTimeout(waitT);
    again = null;
    skyTime.set(ms);
    stopAt = 0;
    const d = ms + THAI;
    o.light(Math.floor((d % DAY) / 60000), thaiDay(ms));
    if (k) { keep('t', iso(ms)); keep('at', null); keep('play', null); }
    if (skyTime.held) pick(null);
    paint();
  };
  input.addEventListener('change', () => { if (input.value) go(Date.parse(`${input.value}:00Z`) - THAI); });
  when('now', () => { go(Date.now()); skyTime.set(Date.now()); keep('t', null); o.home(); });
  when('−1 h', () => go(skyTime.now() - HOUR));
  when('+1 h', () => go(skyTime.now() + HOUR));
  when('14 days', () => table());

  // one whole change in about 45 seconds: the hours and the drifting run faster together, the light and the rest don't
  const fast = row('watch a change');
  const play = (a: Kind, b: Kind) => {
    const s = nextChange(a, b, Date.now());
    if (!s) return;
    const long = s.turn + 16 * 60000;
    go(s.end - s.turn / 2 - 4 * 60000, false);
    o.light(Math.floor(((s.end + THAI) % DAY) / 60000), thaiDay(s.end));
    keep('play', `${a}-${b}`); keep('t', null); keep('at', null);
    skyTime.run(long / 45000);
    stopAt = s.end + s.turn / 2 + 12 * 60000;
    again = () => play(a, b);
  };
  for (const [a, b] of CHANGES) fast(`${cap(a)} → ${cap(b)}`, () => play(a, b));
  // a whole dusk or dawn in 50 seconds: the light, the stars and the clouds all by the same quick clock
  const hand = (kind: Kind, to: 'night' | 'morning') => {
    const s = nextHandover(kind, to);
    if (!s) return;
    go(s.start, false);
    keep('play', to === 'night' ? `${kind}-night` : `night-${kind}`); keep('t', null); keep('at', null);
    // (it stands still for a moment first, until the clouds of that hour are drawn)
    skyTime.light = true;
    skyTime.run(0);
    waitT = window.setTimeout(() => { skyTime.run((s.end - s.start) / 50000); stopAt = s.end; }, 2600);
    again = () => hand(kind, to);
    small(true);
    paint();
  };
  const dusk = row('into the night'), dawn = row('into the morning');
  for (const k of KINDS.slice(1)) { dusk(`${cap(k)} → Night`, () => hand(k, 'night')); dawn(`Night → ${cap(k)}`, () => hand(k, 'morning')); }
  // (while one of these plays, the panel keeps only what belongs to it)
  const box2 = dusk('', () => {}), panel = box2.closest('.dev-sky')!;
  for (const el of [box2.parentElement!, info, dawn('', () => {}).parentElement!]) el.classList.add('dev-keep');
  panel.querySelectorAll('.dev-keep button:last-child').forEach((b) => { if (!b.textContent) b.remove(); });
  const small = (on: boolean) => { panel.classList.toggle('is-small', on); more.textContent = on ? 'all tools' : 'fewer tools'; };
  const replay = () => again?.();
  const re = row('');
  const reB = re('▶ Replay (R)', replay);
  reB.parentElement!.classList.add('dev-keep');
  const more = re('fewer tools', () => small(!panel.classList.contains('is-small')));
  window.addEventListener('keydown', (e) => { if (e.key.toLowerCase() === 'r' && !e.metaKey && !e.ctrlKey && !(e.target instanceof HTMLInputElement)) replay(); });
  const pause = re('normal speed', () => { window.clearTimeout(waitT); skyTime.run(1); stopAt = 0; paint(); });

  let sheet: HTMLElement | null = null;
  function table() {
    if (sheet) { sheet.remove(); sheet = null; return; }
    sheet = document.createElement('div');
    sheet.className = 'dev-table dev-days';
    const first = thaiDay(Date.now()) * DAY - THAI;
    const head = document.createElement('p');
    head.append('14 วัน เวลาไทย · กดช่วงไหน ไปดูท้องฟ้ากลางช่วงนั้น กดขีดคั่น ไปดูตอนกำลังเปลี่ยน ');
    const shut = document.createElement('button');
    shut.textContent = 'ปิด';
    shut.onclick = () => table();
    head.append(shut);
    sheet.append(head);
    const key = document.createElement('p');
    for (const k of KINDS) { const b = document.createElement('span'); b.className = 'dev-key'; b.style.background = HUE[k]; b.textContent = cap(k); key.append(b); }
    sheet.append(key);
    for (let d = 0; d < 14; d++) {
      const a = first + d * DAY, z = a + DAY, r = document.createElement('div');
      r.className = 'dev-day';
      const n = document.createElement('b');
      n.textContent = new Date(a + THAI).toLocaleDateString('th-TH', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
      const bar = document.createElement('div');
      for (let s = slotAt(a); s.start < z; s = slotAt(s.end)) {
        const x = Math.max(a, s.start), y = Math.min(z, s.end), b = document.createElement('button');
        b.style.cssText = `left:${((x - a) / DAY) * 100}%;width:${((y - x) / DAY) * 100}%;background:${HUE[s.kind]}`;
        b.textContent = `${hm(s.start)} ${cap(s.kind)}`;
        b.title = `${cap(s.kind)} ${hm(s.start)}–${hm(s.end)}, เปลี่ยน ${s.turn / 60000} นาที`;
        b.onclick = () => { go((x + y) / 2); table(); };
        bar.append(b);
        if (s.end < z) {
          const c = document.createElement('button');
          c.className = 'dev-turn';
          c.style.left = `${((s.end - a) / DAY) * 100}%`;
          c.title = `กำลังเปลี่ยน ${hm(s.end - s.turn / 2)}–${hm(s.end + s.turn / 2)}`;
          c.onclick = () => { go(s.end); table(); };
          bar.append(c);
        }
      }
      r.append(n, bar);
      sheet.append(r);
    }
    document.body.append(sheet);
  }

  function paint() {
    const t = skyTime.now();
    reB.disabled = !again;
    if (skyTime.light) o.dial();
    if (stopAt && t > stopAt) { skyTime.run(1); stopAt = 0; }
    const s = slotAt(t), n = slotAt(s.end);
    const there = KINDS.map((k): [Kind, number] => [k, shareOf(k, t)]).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
    info.innerText = `${skyTime.held ? `ล็อกไว้: ${cap(skyTime.held)} (Timeline ตอนนี้: ${cap(s.kind)})` : there.map(([k, v]) => `${cap(k)} ${Math.round(v * 100)}%`).join(' + ')}${skyTime.rate > 1 ? `  · เร็ว ×${Math.round(skyTime.rate)}` : ''}
ตอนนี้ ${iso(t).replace('T', ' ')} · ${cap(s.kind)} ${hm(s.start)}–${hm(s.end)}
ถัดไป ${cap(n.kind)} ${hm(n.start)}–${hm(n.end)} · เปลี่ยน ${hm(s.end - s.turn / 2)}–${hm(s.end + s.turn / 2)} (${s.turn / 60000} นาที)`;
    if (document.activeElement !== input) input.value = iso(t);
    for (const [k, b] of btns) b.classList.toggle('is-on', k === (skyTime.held ?? 'auto'));
    pause.classList.toggle('is-on', skyTime.rate === 1);
  }
  window.setInterval(paint, 250);

  const t = q.get('t'), p = q.get('play')?.split('-') as [Kind | 'night', Kind | 'night'] | undefined;
  if (t && /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(t)) go(Date.parse(`${t}:00Z`) - THAI);
  else if (p?.[1] === 'night') hand(p[0] as Kind, 'night');
  else if (p?.[0] === 'night') hand(p[1] as Kind, 'morning');
  else if (p) window.setTimeout(() => play(p[0] as Kind, p[1] as Kind), 6000); // (after the hello)
  if (q.has('days')) table();
  paint();
  Object.assign(window, { __forms: forms, __time: skyTime, __slot: slotAt, __share: shareOf });
}
