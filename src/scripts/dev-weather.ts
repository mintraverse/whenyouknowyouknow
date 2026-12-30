/**
 * Local preview only: the day's light in the weather (weatherlight.ts). Opens with ?air
 *   &sky=clear|partly|cloudy|rain|none  &date=2027-08-05  &at=07:30 (the clock)
 *   &pal=original…|day  &form=cumulus…|day  &event (Belt, First Kiss and the rest as that date has them)  &seed=4  &freeze  &panel=hide
 * Keys: Q W E R = the four weathers; F = freeze, H = the panel. &touch = a bar for fingers.
 */
import { after } from './afterglow';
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
}
const SKIES: [string, string][] = [['clear', 'Clear'], ['partly', 'Partly'], ['cloudy', 'Cloudy'], ['rain', 'Rain'], ['none', 'ไม่มีข้อมูล']];
const FORMS: [string, string][] = [['cumulus', 'Cumulus'], ['cirrus', 'Cirrus'], ['altocumulus', 'Alto'], ['stratocumulus', 'Strato'], ['cirrocumulus', 'Cirrocu'], ['day', 'ตามวัน']];
const PALS: [string, string][] = [['original', 'Original'], ['peach', 'Peach'], ['lavender', 'Lavender'], ['aqua', 'Aqua'], ['candy', 'Candy'], ['golden', 'Golden'], ['day', 'ตามวัน']];
const DATES: [string, string][] = [['2027-08-05', '5 ส.ค.'], ['2027-01-05', '5 ม.ค.'], ['2027-01-01', '1 ม.ค.'], ['2027-05-31', '31 พ.ค.']];
const numbers = (d: string) => d.split('-').map(Number) as [number, number, number];
const hm = (h: number) => { const m = Math.floor(h * 60 + 0.01) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
/** each named moment: from sunrise, noon or sunset, in minutes */
export const TIMES: [string, 'rise' | 'noon' | 'set' | 'clock', number][] = [
  ['ก่อนขึ้น', 'rise', -25], ['Sunrise', 'rise', 4], ['เช้า', 'clock', 9 * 60], ['เที่ยง', 'noon', 0], ['บ่าย', 'clock', 15 * 60], ['Golden', 'set', -50], ['Sunset', 'set', 0], ['Afterglow', 'set', 14], ['Blue Hour', 'set', 26], ['คืน', 'clock', 21 * 60],
];

export function mountAir({ q, dial, place, clear, weather, quiet }: Tools) {
  const pick = (k: string, all: string[], or: string) => (all.includes(q.get(k) ?? '') ? q.get(k)! : or);
  let sky = pick('sky', SKIES.map(([k]) => k), 'rain'), pal = pick('pal', PALS.map(([k]) => k), 'original'), form = pick('form', FORMS.map(([k]) => k), 'cumulus');
  let date = /^\d{4}-\d\d-\d\d$/.test(q.get('date') ?? '') ? q.get('date')! : '2027-08-05', event = q.has('event'), lit = q.has('light'), slow = false, hour = 9, raf = 0, playing = false;
  way.noStars = true;
  way.hold = q.has('freeze');
  const keep = (k: string, v: string | null) => { const u = new URL(location.href); if (v === null) u.searchParams.delete(k); else u.searchParams.set(k, v); history.replaceState(null, '', u); };
  const when = (from: string, m: number) => { const [a, b] = sunHours(...numbers(date)); return (from === 'clock' ? 0 : from === 'rise' ? a : from === 'set' ? b : (a + b) / 2) + m / 60; };
  const dayNo = () => Date.parse(`${date}T00:00Z`) / 86400000;

  function set(ms = 900) {
    const mmdd = date.slice(5), special = event || mmdd === '01-01' || mmdd === '05-31';
    forceEvening(special ? mmdd : null); forceDay(special ? mmdd : '08-05');
    season.date = date;
    holdPalette(pal === 'day' ? paletteOf(dayNo()) : (pal as PaletteId));
    weather(sky === 'none' ? 'original' : sky, slow ? 45000 : ms);
    skyTime.held = form === 'day' ? null : (form as Kind);
    after.force = event ? null : 'b';
    kiss.off = venus.off = !event;
    skyTime.moved++;
  }
  function go(h: number, whole = true) {
    hour = ((h % 24) + 24) % 24;
    clock.pretendNow(hour * 60);
    skyTime.set(Date.parse(`${date}T00:00+07:00`) + hour * 3600000);
    place();
    if (whole) { clear(); keep('at', hm(hour)); paint(); }
  }
  /** the shafts by day, the golden lining before sunset: one of them kept at its best */
  function light(on: boolean) {
    lit = on; keep('light', on ? '' : null);
    quiet.keep(false); quiet.on = on;
    if (on) window.setTimeout(() => { quiet.keep(true); paint(); }, 150);
  }
  const stop = () => { cancelAnimationFrame(raf); raf = 0; playing = false; paint(); };
  function play(ms: number, a: number, b: number) {
    stop(); clear(); playing = true;
    const t0 = performance.now();
    const f = () => { const k = Math.min(1, (performance.now() - t0) / ms); go(a + (b - a) * k, false); if (k < 1) raf = requestAnimationFrame(f); else stop(); };
    f(); paint();
  }

  const panel = document.createElement('div');
  panel.className = 'dev-way';
  const all: (() => void)[] = [];
  const row = (name: string) => { const r = document.createElement('div'), n = document.createElement('i'); n.textContent = name; r.append(n); panel.append(r); return r; };
  const button = (r: HTMLElement, text: string, fn: () => void, on?: () => boolean) => {
    const x = document.createElement('button'); x.type = 'button'; x.textContent = text;
    x.addEventListener('click', (e) => { e.stopPropagation(); fn(); paint(); });
    if (on) all.push(() => { x.classList.toggle('is-on', on()); x.setAttribute('aria-pressed', String(on())); });
    r.append(x); return x;
  };
  const skyTo = (k: string) => { sky = k; keep('sky', k); set(); paint(); };
  const freeze = () => { way.hold = !way.hold; keep('freeze', way.hold ? '' : null); paint(); };
  const only = () => document.querySelector('canvas')!.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, clientX: innerWidth * 0.5, clientY: innerHeight * 0.12, detail: 2 }));
  const touch = q.has('touch'), bar = document.createElement('div');
  bar.className = 'dev-touch'; bar.hidden = true;
  const dot = document.createElement('button');
  const show = (on: boolean) => { panel.hidden = !on; dot.hidden = on || !bar.hidden; if (!touch) keep('panel', on ? null : 'hide'); };
  const barOn = (on: boolean) => { bar.hidden = !on; show(false); };

  const r3 = row('อากาศ');
  for (const [k, text] of SKIES) button(r3, text, () => skyTo(k), () => sky === k);
  button(r3, 'เปลี่ยนช้า 45 วิ', () => { slow = !slow; }, () => slow);
  const r4 = row('เวลา');
  for (const [text, from, m] of TIMES) button(r4, text, () => { stop(); go(when(from, m)); }, () => Math.abs(hour - when(from, m)) < 0.01);
  const clockIn = document.createElement('input'); clockIn.type = 'time';
  clockIn.addEventListener('change', () => { if (clockIn.value) { stop(); go(+clockIn.value.slice(0, 2) + +clockIn.value.slice(3) / 60); } });
  clockIn.addEventListener('keydown', (e) => e.stopPropagation());
  all.push(() => { if (document.activeElement !== clockIn) clockIn.value = hm(hour); });
  r4.append(clockIn);
  const slide = document.createElement('input');
  slide.type = 'range'; slide.min = '5'; slide.max = '22'; slide.step = '0.01'; slide.setAttribute('aria-label', 'เวลา');
  const slid = (s: HTMLInputElement) => { cancelAnimationFrame(raf); playing = false; go(+s.value, false); };
  slide.addEventListener('input', () => slid(slide)); slide.addEventListener('change', () => go(hour));
  all.push(() => { if (document.activeElement !== slide || playing) slide.value = String(hour); });
  panel.append(slide);
  const r5 = row('สี');
  for (const [k, text] of PALS) button(r5, text, () => { pal = k; keep('pal', k); set(); }, () => pal === k);
  const r6 = row('เมฆ');
  for (const [k, text] of FORMS) button(r6, text, () => { form = k; keep('form', k); set(); }, () => form === k);
  const r7 = row('วัน');
  for (const [d, text] of DATES) button(r7, text, () => { stop(); date = d; keep('date', d); set(); go(hour); }, () => date === d);
  button(r7, 'Belt · First Kiss · C ตามวันจริง', () => { event = !event; keep('event', event ? '' : null); set(); }, () => event);
  const r8 = row('ดู');
  button(r8, '▶ เช้าถึงคืน 60 วิ', () => play(60000, 5.2, 20.5), () => playing);
  button(r8, '■', stop);
  button(r8, '❄ Freeze', freeze, () => way.hold);
  button(r8, 'ลำแสง / ขอบทองค้าง', () => light(!lit), () => lit);
  button(r8, 'Sky Only', only);
  button(r8, 'ซ่อนแผง (H)', () => show(false));
  dot.type = 'button'; dot.className = 'dev-way-dot'; dot.setAttribute('aria-label', 'เปิดแผง'); dot.addEventListener('click', () => (touch ? barOn(true) : show(true)));

  if (touch) {
    const line = () => { const l = document.createElement('div'); bar.append(l); return l; };
    const b = line(), c = line(), d = line(), said = document.createElement('output');
    for (const [k, text] of SKIES.slice(0, 4)) button(b, text, () => skyTo(k), () => sky === k);
    const s = slide.cloneNode() as HTMLInputElement;
    let held = false;
    s.addEventListener('pointerdown', () => { held = true; });
    for (const k of ['pointerup', 'pointercancel', 'change']) s.addEventListener(k, () => { held = false; });
    s.addEventListener('input', () => slid(s));
    all.push(() => { if (!held) s.value = String(hour); said.textContent = hm(hour); });
    c.append(s, said);
    button(d, 'สี: เปลี่ยน', () => { const i = DAILY.indexOf(pal as PaletteId); pal = DAILY[(i + 1) % DAILY.length]; keep('pal', pal); set(); });
    button(d, '☰', () => show(panel.hidden), () => !panel.hidden).setAttribute('aria-label', 'แผงทั้งหมด');
    button(d, 'ซ่อน', () => barOn(false));
    for (const e of ['pointerdown', 'pointerup', 'click', 'dblclick']) bar.addEventListener(e, (x) => x.stopPropagation());
    dot.classList.add('is-touch');
    document.body.append(bar);
  }
  const paint = () => all.forEach((f) => f());
  document.body.append(panel, dot);
  if (touch) barOn(true); else show(q.get('panel') !== 'hide');
  for (const e of ['pointerdown', 'dblclick']) panel.addEventListener(e, (x) => x.stopPropagation());
  document.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if ('qwer'.includes(k)) skyTo(SKIES['qwer'.indexOf(k)][0]); else if (k === 'f') freeze(); else if (k === 'h') show(panel.hidden);
  });
  dial.addEventListener('input', () => { cancelAnimationFrame(raf); playing = false; go(+dial.value / 60, false); });
  const tick = () => { if (way.hold && !playing) clock.pretendNow(hour * 60); requestAnimationFrame(tick); };
  const at = q.get('at');
  set(0);
  go(at && /^\d\d:\d\d$/.test(at) ? +at.slice(0, 2) + +at.slice(3) / 60 : 9, false);
  tick();
  paint();
  if (lit) window.setTimeout(() => light(true), 500);
  window.setInterval(paint, 500);
  Object.assign(window, { __air: { light, stop, play, clear, when, hour: (h: number) => go(h, false), get at() { return hour; },
    set(o: { sky?: string; pal?: string; form?: string; date?: string; event?: boolean }, ms = 0) {
      if (o.date) date = o.date; if (o.sky) sky = o.sky; if (o.pal) pal = o.pal; if (o.form) form = o.form; if (o.event !== undefined) event = o.event;
      set(ms); go(hour, false);
    } } });
}
