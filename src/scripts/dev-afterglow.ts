/**
 * Local preview only: the light after the sunset (afterglow.ts). Opens with ?glow
 *   &date=2027-03-21  &m=14 (minutes after sunset)  &v=real|a|b|c  &words=old  &pal=original…  &air=clear|high|heap|many|rain
 *   &belt  &gold  &seed=7  &freeze  &panel=hide
 * "real" is the page as it is on that date: its own palette, Belt, second breath and special day. a = the glow before
 * (2026-12), b, c = with the second breath, each on the chosen palette. Keys: 1 2 3 4 = real, a, b, c; R = the words before/after;
 * F = freeze, space = play, H = the panel. &touch = a small bar for fingers at the top of the page, the whole panel behind its ☰.
 * Nothing but the light changes between a, b and c.
 */
import { after, breathes, timesOf } from './afterglow';
import { DAILY, paletteOf, type PaletteId } from './daily';
import { kiss } from './firstkiss';
import { forceDay, forceEvening } from './nights';
import { season, sunHours } from './season';
import { clock, holdPalette } from './sky';
import { way } from './sunway';
import { skyTime, type Kind } from './timeline';
import { venus } from './venus';

interface Tools {
  q: URLSearchParams; dial: HTMLInputElement; place(): void; clear(): void; weather(k: string, ms: number): void;
  quiet: { on: boolean; readonly held: boolean; keep(still: boolean): boolean };
  words: { oldWords: boolean; repaint(): void };
}
type Air = 'clear' | 'high' | 'heap' | 'many' | 'rain';
const AIRS: Record<Air, [text: string, weather: string, form: Kind]> = {
  clear: ['โล่ง', 'clear', 'cumulus'], high: ['เมฆบางชั้นสูง', 'partly', 'cirrus'], heap: ['เมฆก้อน', 'partly', 'cumulus'],
  many: ['เมฆมาก', 'cloudy', 'stratocumulus'], rain: ['ฝน (งด)', 'rain', 'stratocumulus'],
};
const DATES: [string, string][] = [['2027-06-21', '21 มิ.ย.'], ['2027-03-21', '21 มี.ค.'], ['2027-12-22', '22 ธ.ค.'], ['2027-01-05', '5 ม.ค. (C)'], ['2027-01-01', '1 ม.ค.'], ['2027-05-31', '31 พ.ค.']];
const PALS: Record<PaletteId, string> = { original: 'Original', peach: 'Peach', lavender: 'Lavender', aqua: 'Aqua', candy: 'Candy', golden: 'Golden' };
type Look = 'real' | 'a' | 'b' | 'c';
const LOOKS: [Look, string][] = [['real', 'วันจริง'], ['a', 'A ก่อนหน้านี้'], ['b', 'B'], ['c', 'B + C']];
const numbers = (d: string) => d.split('-').map(Number) as [number, number, number];
const hm = (h: number) => { const m = Math.floor(h * 60 + 0.01) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };

