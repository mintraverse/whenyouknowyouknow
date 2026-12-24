/** Local preview only (page.ts brings it in under import.meta.env.DEV): read any of the day's words, on any day. */
import { phases } from '../data/lines';
import { codeOf, wordsDay, type PhaseCode } from './words';

interface Hooks {
  word: string | null;
  date: string | null;
  at: string | null;
  set(when: Date, code: string | null): void;
  play(): void;
}
const HOURS: Record<PhaseCode, string> = { M: '08:00', A: '13:00', S: '17:50', E: '20:00', L: '23:00' };
const NAMES: Record<PhaseCode, string> = { M: 'เช้า', A: 'กลางวัน', S: 'เย็น', E: 'ค่ำ', L: 'ดึก' };
const DAY = 86400000;
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const all = phases.flatMap((p) => p.sets.map(([c]) => c));
const phaseOf = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  let p = phases[phases.length - 1];
  for (const x of phases) if (h + m / 60 >= x.from) p = x;
  return p;
};
const daily = (p: (typeof phases)[number], day: number) => codeOf(p.code, p.sets.map(([c]) => c), day);
const greets = (d: string) => ['01-01', '05-31', '12-15', '12-25'].includes(d.slice(5));

export function mountDevWords(h: Hooks) {
  let word = all.includes(h.word ?? '') ? h.word : null;
  // on a special day only its greeting shows, so reading the words starts on the day after
  let date = /^\d{4}-\d\d-\d\d$/.test(h.date ?? '') ? h.date! : iso(new Date());
  if (!h.date && greets(date)) date = iso(new Date(Date.now() + DAY));
  let at = /^\d\d:\d\d$/.test(h.at ?? '') ? h.at! : word ? HOURS[word[0] as PhaseCode] : `${String(new Date().getHours()).padStart(2, '0')}:${String(new Date().getMinutes()).padStart(2, '0')}`;

  const panel = document.createElement('div');
  panel.className = 'dev-note dev-sky dev-words';
  const el = <K extends keyof HTMLElementTagNameMap>(tag: K, text = '', into: HTMLElement = panel) => {
    const e = document.createElement(tag);
    e.textContent = text;
    into.append(e);
    return e;
  };
  const button = (text: string, fn: () => void, into: HTMLElement) => {
    const b = el('button', text, into);
    b.type = 'button';
    b.addEventListener('click', fn);
    return b;
  };
  const now = el('p');
  const tabs = el('div');
  const list = el('div');
  const tools = el('div');
  const days = el('div');

  const when = () => new Date(`${date}T${at}:00`);
  function apply(play = true) {
    const w = when();
    h.set(w, word);
    const p = phaseOf(at);
    const special = greets(date);
    const code = word ?? daily(p, wordsDay(w));
    now.textContent = special ? 'วันพิเศษ: ใช้คำทักของวันนั้น' : `${code} · ${word ? 'เลือกเอง' : 'ตามวันจริง'}`;
    tabs.querySelectorAll('button').forEach((b) => b.classList.toggle('is-on', b.dataset.p === p.code));
    list.replaceChildren();
    for (const [c, a, b] of p.sets) {
      const x = button(c, () => pick(c), list);
      x.title = `${a} / ${b}`.replaceAll('|', '');
      x.classList.toggle('is-on', c === code && !special);
    }
    dateIn.value = date;
    timeIn.value = at;
    const url = new URL(location.href);
    url.searchParams.set('words', word ?? '');
    url.searchParams.set('date', date);
    url.searchParams.set('at', at);
    history.replaceState(null, '', url);
    if (play) h.play();
  }
  function pick(c: string | null) {
    word = c;
    if (c && greets(date)) date = iso(new Date(+when() + DAY));
    if (c && phaseOf(at).code !== c[0]) at = HOURS[c[0] as PhaseCode];
    apply();
  }
  const step = (n: number) => {
    const c = word ?? daily(phaseOf(at), wordsDay(when()));
    pick(all[(all.indexOf(c) + n + all.length) % all.length]);
  };
  const move = (n: number) => { const d = new Date(`${date}T12:00:00`); d.setDate(d.getDate() + n); date = iso(d); word = null; apply(); };

  for (const p of phases) button(NAMES[p.code], () => { at = HOURS[p.code]; word = null; apply(); }, tabs).dataset.p = p.code;
  button('‹ ก่อนหน้า', () => step(-1), tools);
  button('ถัดไป ›', () => step(1), tools);
  button('เล่นซ้ำ', () => apply(), tools);
  button('ตามวันจริง', () => pick(null), tools);
  button('‹', () => move(-1), days).setAttribute('aria-label', 'วันก่อนหน้า');
  const dateIn = el('input', '', days);
  dateIn.type = 'date';
  dateIn.setAttribute('aria-label', 'วันที่');
  dateIn.addEventListener('change', () => { if (dateIn.value) { date = dateIn.value; word = null; apply(); } });
  button('›', () => move(1), days).setAttribute('aria-label', 'วันถัดไป');
  const timeIn = el('input', '', days);
  timeIn.type = 'time';
  timeIn.setAttribute('aria-label', 'เวลา');
  timeIn.addEventListener('change', () => { if (timeIn.value) { at = timeIn.value; word = null; apply(); } });
  button('ตาราง 30 วัน', () => table(), days);
  button('ซ่อน (H)', () => { panel.hidden = true; }, days);

  // ───────── 30 days at a glance: tap a code to read it on that day ─────────
  let sheet: HTMLElement | null = null;
  const close = () => { sheet?.remove(); sheet = null; };
  function table() {
    if (sheet) return close();
    sheet = document.createElement('div');
    sheet.className = 'dev-table';
    button('ปิด', close, sheet);
    const t = el('table', '', sheet);
    const head = el('tr', '', el('thead', '', t));
    el('th', 'วัน', head);
    phases.forEach((p) => el('th', NAMES[p.code], head));
    const body = el('tbody', '', t);
    for (let i = 0; i < 30; i++) {
      const d = new Date(`${date}T12:00:00`);
      d.setDate(d.getDate() + i);
      const key = iso(d);
      const tr = el('tr', '', body);
      el('th', key, tr);
      for (const p of phases) {
        const td = el('td', '', tr);
        if (greets(key) && p.code !== 'L') { td.textContent = 'พิเศษ'; continue; }
        // the night of a special day belongs to its greeting until midnight: its words come after
        button(daily(p, wordsDay(d)), () => {
          close();
          word = null;
          date = key;
          at = HOURS[p.code];
          if (greets(key)) { const n = new Date(d); n.setDate(n.getDate() + 1); date = iso(n); at = '00:30'; }
          else if (p.code === 'L') at = '23:00';
          apply();
        }, td);
      }
    }
    document.body.append(sheet);
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') close();
    if (e.key.toLowerCase() === 'h' && !e.metaKey && !e.ctrlKey && !e.altKey && !(e.target instanceof HTMLInputElement && e.target.type !== 'range')) panel.hidden = !panel.hidden;
  });
  panel.hidden = new URLSearchParams(location.search).get('panel') === 'off'; // H brings it back
  document.body.append(panel);
  document.querySelector('.dev-wx')?.classList.add('is-away');
  apply();
}
