// Which words on which day (src/scripts/words.ts), and are its promises kept?
//   node scripts/check-daily-words.mjs                          the next 30 days
//   node scripts/check-daily-words.mjs 2026-12-26 2027-01-24    these days
//   …and a file of the words as they were approved, as a last argument, to compare every letter
import { readFileSync } from 'node:fs';
import { phases } from '../src/data/lines.ts';
import { codeOf, inTurn, wordsDay } from '../src/scripts/words.ts';

const DAY = 86400000;
const num = (s) => Date.parse(`${s}T00:00:00Z`) / DAY;
const iso = (d) => new Date(d * DAY).toISOString().slice(0, 10);
const args = process.argv.slice(2);
const file = args.find((a) => a.endsWith('.md'));
const [a, b] = args.filter((x) => /^\d{4}-/.test(x));
const from = a ? num(a) : wordsDay();
const to = b ? num(b) : from + 29;
const codes = Object.fromEntries(phases.map((p) => [p.code, p.sets.map(([c]) => c)]));
const of = (p, d) => codeOf(p, codes[p], d);
const turn = (p, d) => inTurn(p, codes[p], d); // (the order itself, without the days picked by hand)
const SPECIAL = ['01-01', '05-31', '12-15', '12-25'];
const special = (d) => SPECIAL.includes(iso(d).slice(5));
const said = (p, d) => p === 'L' || !special(d); // is this turn an ordinary one?

console.log('day          M    A    S    E    L');
for (let d = from; d <= to; d++) console.log(iso(d), '', 'MASEL'.split('').map((p) => (said(p, d) ? of(p, d) : ' · ')).join('  '));

let ok = true;
const check = (what, good) => { ok &&= !!good; console.log(good ? 'ok  ' : 'FAIL', what); };

const all = phases.flatMap((p) => p.sets);
const SIZE = { M: 15, A: 15, S: 16, E: 15, L: 15 };
check('76 codes, none twice, 15 for each time of day and 16 for sunset', new Set(all.map(([c]) => c)).size === 76 && phases.every((p) => p.sets.length === SIZE[p.code] && p.sets.every(([c]) => c[0] === p.code)));
check('152 lines, none empty', all.flatMap((s) => s.slice(1)).filter(Boolean).length === 152);
if (file) {
  const rows = [...readFileSync(file, 'utf8').matchAll(/^\| ([MASEL]\d\d) \| (.+?) \| (.+?) \|$/gm)].map((m) => m.slice(1, 4).join('\n'));
  check('every letter as approved', rows.length === 76 && rows.every((r, i) => r === all[i].join('\n').replaceAll('|', '')));
}

const groups = {
  M: 'M01/M13 M01/M14 M03/M09/M16', A: 'A04/A09 A05/A07/A16 A08/A11/A12 A06/A15', S: 'S03/S14 S10/S17 S12/S13',
  E: 'E02/E06/E08 E11/E13/E14', L: 'L01/L03/L05/L06 L07/L09 L08/L13/L18 L11/L14/L15 L10/L17/L19',
};
const start = num('2026-12-01');
for (const [name, days] of [['365 days', 365], ['3 years, with 29 Feb 2028', 1200], ['60 years', 21915]]) {
  for (const p of 'MASEL') {
    const turns = [];
    for (let d = start; d < start + days; d++) if (said(p, d)) turns.push([turn(p, d), d]);
    let whole = true;
    for (let i = 0; i + SIZE[p] <= turns.length; i += SIZE[p]) whole &&= new Set(turns.slice(i, i + SIZE[p]).map(([c]) => c)).size === SIZE[p];
    const seen = {};
    let gap = Infinity;
    for (const [c, d] of turns) { if (seen[c]) gap = Math.min(gap, d - seen[c]); seen[c] = d; }
    const near = turns.filter(([c], i) => i && groups[p].split(' ').some((g) => g.includes(c) && g.includes(turns[i - 1][0]))).length;
    check(`${name}, ${p}: all ${SIZE[p]} in every round; closest repeat ${gap} days; alike neighbours ${near}`, whole && gap >= 11 && near === 0);
  }
}

const picked = [];
for (let d = start; d < start + 1200; d++) for (const p of 'MASEL') if (of(p, d) !== turn(p, d)) picked.push(`${iso(d)} ${turn(p, d)} → ${of(p, d)}`);
check(`picked by hand: ${picked.join(', ')}`, picked.join() === '2026-12-26 L01 → L19');

const day = (...x) => iso(wordsDay(new Date(...x)));
check('26 Dec 22:00 and 27 Dec 00:00, 04:59 are one night; 05:00 is the 27th',
  day(2026, 11, 26, 22) === '2026-12-26' && day(2026, 11, 27) === '2026-12-26' && day(2026, 11, 27, 4, 59, 59) === '2026-12-26' && day(2026, 11, 27, 5) === '2026-12-27');
check('month, year and leap day', day(2027, 0, 1, 2) === '2026-12-31' && day(2027, 2, 1, 4) === '2027-02-28' && day(2028, 1, 29, 4) === '2028-02-28' && day(2028, 2, 1, 4) === '2028-02-29');
let whole = true;
for (let t = +new Date(2026, 11, 1, 0, 30), last = null; t < +new Date(2028, 11, 31); t += 1800000) {
  const d = wordsDay(new Date(t));
  if (last !== null && d !== last && !(d === last + 1 && new Date(t).getHours() === 5)) whole = false;
  last = d;
}
check(`every half hour for two years in ${Intl.DateTimeFormat().resolvedOptions().timeZone}: a new day at 05:00, once, and only then`, whole);
check('a wrong clock still gets words', ['1970-01-01', '2001-05-05', '2199-01-01', '9999-12-30'].every((s) => 'MASEL'.split('').every((p) => codes[p].includes(of(p, num(s))))));
process.exit(ok ? 0 : 1);