export function mountAfterglow({ q, dial, place, clear, weather, quiet, words }: Tools) {
  const pick = <T extends string>(k: string, all: readonly T[], or: T) => (all.includes(q.get(k) as T) ? (q.get(k) as T) : or);
  let date = /^\d{4}-\d\d-\d\d$/.test(q.get('date') ?? '') ? q.get('date')! : '2027-03-21';
  let look = pick('v', ['real', 'a', 'b', 'c'] as const, 'real'), natural = look === 'real';
  let pal = pick('pal', DAILY, 'original'), air = pick('air', Object.keys(AIRS) as Air[], 'heap'), belt = q.has('belt'), gold = q.has('gold');
  let hour = 0, raf = 0, playing = false, lighting = false, noCloud = false;
  words.oldWords = q.get('words') === 'old';
  way.noStars = true;
  way.hold = q.has('freeze');
  const keep = (k: string, v: string | null) => { const u = new URL(location.href); if (v === null) u.searchParams.delete(k); else u.searchParams.set(k, v); history.replaceState(null, '', u); };
  const sunset = () => sunHours(...numbers(date))[1];
  const minutes = () => (hour - sunset()) * 60;

  function set(ms = 1200) {
    const mmdd = date.slice(5), [, sky, form] = AIRS[air];
    forceEvening(natural ? mmdd : null);
    forceDay(natural ? mmdd : '08-05'); // (no special day)
    season.date = date;
    holdPalette(natural ? paletteOf(Date.parse(`${date}T00:00Z`) / 86400000) : pal);
    weather(sky, ms);
    skyTime.held = form;
    after.force = look === 'real' ? null : look;
    kiss.off = !natural;
    venus.off = !natural && !belt; venus.force = !natural && belt; // (a real evening keeps its own)
    skyTime.moved++;
  }
  function go(h: number, whole = true) {
    hour = ((h % 24) + 24) % 24;
    clock.pretendNow(hour * 60);
    if (natural) skyTime.set(Date.parse(`${date}T00:00+07:00`) + hour * 3600000);
    place();
    if (gold && !quiet.held && !lighting && !noCloud && !playing && minutes() < 18) lining(true); // (it ended with the evening, and it's evening again)
    if (whole) { clear(); keep('m', String(Math.round(minutes()))); paint(); }
  }
  /** a golden lining kept at its best (its light still goes down with the hour). It can only begin before the sun has gone */
  function lining(on: boolean) {
    gold = on;
    quiet.keep(false); quiet.on = on;
    if (!on) { paint(); return; }
    const back = hour;
    lighting = true;
    go(sunset() - 0.1, false);
    window.setTimeout(() => { noCloud = !quiet.keep(true); go(back, false); lighting = false; paint(); }, 120);
  }
  const stop = () => { cancelAnimationFrame(raf); raf = 0; playing = false; paint(); };
  function play(ms: number, from = -5, to = 50) {
    stop(); clear(); playing = true;
    const t0 = performance.now(), s = sunset();
    const f = () => { const k = Math.min(1, (performance.now() - t0) / ms); go(s + (from + (to - from) * k) / 60, false); if (k < 1) raf = requestAnimationFrame(f); else stop(); };
    f(); paint();
  }
  function toDate(d: string) { const m = minutes(); date = d; keep('date', d); set(); go(sunset() + m / 60); }

  const panel = document.createElement('div');
  panel.className = 'dev-way';
  const all: (() => void)[] = [];
  const row = (name: string) => { const r = document.createElement('div'), n = document.createElement('i'); n.textContent = name; r.append(n); panel.append(r); return r; };
  const button = (r: HTMLElement, text: string, fn: () => void, on?: () => boolean) => {
    const x = document.createElement('button'); x.type = 'button'; x.textContent = text;
    x.addEventListener('click', (e) => { e.stopPropagation(); fn(); paint(); });
    if (on) all.push(() => x.classList.toggle('is-on', on()));
    r.append(x); return x;
  };
  const field = (r: HTMLElement, type: string, now: () => string, fn: (v: string) => void) => {
    const i = document.createElement('input'); i.type = type;
    i.addEventListener('change', () => i.value && fn(i.value)); i.addEventListener('keydown', (e) => e.stopPropagation());
    all.push(() => { if (document.activeElement !== i) i.value = now(); });
    r.append(i);
  };
  const wear = (l: Look) => { const was = natural; look = l; natural = l === 'real'; after.force = l === 'real' ? null : l; if (was !== natural) set(); };
  const version = (l: Look) => { wear(l); keep('v', l); paint(); };
  const inks = (old: boolean) => { words.oldWords = old; words.repaint(); keep('words', old ? 'old' : null); paint(); };
  const freeze = () => { way.hold = !way.hold; keep('freeze', way.hold ? '' : null); paint(); };
  // for fingers: a small bar up in the dark of the sky, so the horizon and the words down there stay free
  const touch = q.has('touch'), bar = document.createElement('div');
  bar.className = 'dev-touch'; bar.hidden = true;
  const show = (on: boolean) => { panel.hidden = !on; dot.hidden = on || !bar.hidden; if (!touch) keep('panel', on ? null : 'hide'); };
  const barOn = (on: boolean) => { bar.hidden = !on; show(false); };

  const r1 = row('แบบ');
  for (const [l, text] of LOOKS) button(r1, text, () => version(l), () => look === l).classList.add('is-big');
  const r2 = row('ตัวหนังสือ');
  button(r2, 'ก่อนหน้านี้', () => inks(true), () => words.oldWords);
  button(r2, 'ใหม่', () => inks(false), () => !words.oldWords);
  const said = document.createElement('p'); panel.append(said);
  const r3 = row('นาที');
  for (const m of [0, 4, 8, 11, 14, 18, 20, 24, 32, 40, 46]) button(r3, m ? `+${m}` : 'Sunset', () => { stop(); go(sunset() + m / 60); }, () => Math.abs(minutes() - m) < 0.3);
  field(r3, 'time', () => hm(clock.hour()), (v) => { stop(); go(+v.slice(0, 2) + +v.slice(3) / 60); });
  const slide = document.createElement('input');
  slide.type = 'range'; slide.min = '-30'; slide.max = '60'; slide.step = '0.1'; slide.setAttribute('aria-label', 'นาทีจาก Sunset');
  slide.addEventListener('input', () => { cancelAnimationFrame(raf); playing = false; go(sunset() + +slide.value / 60); });
  all.push(() => { if (document.activeElement !== slide || playing) slide.value = String(minutes()); });
  panel.append(slide);
  const r4 = row('เล่น');
  button(r4, '▶ 30 วิ', () => play(30000), () => playing);
  button(r4, '▶ 90 วิ', () => play(90000));
  button(r4, '■', stop);
  button(r4, '❄ Freeze', freeze, () => way.hold);
  const r5 = row('วัน');
  for (const [d, t] of DATES) button(r5, t, () => { stop(); toDate(d); }, () => d === date);
  field(r5, 'date', () => date, (v) => { stop(); toDate(v); paint(); });
  const r6 = row('สี');
  for (const id of DAILY) button(r6, PALS[id], () => { pal = id; keep('pal', id); set(); }, () => pal === id);
  const r7 = row('ฟ้า');
  for (const k of Object.keys(AIRS) as Air[]) button(r7, AIRS[k][0], () => { air = k; keep('air', k); set(); noCloud = false; if (gold) lining(true); }, () => air === k);
  const slow = document.createElement('p'); slow.textContent = 'เปลี่ยนสีหรือฟ้าแล้ว แสงใช้เวลาปรับราว 10–20 วินาที · Golden Lining: ลอง seed=4 (จอใหญ่) หรือ seed=1 (มือถือ)'; panel.append(slow);
  const r8 = row('ร่วมกับ');
  button(r8, 'Belt of Venus', () => { belt = !belt; keep('belt', belt ? '' : null); set(); }, () => belt);
  button(r8, 'Golden Lining', () => { lining(!gold); keep('gold', gold ? '' : null); }, () => gold);
  button(r8, 'ซ่อนแผง (H)', () => show(false));
  const dot = document.createElement('button');
  dot.type = 'button'; dot.className = 'dev-way-dot'; dot.setAttribute('aria-label', 'เปิดแผง'); dot.addEventListener('click', () => (touch ? barOn(true) : show(true)));

  const where = document.createElement('output');
  if (touch) {
    const line = () => { const l = document.createElement('div'); bar.append(l); return l; };
    const a = line(), b = line(), c = line();
    for (const m of [0, 14, 18, 32]) button(a, m ? `+${m}` : 'Sunset', () => { stop(); go(sunset() + m / 60); }, () => Math.abs(minutes() - m) < 0.5);
    button(a, '▶ 30 วิ', () => (playing ? stop() : play(30000)), () => playing);
    const s = slide.cloneNode() as HTMLInputElement; s.min = '-10'; s.max = '50'; s.step = '0.05';
    let held = false;
    s.addEventListener('pointerdown', () => { held = true; });
    for (const k of ['pointerup', 'pointercancel', 'change']) s.addEventListener(k, () => { held = false; });
    s.addEventListener('input', () => { cancelAnimationFrame(raf); playing = false; go(sunset() + +s.value / 60); });
    all.push(() => { if (!held) s.value = String(minutes()); });
    b.append(s, where);
    button(c, 'B', () => version('b'), () => look === 'b');
    button(c, 'B + C', () => version('c'), () => look === 'c');
    button(c, 'เมฆ', () => { air = air === 'clear' ? 'heap' : 'clear'; keep('air', air); set(); }, () => air !== 'clear');
    button(c, '☰', () => show(panel.hidden), () => !panel.hidden).setAttribute('aria-label', 'แผงทั้งหมด');
    button(c, 'ซ่อน', () => barOn(false));
    for (const e of ['pointerdown', 'pointerup', 'click', 'dblclick']) bar.addEventListener(e, (x) => x.stopPropagation());
    dot.classList.add('is-touch');
    document.body.append(bar);
  }

  function paint() {
    all.forEach((f) => f());
    const m = minutes(), t = timesOf();
    where.textContent = `${hm(hour)} · ${m >= -0.05 ? '+' : ''}${m.toFixed(0)}`;
    said.textContent = `${date} · Sunset ${hm(sunset())} · ตอนนี้ ${hm(hour)} (${m >= 0 ? '+' : ''}${m.toFixed(0)} นาที) ${natural ? ` · เย็นนี้${breathes(Date.parse(`${date}T00:00Z`) / 86400000, paletteOf(Date.parse(`${date}T00:00Z`) / 86400000)) ? 'มี C (ถ้าอากาศเปิด)' : 'เป็น B'}` : ''} · C ชัดสุด +${t.best.toFixed(0)}, หมด +${t.end.toFixed(0)}${gold && noCloud ? ' · ไม่มีเมฆที่รับ Golden Lining ได้' : ''}`;
  }
  document.body.append(panel, dot);
  if (touch) barOn(true); else show(q.get('panel') !== 'hide');
  panel.addEventListener('pointerdown', (e) => e.stopPropagation());
  document.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (/^[1-4]$/.test(k)) version(LOOKS[+k - 1][0]); else if (k === 'r') inks(!words.oldWords); else if (k === 'f') freeze(); else if (k === 'h') show(panel.hidden);
    else if (k === ' ' && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); if (playing) stop(); else play(30000); }
  });
  dial.addEventListener('input', () => { cancelAnimationFrame(raf); playing = false; go(+dial.value / 60, false); });
  const tick = () => { if (way.hold && !playing) clock.pretendNow(hour * 60); requestAnimationFrame(tick); };
  set(0);
  go(sunset() + Number(q.get('m') ?? 14) / 60, false);
  tick();
  paint();
  if (gold) window.setTimeout(() => lining(true), 400);
  window.setInterval(paint, 500);
  Object.assign(window, { __glow: { after, wear, breathes, way, go: (m: number) => go(sunset() + m / 60, false), hour: (h: number) => go(h, false), toDate, lining, stop, clear, times: timesOf, get minutes() { return minutes(); }, held: () => quiet.held,
    set(o: { pal?: PaletteId; air?: Air; belt?: boolean; natural?: boolean; date?: string }) { const m = minutes(); if (o.date) date = o.date; if (o.pal) pal = o.pal; if (o.air) air = o.air; if (o.belt !== undefined) belt = o.belt; set(0); go(sunset() + m / 60, false); } } });
}
