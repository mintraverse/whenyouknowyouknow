// Which sky on which day (src/scripts/daily.ts), and are its promises kept?
//   node scripts/check-daily-sky.mjs                          the next 14 days
//   node scripts/check-daily-sky.mjs 2026-12-24 2027-01-15    these days
import { DAILY, paletteOf, thaiDay } from '../src/scripts/daily.ts';

const DAY = 86400000;
const num = (s) => Date.parse(`${s}T00:00:00Z`) / DAY;
const iso = (d) => new Date(d * DAY).toISOString().slice(0, 10);
const from = process.argv[2] ? num(process.argv[2]) : thaiDay();
const to = process.argv[3] ? num(process.argv[3]) : from + 13;
for (let d = from; d <= to; d++) console.log(iso(d), paletteOf(d));

const start = num('2026-12-24');
let ok = true;
const check = (what, good) => { ok &&= good; console.log(good ? 'ok  ' : 'FAIL', what); };
const count = (days) => {
  const c = Object.fromEntries(DAILY.map((id) => [id, 0]));
  for (let d = start; d < start + days; d++) c[paletteOf(d)]++;
  return c;
};
const year = count(365);
console.log('365 days:', JSON.stringify(year));
check('365 days: every sky 60 or 61 times', Object.values(year).every((n) => n === 60 || n === 61));
const N = 3650;
const days = Array.from({ length: N }, (_, i) => paletteOf(start + i));
check('10 years: all six in every round', Array.from({ length: Math.floor(N / 6) }, (_, r) => new Set(days.slice(r * 6, r * 6 + 6)).size).every((n) => n === 6));
check('10 years: never the same sky two days running, nor with one day between', days.every((p, i) => p !== days[i - 1] && p !== days[i - 2]));
const orders = Array.from({ length: Math.floor(N / 6) }, (_, r) => days.slice(r * 6, r * 6 + 6).join());
check('10 years: no order comes back within 60 rounds', orders.every((o, i) => !orders.slice(Math.max(0, i - 60), i).includes(o)));
const at = (s) => iso(thaiDay(Date.parse(s)));
check('a new day at midnight in Thailand', at('2026-12-31T23:59:59.999+07:00') === '2026-12-31' && at('2027-01-01T00:00:00+07:00') === '2027-01-01');
check('one moment, one day, whatever the time zone', at('2026-12-31T17:00:00Z') === '2027-01-01' && at('2026-12-31T12:00:00-05:00') === '2027-01-01');
check('leap day', at('2028-02-28T17:00:00Z') === '2028-02-29' && at('2028-02-29T17:00:00Z') === '2028-03-01');
process.exit(ok ? 0 : 1);
