/**
 * Local preview only: how far the light follows the seasons (sunway.ts). Opens with ?way
 *   &b=0…3   &date=2027-06-21   &at=18:30   &mode=fixed|natural   &freeze   &panel=hide
 *   &pal=original…   &sky=partly…   &form=cumulus…|time   &seed=7   &kiss=0 &belt=0
 * Keys: 0 1 2 3 = B0…B3, F = freeze, H = the panel. Fixed: one sky (same clouds, colours, weather), only the season changes.
 * Natural: the day's own palette, clouds, special day; the weather is made up (there is none for days to come).
 */
import { DAILY, paletteOf, type PaletteId } from './daily';
import { kiss } from './firstkiss';
import { forceDay, forceEvening } from './nights';
import { season, sunHours, sunSides } from './season';
import { clock, holdPalette } from './sky';
import { course, way } from './sunway';
import { skyTime, type Kind } from './timeline';
import { venus } from './venus';
import { whenIs } from './dev-season';

interface Tools {
  q: URLSearchParams; dial: HTMLInputElement; place(): void; clear(): void;
  weather(k: string, ms: number): void; quiet(on: boolean): void;
}
export const LEVELS = [0, 0.4, 0.7, 1];
const DATES: [string, string][] = [['2027-01-01', '1 ม.ค.'], ['2027-03-21', '21 มี.ค. Equinox'], ['2027-06-21', '21 มิ.ย. Solstice'], ['2027-08-03', '3 ส.ค.'], ['2027-09-23', '23 ก.ย. Equinox'], ['2027-12-22', '22 ธ.ค. Solstice']];
const MOMENTS: [string, (r: number, s: number) => number][] = [
  ['ก่อนขึ้น 10 น.', (r) => r - 1 / 6], ['Sunrise', (r) => r], ['+15 น.', (r) => r + 0.25], ['เช้า', (r) => r + 1.75], ['เที่ยงสุริยะ', (r, s) => (r + s) / 2],
  ['ก่อนตก 30 น.', (_, s) => s - 0.5], ['Sunset', (_, s) => s], ['Belt', () => whenIs(19 + 0.5 / 60)], ['+15 น.', (_, s) => s + 0.25], ['Blue Hour', () => whenIs(19.1)],
];
const PALS: Record<PaletteId, string> = { original: 'Original', peach: 'Peach', lavender: 'Lavender', aqua: 'Aqua', candy: 'Candy', golden: 'Golden' };
const KINDS: (Kind | 'time')[] = ['cumulus', 'cirrus', 'cirrocumulus', 'altocumulus', 'stratocumulus', 'time'];
const hm = (h: number) => { const m = Math.floor(h * 60 + 0.01) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
const near = (h: number) => hm(Math.round(h * 60) / 60);
const hmOf = (t: string) => +t.slice(0, 2) + +t.slice(3) / 60;
const ymd = (d: Date) => d.toISOString().slice(0, 10);
const numbers = (d: string) => d.split('-').map(Number) as [number, number, number];

export function mountSunway({ q, dial, place, clear, weather, quiet }: Tools) {
  let b = Math.min(3, Math.max(0, Number(q.get('b') ?? 2))), date = /^\d{4}-\d\d-\d\d$/.test(q.get('date') ?? '') ? q.get('date')! : '2027-06-21';
  let natural = q.get('mode') === 'natural', pal = (DAILY.includes(q.get('pal') as PaletteId) ? q.get('pal') : 'original') as PaletteId, sky = q.get('sky') ?? 'partly';
  let form = (KINDS.includes(q.get('form') as Kind) ? q.get('form') : 'cumulus') as Kind | 'time', kissing = q.get('kiss') !== '0', belt = q.get('belt') !== '0';
  let raf = 0, hour = 0;
  way.noStars = true;
  way.hold = q.has('freeze');
  const sun = () => sunHours(...numbers(date));
  const keep = (k: string, v: string | null) => { const u = new URL(location.href); if (v === null) u.searchParams.delete(k); else u.searchParams.set(k, v); history.replaceState(null, '', u); };

  // made up, by the date: mostly dry from November to April, often rain from May to October
  const madeUp = () => { const [, m, d] = numbers(date), r = ((m * 37 + d * 61) % 100) / 100; return m >= 5 && m <= 10 ? (r < 0.15 ? 'clear' : r < 0.55 ? 'partly' : r < 0.8 ? 'cloudy' : 'rain') : r < 0.5 ? 'clear' : r < 0.88 ? 'partly' : 'cloudy'; };
  function set(ms = 1200) {
    way.swing = LEVELS[b];
    const mmdd = date.slice(5);
    forceEvening(natural ? mmdd : null);
    forceDay(natural ? mmdd : '08-05'); // (fixed: no special day)
    season.date = date;
    holdPalette(natural ? paletteOf(Date.parse(`${date}T00:00Z`) / 86400000) : pal);
    weather(natural ? madeUp() : sky, ms);
    skyTime.held = natural || form === 'time' ? null : form;
    kiss.off = !kissing; kiss.force = !natural; kiss.start = natural ? null : -1.2; kiss.long = natural ? null : 150; // (fixed: at its fullest just as the sun rises)
    venus.off = !belt; venus.force = !natural;
    quiet(natural);
    skyTime.moved++;
  }
  function go(h: number, whole = true) {
    hour = ((h % 24) + 24) % 24;
    clock.pretendNow(hour * 60);
    if (natural || form === 'time') skyTime.set(Date.parse(`${date}T00:00+07:00`) + hour * 3600000);
    place();
    if (whole) { clear(); keep('at', hm(hour)); paint(); }
  }
  const stop = () => { cancelAnimationFrame(raf); raf = 0; };
  /** on another date the light keeps its distance from the sunrise, or from the sunset */
  function toDate(d: string) {
    const [r, s] = sun(), h = clock.hour(), am = h < (r + s) / 2;
    date = d;
    const [r2, s2] = sun();
    set(); keep('date', d);
    go(h + (am ? r2 - r : s2 - s));
  }

  const panel = document.createElement('div');
  panel.className = 'dev-way';
  const all: (() => void)[] = [];
  const row = (name: string, open = true) => { const r = document.createElement('div'); const n = document.createElement('i'); n.textContent = name; r.append(n); if (!open) r.dataset.more = ''; panel.append(r); return r; };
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
    r.append(i); return i;
  };
  const level = (n: number) => { b = n; way.swing = LEVELS[n]; keep('b', String(n)); paint(); };
  const freeze = () => { way.hold = !way.hold; keep('freeze', way.hold ? '' : null); paint(); };
  const show = (on: boolean) => { panel.hidden = !on; dot.hidden = on; keep('panel', on ? null : 'hide'); };

  const r1 = row('ระดับ');
  ['B0 เดิม', 'B1 40%', 'B2 ✓ 70%', 'B3 100%'].forEach((t, n) => button(r1, t, () => level(n), () => b === n).classList.add('is-big'));
  const said = document.createElement('p'); panel.append(said);
  const r2 = row('ฤดู');
  for (const [d, t] of DATES) button(r2, t, () => { stop(); toDate(d); }, () => d === date);
  field(r2, 'date', () => date, (v) => { stop(); toDate(v); paint(); });
  const r3 = row('เวลา');
  for (const [t, f] of MOMENTS) button(r3, t, () => { stop(); go(f(...sun())); });
  field(r3, 'time', () => hm(clock.hour()), (v) => { stop(); go(hmOf(v)); });
  const slide = document.createElement('input');
  slide.type = 'range'; slide.min = '0'; slide.max = '1439'; slide.setAttribute('aria-label', 'เวลา');
  slide.addEventListener('input', () => { stop(); go(+slide.value / 60); });
  all.push(() => { if (document.activeElement !== slide) slide.value = String(Math.floor(clock.hour() * 60)); });
  panel.append(slide);
  const r4 = row('ภาพ');
  button(r4, '❄ Freeze', freeze, () => way.hold);
  const run = (fn: (k: number) => void, ms: number) => { stop(); clear(); const t0 = performance.now(); const f = () => { const k = Math.min(1, (performance.now() - t0) / ms); fn(k); raf = k < 1 ? requestAnimationFrame(f) : 0; }; f(); };
  button(r4, '▶ ทั้งวัน', () => { const [r, s] = sun(); run((k) => go(r - 0.6 + (s - r + 1.3) * k, false), 40000); });
  const year = (side: 0 | 1) => run((k) => { date = ymd(new Date(Date.UTC(2027, 0, 1 + Math.min(364, Math.floor(k * 365))))); season.date = date; go(sun()[side] + (side ? -1 : 1) / 12, false); }, 30000);
  button(r4, '▶ ปีของ Sunrise', () => year(0));
  button(r4, '▶ ปีของ Sunset', () => year(1));
  button(r4, '■', stop);
  const r5 = row('เงื่อนไข');
  const mode = (n: boolean) => { natural = n; keep('mode', n ? 'natural' : null); set(); go(clock.hour()); };
  button(r5, 'Fixed · ฟ้าผืนเดิม', () => mode(false), () => !natural);
  button(r5, 'Natural · ตามวันจริง', () => mode(true), () => natural);
  const note = document.createElement('p'); panel.append(note);
  const r6 = row('สี', false);
  for (const id of DAILY) button(r6, PALS[id], () => { pal = id; keep('pal', id); set(); }, () => !natural && pal === id);
  const r7 = row('อากาศ', false);
  for (const w of ['clear', 'partly', 'cloudy', 'rain']) button(r7, w, () => { sky = w; keep('sky', w); set(); }, () => !natural && sky === w);
  const r8 = row('เมฆ', false);
  for (const k of KINDS) button(r8, k === 'time' ? 'ตามเวลา' : k, () => { form = k; keep('form', k); set(); go(clock.hour()); }, () => !natural && form === k);
  const r9 = row('ลอง', false);
  button(r9, 'First Kiss', () => { kissing = !kissing; keep('kiss', kissing ? null : '0'); set(); }, () => kissing);
  button(r9, 'Belt of Venus', () => { belt = !belt; keep('belt', belt ? null : '0'); set(); }, () => belt);
  const seed = Number(q.get('seed')) || 0;
  button(r9, `เมฆชุดอื่น (${seed})`, () => { keep('seed', String((seed % 12) + 1)); location.reload(); });
  const r10 = row('');
  button(r10, 'ตัวเลือกเพิ่ม', () => panel.classList.toggle('is-open'), () => panel.classList.contains('is-open'));
  button(r10, 'ซ่อนแผง (H)', () => show(false));
  const dot = document.createElement('button');
  dot.type = 'button'; dot.className = 'dev-way-dot'; dot.setAttribute('aria-label', 'เปิดแผง'); dot.addEventListener('click', () => show(true));

  function paint() {
    all.forEach((f) => f());
    const [r, s] = sun(), [ra, sa] = sunSides(...numbers(date)), c = course(), pc = (v: number) => `${(v * 100).toFixed(1)}%`;
    said.textContent = `${date} · Sunrise ${near(r)} ${ra.toFixed(1)}° → ${pc(c.rise)} · Sunset ${near(s)} ${sa.toFixed(1)}° → ${pc(c.set)} · ตอนนี้ ${hm(clock.hour())}`;
    note.textContent = natural ? `สีและเมฆของวันนั้นจริง · อากาศจำลอง: ${madeUp()} (ยังไม่มีพยากรณ์)` : 'ล็อกสี เมฆ อากาศ และ seed ไว้ เปลี่ยนแค่ฤดูกับแสง';
  }
  document.body.append(panel, dot);
  show(q.get('panel') !== 'hide');
  panel.addEventListener('pointerdown', (e) => e.stopPropagation());
  document.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (/^[0-3]$/.test(e.key)) level(+e.key); else if (e.key.toLowerCase() === 'f') freeze(); else if (e.key.toLowerCase() === 'h') show(panel.hidden);
  });
  // the page's own slider still works; held still, the clock stands too
  dial.addEventListener('input', () => { stop(); go(+dial.value / 60, false); });
  const tick = () => { if (way.hold && !raf) clock.pretendNow(hour * 60); requestAnimationFrame(tick); };
  set(0);
  go(q.get('at') ? hmOf(q.get('at')!) : sun()[1], false);
  tick();
  paint();
  window.setInterval(paint, 500);
  Object.assign(window, { __way: { way, level, go: (h: number) => go(h, false), toDate, clear, set, sun, course, date(d: string) { date = d; season.date = d; }, get hour() { return hour; } } });
}
