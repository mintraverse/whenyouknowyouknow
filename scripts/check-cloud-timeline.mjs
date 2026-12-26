/**
 * The cloud timeline (src/scripts/timeline.ts) on paper: `node scripts/check-cloud-timeline.mjs [days] [YYYY-MM-DD]`
 * prints the next 14 days and checks a whole stretch of them. No browser needed.
 */
import { createHash } from 'node:crypto';
import { shareOf, slotAt } from '../src/scripts/timeline.ts';

const MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR, THAI = 7 * HOUR;
const KINDS = ['cumulus', 'cirrus', 'altocumulus', 'stratocumulus', 'cirrocumulus'];
const days = Number(process.argv[2]) || 365;
const from = process.argv[3] ? Date.parse(`${process.argv[3]}T00:00:00+07:00`) : Math.floor((Date.now() + THAI) / DAY) * DAY - THAI;
const hm = (t) => new Date(t + THAI).toISOString().slice(11, 16), ymd = (t) => new Date(t + THAI).toISOString().slice(0, 10);
const pct = (n) => `${(n * 100).toFixed(1).padStart(5)}%`;
let bad = 0;
const check = (name, ok, note = '') => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${note ? `  (${note})` : ''}`); };

for (let d = 0; d < 14; d++) {
  const a = from + d * DAY, out = [];
  for (let s = slotAt(a); s.start < a + DAY; s = slotAt(s.end)) out.push(`${hm(s.start)} ${s.kind}`);
  console.log(ymd(a), out.join(' · '));
}

const slots = [];
for (let s = slotAt(from); s.start < from + days * DAY; s = slotAt(s.end)) slots.push(s);
const long = slots.map((s) => s.end - s.start), total = long.reduce((a, b) => a + b, 0);
console.log(`\n${days} days from ${ymd(from)}: ${slots.length} parts, ${(slots.length / days).toFixed(2)} a day`);
console.log('kind            parts   time   | 05-10  10-15  15-19  19-05 (share of the time in those hours, Thailand)');
const part = (h) => (h >= 5 && h < 10 ? 0 : h >= 10 && h < 15 ? 1 : h >= 15 && h < 19 ? 2 : 3);
const byHour = Object.fromEntries(KINDS.map((k) => [k, [0, 0, 0, 0]])), sum = [0, 0, 0, 0], hours = Object.fromEntries(KINDS.map((k) => [k, new Set()]));
for (let t = from; t < from + days * DAY; t += 10 * MIN) { const h = ((t + THAI) % DAY) / HOUR, k = slotAt(t).kind; byHour[k][part(h)]++; sum[part(h)]++; hours[k].add(Math.floor(h)); }
for (const k of KINDS) console.log(k.padEnd(14), pct(slots.filter((s) => s.kind === k).length / slots.length), pct(slots.reduce((n, s) => n + (s.kind === k ? s.end - s.start : 0), 0) / total), ' |', byHour[k].map((n, i) => pct(n / sum[i])).join(' '));

const seen = {};
for (let d = 0; d < days; d++) { const kinds = new Set(); for (let s = slotAt(from + d * DAY); s.start < from + (d + 1) * DAY; s = slotAt(s.end)) kinds.add(s.kind); seen[kinds.size] = (seen[kinds.size] ?? 0) + 1; }
console.log('kinds in one day:', JSON.stringify(seen));
const gaps = Object.fromEntries(KINDS.map((k) => { let last = slots[0].start, most = 0; for (const s of slots) if (s.kind === k) { most = Math.max(most, s.start - last); last = s.end; } return [k, `${(most / HOUR).toFixed(0)} h`]; }));
console.log('longest time without it:', JSON.stringify(gaps), '\n');

check('each part lasts 2 to 4 hours', Math.min(...long) >= 2 * HOUR && Math.max(...long) <= 4 * HOUR, `${Math.min(...long) / MIN} to ${Math.max(...long) / MIN} min`);
const turns = slots.map((s) => s.turn / MIN);
check('each change takes 20 to 40 minutes', Math.min(...turns) >= 20 && Math.max(...turns) <= 40, `${Math.min(...turns)} to ${Math.max(...turns)} min`);
check('no gaps, no overlaps', slots.every((s, i) => !i || s.start === slots[i - 1].end));
const line = slots.map((s) => s.kind);
check('never the same kind twice in a row', line.every((k, i) => !i || k !== line[i - 1]));
const tune = (n) => line.filter((_, i) => i >= 2 * n && line.slice(i - n, i).every((k, j) => k === line[i - 2 * n + j])).length;
check('no short tune played twice in a row (2, 3 or 4 long)', !tune(2) && !tune(3) && !tune(4), `5 long: ${tune(5)}, 6 long: ${tune(6)}`);
const day = (d) => { let o = ''; for (let t = 0; t < DAY; t += 15 * MIN) o += slotAt(from + d * DAY + t).kind[3]; return o; }, all = Array.from({ length: days }, (_, d) => day(d));
let same = 0, near = 0; for (let d = 1; d < days; d++) for (let i = 0; i < 96; i++) { near++; if (all[d][i] === all[d - 1][i]) same++; }
const chance = KINDS.reduce((n, k) => n + (slots.reduce((m, s) => m + (s.kind === k ? s.end - s.start : 0), 0) / total) ** 2, 0);
check('no two days alike', new Set(all).size === days, `same kind at the same hour the next day: ${pct(same / near).trim()}, by chance ${pct(chance).trim()}`);
const onHour = slots.filter((s) => (s.start / MIN) % 60 === 0).length;
check('changes are not on the hour', onHour / slots.length < 0.04, `${onHour} of ${slots.length}`);
check('every kind at every hour of the day', KINDS.every((k) => hours[k].size === 24), KINDS.map((k) => hours[k].size).join('/'));
let jump = 0, off = 0;
for (let t = from; t < from + Math.min(days, 40) * DAY; t += 5000) { let n = 0; for (const k of KINDS) { const v = shareOf(k, t); n += v; jump = Math.max(jump, Math.abs(v - shareOf(k, t + 5000))); } off = Math.max(off, Math.abs(n - 1)); }
check('shares always add up to one and never jump', off < 1e-9 && jump < 0.01, `largest step in 5 s: ${jump.toFixed(4)}`);
for (const [name, at] of [['midnight', '2026-12-27'], ['a new month', '2027-02-01'], ['the new year', '2027-01-01'], ['29 February', '2028-02-29'], ['1 March of a leap year', '2028-03-01'], ['2100 (no leap year)', '2100-03-01']]) {
  const m = Date.parse(`${at}T00:00:00+07:00`), a = slotAt(m - 1), b = slotAt(m);
  check(`nothing special at ${name}`, a.n === b.n || a.end === b.start, `${a.kind} ${hm(a.start)} to ${hm(b.end)}${a.n === b.n ? ', runs straight through' : ''}`);
}
const back = slotAt(from + 400 * DAY), again = [slotAt(from), slotAt(from + 400 * DAY)][1];
check('the same answer whatever was asked before', JSON.stringify(back) === JSON.stringify(again));
const t0 = performance.now(); slotAt(Date.parse('2060-01-01')); const ms = performance.now() - t0;
check('quick, even 33 years from now', ms < 200, `${ms.toFixed(0)} ms`);
const print = []; for (let t = Date.UTC(2026, 11, 26); t < Date.UTC(2028, 11, 26); t += 7 * MIN) print.push(slotAt(t).kind[3] + slotAt(t).n + ':' + KINDS.map((k) => shareOf(k, t)).join());
console.log('\nfingerprint of two years, every 7 minutes:', createHash('sha256').update(print.join('|')).digest('hex').slice(0, 24));
if (bad) process.exit(1);
