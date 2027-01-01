/**
 * Everything around the sky: phase lines, ink colour, the time slider,
 * hidden wonders, Smile Bloom.
 */
import { augThird, christmas, cloudOnly, giftDay, giftWords, missionDay, moonLines, nameCloud, nameSecret, newYear, nudge as NUDGE, phases, songs, treetop, wish, wonders } from '../data/lines';
import { daysToChristmas, forceDay, forceEvening, isChristmasDay, isChristmasNight, isFullMoonNight, isGiftDay, isMissionDay, isNewYearDay, newYearStars } from './nights';

// ───────── local preview only (never in the built site): pretend it's another night ─────────
//   ?night=12-24        tonight is the evening of 24 Dec (MM-DD)
//   ?day=12-25          today is 25 Dec (the calendar date: the Christmas / New Year (01-01) greeting)
//   &midnight=25        25 s from now it turns midnight and the next day begins (with ?day=)
//   &at=22:00           move the sun / moon to this time
//   ?pal=golden         hold one of the six skies (original, peach, lavender, aqua, candy, golden); without it: today's
//   ?season             the seasons of Chiang Mai, with a panel of their own (dev-season.ts)
//   &show=tree          start this constellation a few seconds in (tree, lyra, orion, …)
const devQ = import.meta.env.DEV ? new URLSearchParams(location.search) : null;
if (devQ?.get('night') && /^\d{2}-\d{2}$/.test(devQ.get('night')!)) forceEvening(devQ.get('night'));
if (devQ?.get('day') && /^\d{2}-\d{2}$/.test(devQ.get('day')!)) forceDay(devQ.get('day')); // ?day=12-25: today's date
import { isSecretMinute, roll, starAt } from './constellations';
import { note as liveNote, type Note } from '../data/note';
import { isNoteActive, mountNote, readId, setReadId } from './note';
import { mountCamera, type Camera } from './camera';
import { mountDarkroom } from './yoursky';
import { mountPreview } from './preview';
import { waits } from './waits';
import { skyTime } from './timeline';
import { DAILY, paletteOf, thaiDay, type PaletteId } from './daily';
import { codeOf, wordsDay } from './words';
import { breeze } from './breeze';
import { mountFavicon } from './favicon';
import { aur } from './aurora-lay';
import { rooms } from './pearlveil';
import { mountSkyOnly } from './skyonly';
import { lightOf, SET } from './season';
import { citiesAt, paintWeather, type CityWeather, type Forecast, type Sky } from './weather';
import { clock, cloudClear, wordsClear, constellations, cornerLine, holdPalette, mix, moonSky, mountSky, onSky, phaseCue, quiet, setCloudWeather, shootingStarAt, shootingStarNear, skyDrawn, type RGB, type SkyState } from './sky';

const $ = <T extends Element = HTMLElement>(s: string) => document.querySelector<T>(s);
const $$ = <T extends Element = HTMLElement>(s: string) => Array.from(document.querySelectorAll<T>(s));
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const rand = (a: number, b: number) => a + Math.random() * (b - a);

const root = document.documentElement;
const canvas = $<HTMLCanvasElement>('[data-sky]')!;
const pageEls = $$('[data-page]'); // everything that isn't sky (the tag; and all the rest)
const pageEl = pageEls[pageEls.length - 1];
let skyOnly: ReturnType<typeof mountSkyOnly> | null = null; // just the sky. (at the end of this file)
const cloudWonders = $$<HTMLElement>('[data-wonder="cloud"]');
const starWonders = $$<HTMLElement>('[data-wonder="star"]');

if (import.meta.env.DEV && DAILY.includes(devQ?.get('pal') as PaletteId)) holdPalette(devQ!.get('pal') as PaletteId);
mountSky(canvas, cloudWonders);
mountFavicon();

// ───────── ink: dark text on a bright sky, light text after dusk ─────────
const CREAM: RGB = [245, 239, 227];
const AMBER: RGB = [150, 80, 22];
const GOLD: RGB = [242, 196, 109];
const AQUA: RGB = [133, 224, 212]; // aqua splash #85E0D4
const AQUA_DEEP: RGB = [14, 110, 102]; // the same aqua, deeper, for a bright sky
const MINT_LIGHT: RGB = [184, 240, 228]; // a lighter mint for "one smile unlocked!"
const MINT_INK: RGB = [6, 84, 78]; // the same mint, deep enough to read on a bright sky or a sunset
const WHITE: RGB = [255, 255, 255];
const MIDNIGHT: RGB = [20, 30, 70]; // midnight blue: dark text at dawn and over a sunset, where it needs every bit of contrast
// by day, dark text is dusty blue instead: like blue ink written on a sky postcard (deep, but not black)
const DUSTY: RGB = [48, 74, 105]; // #304A69, the words in the middle
const DUSTY_SOFT: RGB = [59, 85, 114]; // #3B5572, the tag, the dial line, the smile and signature
const DUSTY_DEEP: RGB = [28, 47, 74]; // #1C2F4A, the small dial words (time, ↺ now): deeper so they stay ≥ 4.5:1
const LAVENDER_WHITE: RGB = [234, 228, 255]; // the glow around the words at night
let lastInk = -1;
let lastNight = -1;


function paintInk(s: SkyState) {
  // the words' colours are chosen from the real sky behind each part of the page (see paintRegions);
  // only the accent still follows the hour
  if (Math.abs(s.ink - lastInk) > 0.01) {
    lastInk = s.ink;
    const acc = mix(AMBER, GOLD, s.ink);
    root.style.setProperty('--accent', `${acc[0] | 0} ${acc[1] | 0} ${acc[2] | 0}`);
  }
  // which hidden wonders can be found right now
  const night = Math.round(s.stars * 20) / 20;
  const xmas = isChristmasNight() ? 1 : 0; // the tree's star (and the full moon) can come and go with the date, too
  const full = isFullMoonNight() ? 1 : 0;
  const lyraIn = Math.round(constellations.level('lyra') * 20) / 20; // Vega can be tapped only while Lyra is in the sky
  if (night + xmas * 10 + full * 100 + lyraIn * 1000 !== lastNight) {
    lastNight = night + xmas * 10 + full * 100 + lyraIn * 1000;
    const dayA = Math.max(0, Math.min(1, (s.cA - 0.4) / 0.4)) * (1 - s.stars);
    starWonders.forEach((el) => setFindable(el, s.stars * (el === vega ? lyraIn : el === standIn ? 1 - lyraIn : 1)));
    for (const el of [vega, standIn]) if (el) el.style.display = Number(el.style.getPropertyValue('--seen')) > 0 ? '' : 'none'; // gone means gone: nothing there to press
    if (treeTop) setFindable(treeTop, isChristmasNight() ? s.stars : 0);
    // the moon rises with the evening light and is gone a little before the stars at dawn
    const moonA = full ? Math.max(0, Math.min(1, (s.stars - 0.08) / 0.82)) : 0;
    // the moon answers a tap as long as it can be seen at all (from ~19:00, until it has all but gone at dawn);
    // the stars wait until they are properly there (0.35)
    if (moonEl) setFindable(moonEl, moonA, 0.12);
    moonSky.a = moonA; // the small stars around it dim a little (sky.ts)
    cloudWonders.forEach((el) => setFindable(el, dayA));
  }
}

function setFindable(el: HTMLElement, a: number, from = 0.35) {
  el.style.setProperty('--seen', a.toFixed(2));
  const on = a > from;
  el.toggleAttribute('disabled', !on);
  el.tabIndex = on ? 0 : -1;
  el.toggleAttribute('aria-hidden', !on); // out of sight is out of the screen reader's list too
}

// ───────── phase lines: fade in, stay a little, fade out ─────────
const whisper = $('[data-whisper]')!;
let littleNote: { isOpen: () => boolean; close: (quick?: boolean) => void } | null = null; // A Little Note, when there is one
let shownWords = ''; // which words were said last: the day they belong to, and the phase
let whisperT: number[] = [];

const phaseAt = (h: number) => {
  let p = phases[phases.length - 1];
  for (const ph of phases) if (h + 1e-6 >= ph.from) p = ph; // (a hair early: the dial's sums can land just under the hour)
  return p;
};
// local preview only (dev-words.ts): a pretend date, and one set held whatever the day
let devShift = 0;
let devWord: string | null = null;
/** the day's two lines for a phase */
function wordsOf(p: (typeof phases)[number], day: number) {
  let code = codeOf(p.code, p.sets.map(([c]) => c), day);
  if (import.meta.env.DEV && devWord?.startsWith(p.code)) code = devWord;
  return p.sets.find(([c]) => c === code)!.slice(1);
}

function clearWhisper() {
  whisperT.forEach((t) => waits.clear(t));
  whisperT = [];
}

// ───────── the nudge: "แล้วคุณล่ะคะ ยิ้มได้หรือยัง :)" — once, after the sky has gone quiet ─────────
const nudgeEl = $('[data-nudge]');
const smileWrap = $('[data-smile]');
const smileBtn = $<HTMLButtonElement>('[data-smile-btn]');
let nudged = false; // asked already this visit (or no need: they smiled)
let nudgeOn = false;
let nudgeWaitT = 0;
let nudgeT: number[] = [];
const QUIET = 2750; // the sky stays silent this long before asking

// ───────── the time dial waits its turn (Mintra, 2026-12-21) ─────────
// smile → the day's words → (if they haven't smiled) the nudge; once the last of these is ~70% faded out,
// the dial on the right fades in slowly (1.8 s), and only then its little "move the sun" hint
const dialWrapEl = $('[data-dial-wrap]');
let dialIn = false;
let dialT = 0;
let afterDialIn: (() => void) | null = null;

// ───────── weather & temperature: a little discovery under the dial (Mintra, 2026-12-22) ─────────
// The sky stays as clean as it always was. While the dial is at now, a tap on the time brings in the weather of
// two cities, in `↺ now`'s place under the rail: CNX and BKK, and "hourly forecast ⓘ"; ⓘ brings in the credit (and
// lets it go again). It all melts away on
// a second tap of the time, a tap anywhere else (but ⓘ and the credit's links), Escape, moving the sun, or anything
// else being opened. Back at now it stays away until the time is tapped again; never next to a pretend time.
// The data: MET Norway's hourly forecast for the middle of Chiang Mai and Bangkok, fetched by GitHub Actions
// every 6 hours into the site's own weather.json (scripts/fetch-weather.mjs). The page picks this hour (Bangkok
// time) and moves on with the clock; with no fitting hour there is simply no weather. No visitor location,
// no permission, no third party, no tracking.
const wxEl = $('[data-wx]');
const wxRows = $('[data-wx-rows]');
const wxInfo = $<HTMLButtonElement>('[data-wx-info]');
const timeTap = $<HTMLButtonElement>('[data-time-tap]');
const SKIES: Sky[] = ['clear', 'partly', 'cloudy', 'rain'];
const HOUR = 3600000;
const wxOff = import.meta.env.DEV && devQ?.get('wx') === 'off';
let wxCities: CityWeather[] | null = null;
let wxHour = 0; // the hour (ms, UTC) the cities are for
let wxMock = false; // local preview with made-up weather (?cnx= / ?bkk= / ?cnxt= / ?bkkt=)
let forecast: Forecast | null = null;
if (import.meta.env.DEV && wxEl && !wxOff && ['cnx', 'bkk', 'cnxt', 'bkkt'].some((k) => devQ?.has(k))) {
  const sky = (v: string | null | undefined, d: Sky) => (SKIES.includes(v as Sky) ? (v as Sky) : d);
  const temp = (v: string | null | undefined, d: number) => (v && !Number.isNaN(Number(v)) ? Number(v) : d);
  wxMock = true;
  wxCities = [
    { code: 'CNX', name: 'Chiang Mai', sky: sky(devQ?.get('cnx'), 'clear'), temp: temp(devQ?.get('cnxt'), 19) },
    { code: 'BKK', name: 'Bangkok', sky: sky(devQ?.get('bkk'), 'cloudy'), temp: temp(devQ?.get('bkkt'), 27) },
  ];
  wxHour = Date.now() - (Date.now() % HOUR);
}
const wxNight = () => {
  // the icons' own _day / _night wins; this is for the rest (and the made-up preview, which follows the dial)
  const h = wxMock ? clock.hour() : ((wxHour / HOUR + 7) % 24);
  return h < 6 || h >= 18.25; // roughly sunrise and sunset in Thailand in December
};
let wxKey = '';
/** (re)draw the two cities when they change (the credit and its links are never redrawn) */
function paintWx(force = false) {
  if (!wxRows || !wxCities) return;
  const night = wxNight();
  const key = `${wxHour}|${night}|${wxCities.map((c) => `${c.sky}${c.night}${c.temp}`).join('|')}`;
  if (!force && key === wxKey) return;
  wxKey = key;
  paintWeather(wxRows, wxCities, night);
}
/** the time can be tapped only while it's now, the dial is in, and there is weather for this hour */
function syncTimeTap() {
  if (!timeTap) return;
  timeTap.disabled = !(wxCities && clock.isNow && dialIn);
}
let wxOpen = false;
/** the credit, behind ⓘ: every time the weather opens, it starts hidden again */
function showCredit(on: boolean) {
  wxEl?.classList.toggle('is-info', on);
  wxInfo?.setAttribute('aria-expanded', String(on));
}
let wxT = 0;
function openWeather() {
  if (!wxEl || !wxCities || !clock.isNow || !dialIn || !dialWrapEl || wxOpen) return;
  wxOpen = true;
  window.clearTimeout(wxT);
  timeTap?.setAttribute('aria-expanded', 'true');
  hideAside(true); // one voice at a time
  if (littleNote?.isOpen()) littleNote.close(true);
  // "move the sun, find another sky." is still there: it melts away first (this visit only; it isn't marked seen)
  let wait = 0;
  if (hint?.classList.contains('is-in')) {
    window.clearTimeout(hintT);
    hint.classList.remove('is-in');
    wait = reduced() ? 0 : 900;
  }
  paintWx(true);
  showCredit(false);
  wxEl.classList.remove('is-quick');
  wxEl.hidden = false;
  dialWrapEl.classList.add('has-wx');
  // onto whole pixels: the dial is centred, so it can land on a fraction, and thin lines would shift as it settles
  wxEl.style.removeProperty('--wx-x');
  wxEl.style.removeProperty('--wx-y');
  const at = wxEl.getBoundingClientRect();
  wxEl.style.setProperty('--wx-x', `${(Math.round(at.right) - at.right).toFixed(3)}px`);
  wxEl.style.setProperty('--wx-y', `${(Math.round(at.top) - at.top).toFixed(3)}px`);
  wxT = window.setTimeout(() => wxOpen && wxEl.classList.add('is-in'), wait);
}
function closeWeather(quick = false) {
  if (!wxEl || !dialWrapEl || !wxOpen) return;
  wxOpen = false;
  window.clearTimeout(wxT);
  timeTap?.setAttribute('aria-expanded', 'false');
  wxEl.classList.toggle('is-quick', quick);
  wxEl.classList.remove('is-in');
  wxT = window.setTimeout(() => {
    if (wxOpen) return;
    wxEl.hidden = true;
    showCredit(false); // only now: until here it melts away with the rest
    dialWrapEl.classList.remove('has-wx');
  }, quick ? 500 : 1100);
}
async function loadForecast() {
  try {
    const r = await fetch(`${import.meta.env.BASE_URL.replace(/\/$/, '')}/weather.json`, { cache: 'no-cache' });
    forecast = r.ok ? ((await r.json()) as Forecast) : null;
  } catch {
    forecast = null; // offline, or no weather.json in this build: no weather, that's all
  }
}
function pickHour() {
  if (wxMock) { wxHour = Date.now() - (Date.now() % HOUR); return; }
  const got = forecast ? citiesAt(forecast, Date.now()) : null;
  wxCities = got?.cities ?? null;
  wxHour = got?.hour ?? 0;
}
/** the clouds follow this hour's weather in Chiang Mai (sky.ts); moving the sun doesn't change it. No forecast: the usual sky */
let devSky = devQ?.get('sky') ?? null; // local preview: ?sky=original|clear|partly|cloudy|rain
function skyWeather(ms?: number) {
  const real = wxCities?.find((c) => c.code === 'CNX')?.sky ?? null;
  setCloudWeather(import.meta.env.DEV && devSky ? (SKIES.includes(devSky as Sky) ? (devSky as Sky) : null) : real, ms);
}
if (import.meta.env.DEV && devSky) skyWeather(0);
if (import.meta.env.DEV) (window as unknown as { __weather: unknown }).__weather = (k: string, ms = 0) => { devSky = k; skyWeather(ms); };
/** on load, then at the top of every hour (the page may stay open): pick this hour's forecast. Each hour the
 *  file is read again (from this site, a quick check), so a page left open picks up the newer forecasts too */
async function wxTick(first: boolean) {
  if (!wxMock && (!first || !forecast)) await loadForecast();
  pickHour();
  skyWeather();
  if (!wxCities) closeWeather(true);
  else paintWx(); // if it's open, the new hour shows in place
  syncTimeTap();
  window.setTimeout(() => wxTick(false), HOUR - (Date.now() % HOUR) + 3000);
}
if (wxEl && !wxOff) void wxTick(true);
if (timeTap && wxEl) {
  timeTap.addEventListener('click', () => (wxOpen ? closeWeather() : openWeather()));
  wxInfo?.addEventListener('click', () => { if (wxOpen) showCredit(!wxEl.classList.contains('is-info')); });
  document.addEventListener('click', (e) => {
    const t = e.target as Element;
    if (!wxOpen || !t.isConnected) return;
    if (t.closest('[data-time-tap], [data-wx-info], .wx__credit a')) return;
    closeWeather();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !wxOpen) return;
    const inside = (document.activeElement as Element | null)?.closest('.wx');
    closeWeather();
    if (inside) timeTap.focus({ preventScroll: true });
  });
}

function revealDial(afterMs = 0) {
  if (dialIn || !dialWrapEl) return;
  waits.clear(dialT);
  dialT = waits.set(() => {
    if (dialIn) return;
    dialIn = true;
    dialWrapEl.inert = false;
    dialWrapEl.classList.add('is-in');
    syncTimeTap();
    afterDialIn?.();
  }, afterMs);
}
if (dialWrapEl) {
  if (reduced()) { dialIn = true; dialWrapEl.classList.add('is-in', 'is-still'); }
  else {
    dialWrapEl.inert = true; // not there yet: nothing to reach
    window.setTimeout(() => revealDial(), 45000); // whatever happens, it never stays away longer than this
  }
}

// While words are up in the middle of the sky the dial steps back, and comes in again as they melt away, just like
// after the day's words (Mintra, 2026-12-23). Except when the dial itself brought the words (the sun was moved, or
// `↺ now`), or it's being used by keyboard: it never slips out from under someone's hand
let dialUsedAt = -Infinity;
let dialBackT = 0;
function dialStepsBack() {
  if (!dialIn || !dialWrapEl || reduced()) return;
  waits.clear(dialBackT);
  if (dragging || performance.now() - dialUsedAt < 2500 || dialWrapEl.querySelector(':focus-visible')) return;
  closeWeather(true);
  dialWrapEl.inert = true;
  dialWrapEl.classList.add('is-away');
}
function dialComesBack(afterMs: number) {
  if (!dialWrapEl?.classList.contains('is-away')) return;
  waits.clear(dialBackT);
  dialBackT = waits.set(() => {
    dialWrapEl.inert = false;
    dialWrapEl.classList.remove('is-away');
  }, afterMs);
}

function scheduleNudge(afterMs: number) {
  waits.clear(nudgeWaitT);
  if (nudged || !nudgeEl) return;
  nudgeWaitT = waits.set(showNudge, afterMs + QUIET);
}

function showNudge() {
  // NUDGE PAUSED (Mintra, 2026-12-23): the question isn't asked for now; the sky has been quiet, so the dial just comes.
  // To bring it back: remove the line below and the comment marks around the block, and the other "NUDGE PAUSED" further down
  revealDial();
  /*
  if (smileWrap?.classList.contains('is-bloomed')) revealDial(); // they've smiled already: no question, the dial comes
  if (nudged || !nudgeEl || smileWrap?.classList.contains('is-bloomed')) return;
  if (littleNote?.isOpen()) return; // asked again once the note has gone (its onClose)
  nudged = true;
  nudgeOn = true;
  // keep the last word and the smile on one line, so ":)" never ends up alone on a narrow phone
  const cut = NUDGE.lastIndexOf(' ', NUDGE.lastIndexOf(' ') - 1);
  nudgeEl.textContent = NUDGE.slice(0, cut + 1);
  const tail = document.createElement('span');
  tail.className = 'nowrap';
  tail.textContent = NUDGE.slice(cut + 1);
  nudgeEl.append(tail);
  nudgeEl.classList.remove('is-leaving');
  nudgeEl.classList.add('is-in'); // fades in over 1.8 s
  smileWrap?.classList.add('is-hushed'); // `made you smile?` steps back: one voice asking at a time
  constellations.hold(true); // no new lines in the sky while it asks; a shown group steps back
  // once the line is fully in (1.8 s) and a beat later (600 ms), the face takes one deep breath:
  // its halo swells ~20% brighter and wider over 1.8 s, then lets it out over 2.6 s, once
  nudgeT.push(waits.set(() => smileBtn?.classList.add('is-listening'), 1800 + 600));
  nudgeT.push(waits.set(() => endNudge(false), 1800 + 7000)); // holds 7 s, then fades out over 2.5 s
  */
}

/** quick = they smiled (fades with the smile), otherwise the slow 2.5 s fade */
function endNudge(quick: boolean) {
  waits.clear(nudgeWaitT);
  if (!nudgeOn || !nudgeEl) return;
  nudgeOn = false;
  nudgeT.forEach((t) => waits.clear(t));
  nudgeT = [];
  nudgeEl.classList.toggle('is-leaving', quick);
  nudgeEl.classList.remove('is-in');
  revealDial(quick ? 630 : 1750); // ~70% into its fade (0.9 s quick / 2.5 s slow)
  smileWrap?.classList.remove('is-hushed');
  constellations.hold(false);
}

const listen = $('[data-smile-listen]');
/** tapped mid-breath: hand the light over to the smile softly instead of cutting it */
function handOffListen() {
  if (!listen || !smileBtn?.classList.contains('is-listening')) return;
  const cs = getComputedStyle(listen);
  listen.style.opacity = cs.opacity;
  listen.style.transform = cs.transform;
  smileBtn.classList.remove('is-listening');
  void listen.offsetWidth;
  listen.style.transition = 'opacity 900ms ease-out, transform 900ms ease-out';
  listen.style.opacity = '0';
  listen.style.transform = 'scale(1.3)';
  window.setTimeout(() => listen.removeAttribute('style'), 950);
}
const smiled = () => { nudged = true; handOffListen(); endNudge(true); };
smileBtn?.addEventListener('click', smiled);
$('[data-smile-ask]')?.addEventListener('click', smiled);
listen?.addEventListener('animationend', () => smileBtn?.classList.remove('is-listening'));

// the Christmas greeting: 2.2 s to fade in, ~5 s to read, then a 2 s fade out, and the dial comes in
const GREET_HOLD = 60 + 2200 + 5000;
// Christmas Day opens on the tree itself: it draws (0.3–2.7 s), its star winks (2.8 s), then it slides into place
// after the words (4.2–6.2 s); the words come in once it's ~80% there (5.32 s, 2.2 s fade, clear at 7.52 s; a second
// line 1.4 s behind), then stay ~5 s. New Year's fireworks do the same
const introHold = (lines: number) => 7520 + (lines - 1) * 1400 + 5000;
// Christmas Day: the three hello stars of the countdown fly onto the tree first, so its slide and words wait 2.3 s more
const TREE_FLIGHT = 2300;
// New Year's Day has its own order (CSS: .has-stars): the three little stars of 31 Dec twinkle and open into the fireworks
// (3.35 s), the first line comes in under them (3.7 s), and as it fades (7.4 s) they slide away (7.8 s) and "happy new
// year" comes in beside them (8.8 s, clear at 11 s), then stays 5 s
const NY_HOLD = 16000;
// 15 December keeps New Year's pace (CSS: .has-pair), without its three little stars before (2.9 s): "our little sky." comes in over
// the two stars (0.8 s), they slide away (4.9 s), "two shooting stars." fades in from left to right behind them (5.2 to 7.4 s), and both
// lines stay over 5 s and leave together (Mintra, 2027-01-01)
const PAIR_HOLD = NY_HOLD - 2900;
/** a four-point sparkle (the hello stars' own shape) centred on (x, y), r from the centre to a point */
const spark4 = (x: number, y: number, r: number) => {
  const k = r * 0.12;
  const f = (n: number) => n.toFixed(2);
  return `M${f(x)} ${f(y - r)}Q${f(x + k)} ${f(y - k)} ${f(x + r)} ${f(y)}Q${f(x + k)} ${f(y + k)} ${f(x)} ${f(y + r)}Q${f(x - k)} ${f(y + k)} ${f(x - r)} ${f(y)}Q${f(x - k)} ${f(y - k)} ${f(x)} ${f(y - r)}Z`;
};

/**
 * Christmas Day links back to the countdown: the three little stars that sat around the hello smile appear where they were,
 * twinkle while the tree draws itself, then (0.4 s after) the mint one curves up onto the treetop, warming to its
 * champagne, and lights up with one soft halo while the whole tree brightens a little; the lavender and champagne ones
 * then settle on its branches as sparkles. Timers live in helloT, so moving the sun cuts it short (helloDone fades them).
 */
function xmasStars(tree: SVGSVGElement) {
  const wrap = $('[data-hello-sparks]');
  if (!hello || !wrap) return;
  const sparks = Array.from(wrap.querySelectorAll<SVGSVGElement>('.hello__spark'));
  const target = (sel: string) => tree.querySelector<SVGGraphicsElement>(sel);
  if (sparks.length < 3) return;
  tree.classList.add('has-flight');
  wrap.hidden = false;
  void wrap.offsetWidth; // let them exist (unseen) first, so they melt in instead of popping
  hello.classList.add('is-xmas');
  const at = (ms: number, fn: () => void) => helloT.push(waits.set(fn, ms));
  const fly = (src: SVGSVGElement, to: SVGGraphicsElement | null, ms: number, done: () => void, warm = false) => {
    if (!to) return;
    const hr = hello.getBoundingClientRect();
    const a = src.getBoundingClientRect();
    const b = to.getBoundingClientRect();
    const clone = src.cloneNode(true) as SVGSVGElement;
    clone.classList.add('xmas-fly');
    Object.assign(clone.style, { left: `${a.left - hr.left}px`, top: `${a.top - hr.top}px`, width: `${a.width}px`, height: `${a.height}px` });
    hello.append(clone);
    src.style.visibility = 'hidden';
    const ax = a.left + a.width / 2, ay = a.top + a.height / 2;
    const bx = b.left + b.width / 2, by = b.top + b.height / 2;
    const cx = (ax + bx) / 2 + (bx - ax) * 0.15, cy = Math.min(ay, by) - Math.max(50, Math.abs(bx - ax) * 0.6); // a soft arc, up and over
    const s = b.width / a.width;
    const from = [184, 240, 228], champ = [255, 230, 181];
    const frames: Keyframe[] = [];
    for (let i = 0; i <= 20; i++) {
      const t = i / 20, u = 1 - t;
      const x = u * u * ax + 2 * u * t * cx + t * t * bx - ax;
      const y = u * u * ay + 2 * u * t * cy + t * t * by - ay;
      const f: Keyframe = { transform: `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${(1 + (s - 1) * t).toFixed(3)})` };
      if (warm) f.fill = `rgb(${from.map((c, j) => Math.round(c + (champ[j] - c) * t)).join(' ')})`;
      frames.push(f);
    }
    clone.animate(frames, { duration: ms, easing: 'cubic-bezier(0.45, 0, 0.55, 1)', fill: 'forwards' }).onfinish = () => {
      clone.remove();
      done();
    };
  };
  // the line comes in 60 ms after this; the tree draws 0.3–2.7 s after that
  at(3160, () => fly(sparks[0], target('.greet-tree__star'), 1350, () => tree.classList.add('is-lit'), true));
  at(4760, () => fly(sparks[1], target('.greet-tree__orn--lav'), 1000, () => tree.classList.add('is-orn-a')));
  at(4960, () => fly(sparks[2], target('.greet-tree__orn--ch'), 1000, () => tree.classList.add('is-orn-b')));
}

/** lines appear one by one, stay ~9 s, then the sky is quiet again */
let secretUp = false; // the name's secret (or something tapped after it) is up or still melting away: a visit's first words wait for it
let phaseOn = false; // a phase line is up (or on its way): the night's first shooting star waits for it to fade
function say(lines: string[], kind: 'phase' | 'wonder' | 'name' | 'wish' | 'greet', icon: 'tree' | 'fireworks' | 'stars' | 'none' = 'tree', intro = false) {
  // the day's own words (on a special day its greeting stands in for them): the night's first shooting star waits for these
  const first = kind === 'phase' || kind === 'greet';
  // a little note is being read: the day's own words still come (a little dimmer, CSS); anything tapped closes it
  if (littleNote?.isOpen() && kind !== 'phase' && kind !== 'greet') littleNote.close(true);
  clearWhisper();
  secretUp = kind === 'name' || (secretUp && !first);
  augUp = false; // (maybeAugThird says so itself, right after this)
  if (first) { phaseOn = true; phaseCue('in'); }
  else if (phaseOn) { phaseOn = false; phaseCue('cancel'); } // cut short: the sky goes back to its own timing
  endNudge(false); // never two voices at once
  if (!dialIn) waits.clear(dialT); // about to come in for the first time: after these words instead
  dialStepsBack();
  const old = whisper.querySelectorAll('.line');
  old.forEach((el) => el.classList.remove('is-in'));
  const face = kind === 'name' && helloGivesWay();
  const swap = old.length || face ? 700 : 0;
  whisperT.push(waits.set(() => {
    whisper.replaceChildren(...lines.map((text) => {
      const p = document.createElement('p');
      p.className = `line line--${augUp ? 'name' : kind === 'wish' || kind === 'greet' ? 'wonder' : kind}${text === giftDay ? ' line--gift' : giftWords.includes(text) ? ' line--gift-words' : ''}`;
      if (/^[\x00-\x7f]*$/.test(text)) p.lang = 'en'; // English wonder lines get an English voice
      // Thai can break inside a word; only let lines break at the spaces between phrases
      // (a `|` in lines.ts is an invisible place to wrap)
      // (and the day's words, and the name's, never leave a :), a ♪ or a short ending alone on a line)
      (kind === 'phase' || kind === 'name' ? text.replace(/ (:\)|♪)/g, '\u00a0$1').replace(/ๆ (เลย|ค่ะ|นะคะ|กัน)(?=$|\|)/, 'ๆ\u00a0$1') : text).replace(/ ๆ/g, '\u00a0ๆ').split(' ').forEach((group, i) => {
        if (i) p.append(' ');
        group.split('|').forEach((part, j) => {
          if (j) p.append(document.createElement('wbr'));
          const span = document.createElement('span');
          span.className = 'phrase';
          span.textContent = part.replace(/♪$/, '');
          // a ♪ at the end is drawn, so it's the same little note on every device (Anuphan has none); it leans like italics
          if (part.endsWith('♪')) {
            const note = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
            note.setAttribute('class', 'line-note');
            note.setAttribute('viewBox', '0 0 13 20');
            note.setAttribute('aria-hidden', 'true');
            note.innerHTML =
              '<ellipse cx="4" cy="17" rx="3.7" ry="2.5" transform="rotate(-18 4 17)"/>' +
              '<path d="M6.7 16.4V1.1Q6.7.6 7.15.6T7.6 1.1C8.3 3.7 13.2 4.1 12.2 9.6 11.9 6.9 9.9 5.4 7.6 5V16.4Z"/>';
            span.append(note);
          }
          p.append(span);
        });
      });
      return p;
    }));
    // words from a song: its name goes beside them in the page's code, only while they're there (lines.ts)
    const song = kind === 'phase' ? songs[phases.flatMap((p) => p.sets).find((s) => s[1] === lines[0] && s[2] === lines[1])?.[0] ?? ''] : undefined;
    if (song) whisper.prepend(document.createComment(`\n  // a song in this sky ♪\n  ${song}\n`));
    whisper.dataset.kind = kind;
    const ps = Array.from(whisper.children) as HTMLElement[];
    // the wish ends on a tiny four-point star, which twinkles in a moment after its line
    if (kind === 'wish' && ps.length) {
      const star = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      star.setAttribute('class', 'wish-star');
      star.setAttribute('viewBox', '0 0 20 20');
      star.setAttribute('aria-hidden', 'true');
      star.innerHTML = '<path d="M10 0 Q11.2 8.8 20 10 Q11.2 11.2 10 20 Q8.8 11.2 0 10 Q8.8 8.8 10 0Z"/>';
      ps[ps.length - 1].append('\u00a0', star);
    }
    // Vega's piano line ends on one small champagne ✦: part of the line, it rises and fades with the words, nothing more
    if (kind === 'wonder' && ps.length && lines[0] === PIANO) {
      const star = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      star.setAttribute('class', 'piano-star');
      star.setAttribute('viewBox', '0 0 20 20');
      star.setAttribute('aria-hidden', 'true');
      star.innerHTML = '<path d="M10 0 Q11.2 8.8 20 10 Q11.2 11.2 10 20 Q8.8 11.2 0 10 Q8.8 8.8 10 0Z"/>';
      ps[ps.length - 1].append('\u00a0', star);
    }
    // RESTING (nameCloud in lines.ts): the name's secret ends on a little cloud: part of the line, it rises and fades with the words. It floats a little,
    // and two tiny sparkles twinkle by it, like the ones on the clouds in the sky
    if (nameCloud && kind === 'name' && ps.length) {
      const cloud = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      cloud.setAttribute('class', 'name-cloud');
      cloud.setAttribute('viewBox', '0 0 28 18');
      cloud.setAttribute('aria-hidden', 'true');
      cloud.innerHTML =
        '<path class="name-cloud__puff" d="M6.4 16.5a4.9 4.9 0 0 1-.6-9.76A7.4 7.4 0 0 1 19.9 5.6a5.5 5.5 0 0 1 1.9 10.9Z"/>' +
        `<path class="name-cloud__spark" d="${spark4(25, 1.6, 3.4)}"/>` +
        `<path class="name-cloud__spark name-cloud__spark--b" d="${spark4(29.6, 7.2, 2)}"/>`;
      ps[ps.length - 1].append('\u00a0', cloud);
    }
    // the Christmas greeting ends on a little tree drawn in thin mint lines, its champagne star breathing softly
    if (kind === 'greet' && ps.length && icon === 'tree') {
      const tree = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      tree.setAttribute('class', 'greet-tree');
      tree.setAttribute('viewBox', '0 0 20 24');
      tree.setAttribute('aria-hidden', 'true');
      tree.innerHTML =
        '<path class="greet-tree__tree" pathLength="1" d="M10 6.2 6.8 10.6h1.8l-3.2 4.5h2.2l-3.4 5h11.6l-3.4-5h2.2l-3.2-4.5h1.8Z M10 20.1v2.9"/>' +
        '<path class="greet-tree__star" d="M10 .4Q10.45 2.55 12.6 3 10.45 3.45 10 5.6 9.55 3.45 7.4 3 9.55 2.55 10 .4Z"/>' +
        // two little sparkles that hang on its branches on Christmas Day (the hello stars of the countdown, see xmasStars)
        `<path class="greet-tree__orn greet-tree__orn--lav" d="${spark4(7.9, 13.3, 1.5)}"/>` +
        `<path class="greet-tree__orn greet-tree__orn--ch" d="${spark4(12.5, 17.5, 1.2)}"/>`;
      ps[ps.length - 1].append('\u00a0', tree);
    }
    // the New Year greeting ends on two tiny fireworks: a bigger mint one, a smaller lavender one, champagne sparkles.
    // Each pops softly soon after its line comes in, then again every 12–18 s (its own rhythm), fading back between
    if (kind === 'greet' && ps.length && icon === 'fireworks') {
      const fw = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      fw.setAttribute('class', 'greet-fw');
      fw.setAttribute('viewBox', '-100 -100 400 400'); // (room around it for everything that moves: see .greet-fw. Ten units to the pixel: a browser may keep a moving part as a picture of its drawn size, and at one to the pixel its rays came out thick and soft. Mintra, 2026-12-27)
      fw.setAttribute('aria-hidden', 'true');
      // a soft round light behind each burst and star: a gradient, for a filter hops about on an iPhone, and a pale line shows its edge
      const id = `fw${Math.random().toString(36).slice(2, 7)}`;
      const light = (name: string) => `<radialGradient id="${id}${name}" class="greet-fw__light greet-fw__light--${name}"><stop offset="0" stop-opacity=".34"/><stop offset=".35" stop-opacity=".2"/><stop offset=".7" stop-opacity=".06"/><stop offset="1" stop-opacity="0"/></radialGradient>`;
      const glow = (name: string, x: number, y: number, r: number) => `<circle cx="${x}" cy="${y}" r="${r}" stroke="none" fill="url(#${id}${name})"/>`;
      fw.innerHTML =
        // (each ray lies along its own x axis and grows from its inner end. Not drawn with a dash, as the tree is: on an
        // iPhone the rays never came, only dots at their tips. Mintra, 2026-12-26)
        `<defs>${light('mint') + light('small') + light('champ')}</defs>` +
        '<circle class="greet-fw__core" cx="125" cy="75" r="11"/>' +
        `<g class="greet-fw__big">${glow('mint', 125, 75, 90) + '<g transform="translate(125 53) rotate(-90)"><path d="M0 0H38"/></g><g transform="translate(140.6 59.4) rotate(-45)"><path d="M0 0H37.9"/></g><g transform="translate(147 75) rotate(0)"><path d="M0 0H38"/></g><g transform="translate(140.6 90.6) rotate(45)"><path d="M0 0H37.9"/></g><g transform="translate(125 97) rotate(90)"><path d="M0 0H38"/></g><g transform="translate(109.4 90.6) rotate(135)"><path d="M0 0H37.9"/></g><g transform="translate(103 75) rotate(180)"><path d="M0 0H38"/></g><g transform="translate(109.4 59.4) rotate(-135)"><path d="M0 0H37.9"/></g>'}</g>` +
        `<g class="greet-fw__small">${glow('small', 50, 140, 60) + '<g transform="translate(55.5 130.5) rotate(-60)"><path d="M0 0H23"/></g><g transform="translate(61 140) rotate(0)"><path d="M0 0H23"/></g><g transform="translate(55.5 149.5) rotate(60)"><path d="M0 0H23"/></g><g transform="translate(44.5 149.5) rotate(120)"><path d="M0 0H23"/></g><g transform="translate(39 140) rotate(180)"><path d="M0 0H23"/></g><g transform="translate(44.5 130.5) rotate(-120)"><path d="M0 0H23"/></g>'}</g>` +
        '<path class="greet-fw__spark" d="M176 146Q179.5 158.5 192 162Q179.5 165.5 176 178Q172.5 165.5 160 162Q172.5 158.5 176 146Z"/><path class="greet-fw__spark greet-fw__spark--b" d="M34 33.5Q36.7 43.2 46.5 46Q36.7 48.8 34 58.5Q31.2 48.8 21.5 46Q31.2 43.2 34 33.5Z"/>';
      fw.style.setProperty('--fw-big', `${rand(12, 18).toFixed(1)}s`);
      fw.style.setProperty('--fw-small', `${rand(12, 18).toFixed(1)}s`);
      // the three little stars that gathered around the hello smile on 29–31 Dec, in the same triangle: each one
      // draws in to a point of light where its own part of the fireworks is, and that part opens from it (CSS: .greet-ny)
      if (intro) {
        const star = (name: string, x: number, y: number, r: number) => `<g class="greet-ny greet-ny--${name}">${glow(name, x, y, r * 1.5)}<path d="${spark4(x, y, r)}"/></g>`;
        fw.insertAdjacentHTML('beforeend', star('mint', 125, 75, 35) + star('small', 50, 140, 27.5) + star('champ', 176, 162, 22));
        ps.forEach((p) => p.classList.add('has-stars'));
        if (!reduced()) ps[0].classList.add('line--year'); // only a lead-in, under the fireworks
      }
      ps[ps.length - 1].append('\u00a0', fw);
    }
    // New Year's and Christmas Day's hello: the icon starts alone in the middle of the words' area, a little bigger,
    // draws itself, then slides into its place after the words as they come in (CSS: .line.is-intro)
    // 15 December: two shooting stars, a big mint four-point star with a thin curved tail, and a lavender one a little
    // behind and below it, both tails fading away to the upper right
    if (kind === 'greet' && ps.length && icon === 'stars') {
      const ss = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      ss.setAttribute('class', 'greet-ss');
      ss.setAttribute('viewBox', '-120 -120 480 440'); // (room around them for all that moves, and ten units to the pixel: as the fireworks)
      ss.setAttribute('aria-hidden', 'true');
      const id = `ss${Math.random().toString(36).slice(2, 7)}`;
      const tail = (name: string, color: string, x1: number, y1: number, x2: number, y2: number) => `<linearGradient id="${id}${name}" gradientUnits="userSpaceOnUse" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"><stop offset="0" stop-color="${color}" stop-opacity=".95"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient>`;
      // (the light around each is a soft gradient, not a filter: an iPhone moved the whole drawing up as they winked. Mintra, 2027-01-01)
      const light = (name: string) => `<radialGradient id="${id}${name}-light" class="greet-ss__light greet-ss__light--${name}"><stop offset="0" stop-opacity=".38"/><stop offset=".35" stop-opacity=".22"/><stop offset=".7" stop-opacity=".06"/><stop offset="1" stop-opacity="0"/></radialGradient>`;
      const star = (name: string, x: number, y: number, k: number) => `<g class="greet-ss__star greet-ss__star--${name}"><circle cx="${x}" cy="${y}" r="${k * 1.9}" fill="url(#${id}${name}-light)"/><path d="${spark4(x, y, k)}"/></g>`;
      ss.innerHTML =
        `<defs>${tail('a', '#a8e9e0', 86, 78, 215, 14) + tail('b', '#b4a7d6', 148, 140, 236, 94) + light('mint') + light('lav')}</defs>` +
        `<g class="greet-ss__one"><path class="greet-ss__tail" pathLength="1" stroke="url(#${id}a)" d="M86 78Q142 34 215 14"/>${star('mint', 70, 95, 34)}</g>` +
        `<g class="greet-ss__two"><path class="greet-ss__tail" pathLength="1" stroke="url(#${id}b)" d="M148 140Q188 106 236 94"/>${star('lav', 136, 152, 24)}</g>`;
      if (intro && !reduced()) {
        ps.forEach((p) => p.classList.add('has-pair')); // "our little sky." comes while they're alone in the middle
        let i = 0;
        ps[ps.length - 1].querySelectorAll('.phrase').forEach((word) => word.replaceChildren(...[...word.textContent!].map((c) => {
          const s = document.createElement('span');
          s.className = 'letter'; s.textContent = c; s.style.setProperty('--i', String(i++));
          return s;
        })));
      }
      ps[ps.length - 1].append('\u00a0', ss);
    }
    // 3 August: the name alone in aqua splash; the rest, its :) too, is the sky's usual ink
    if (augUp) {
      const word = [...whisper.querySelectorAll('.phrase')].find((el) => el.textContent?.startsWith(augThird.name));
      if (word) {
        const aqua = document.createElement('span');
        aqua.className = 'line__aqua';
        aqua.textContent = augThird.name;
        word.replaceChildren(aqua, word.textContent!.slice(augThird.name.length));
      }
    }
    const icon$ = ps.length ? ps[ps.length - 1].querySelector<SVGSVGElement>('.greet-tree, .greet-fw, .greet-ss') : null;
    if (kind === 'greet' && intro && icon$ && !reduced()) {
      ps.forEach((p) => p.classList.add('is-intro'));
      let slide = 0;
      const centre = () => {
        const r = icon$.getBoundingClientRect();
        const wb = whisper.getBoundingClientRect(); // the whole screen on desktop, left of the dial on phones
        slide += wb.left + wb.width / 2 - (r.left + r.width / 2);
        icon$.style.setProperty('--slide', `${slide.toFixed(1)}px`);
        // 15 December: both lines on whole pixels (CSS: .has-pair)
        if (icon === 'stars') {
          ps.forEach((p) => { p.style.top = '0px'; const y = p.getBoundingClientRect().top; p.style.top = `${(Math.round(y) - y).toFixed(3)}px`; });
        }
      };
      centre();
      // on a slow connection the handwriting can arrive after this: the (still unseen) words change width and would carry
      // the drawing off the middle. Centred again in the same frame, until it slides into its place
      const keep = new ResizeObserver(centre);
      [whisper, ...ps].forEach((el) => keep.observe(el));
      icon$.addEventListener('animationstart', (e) => { if (e.animationName === 'greet-slide') keep.disconnect(); });
      if (icon === 'tree') xmasStars(icon$);
    }
    // phase lines and the name's secret come one line at a time; the wish's second line follows 700 ms behind
    // (an intro greeting shows its lines at once: the icon draws itself first; the words' own timing is in the CSS)
    const gap = kind === 'wonder' || (kind === 'greet' && intro && !reduced()) ? 0 : kind === 'wish' ? 700 : kind === 'greet' ? 1400 : 2000;
    // the gift day: "happy birthday :)" comes in (2.2 s) and has 1.8 s fully clear, time for one smile (was 3.9 s, and still is with
    // reduced motion); then its two lines come in under it (they hang below it, CSS, so nothing moves); once all is clear, the
    // three stay 9 s and leave together (Mintra, 2026-12-27)
    const gift = lines[0] === giftDay;
    const inAt = (i: number) => (gift && i ? (reduced() ? 6160 : 4060) + (i - 1) * gap : 60 + i * gap);
    ps.forEach((p, i) => whisperT.push(waits.set(() => p.classList.add('is-in'), inAt(i))));
    // +600 ms because the fade-in is now 2.2 s (was 1.6 s): the time it reads fully clear stays the same
    // the name's secret: the same timing as the day's words, its last line fully clear for 5 s
    // the wish stays ~7 s once both lines are clear: time to actually make one
    const hold =
      kind === 'phase' ? 7260 + (ps.length - 1) * gap // the last line fully clear for 5 s, the first ~7 s; they leave together (Mintra, 2026-12-23)
      : kind === 'name' ? 7260 + (ps.length - 1) * gap
      : kind === 'wish' ? 9200 + (ps.length - 1) * gap
      : gift ? inAt(ps.length - 1) + 2200 + 9000
      : kind === 'greet' ? (intro && !reduced() ? icon === 'fireworks' ? NY_HOLD : icon === 'stars' ? PAIR_HOLD : introHold(ps.length) + (icon === 'tree' ? TREE_FLIGHT : 0) : GREET_HOLD + (ps.length - 1) * gap)
      : 7100;
    whisperT.push(waits.set(() => {
      ps.forEach((p) => p.classList.remove('is-in'));
      if (first) {
        phaseOn = false;
        phaseCue('out');
      }
      // ~70% into the words' 2 s fade
      dialComesBack(1400);
      // NUDGE PAUSED: was `if (kind === 'phase' && nudged) revealDial(1400)` (only when they had already smiled)
      if (greetSaid) helloT = []; // a special day's greeting was the last of the hello
      if (!helloT.length) revealDial(1400); // the first time
    }, hold));
    whisperT.push(waits.set(() => { secretUp = augUp = false; }, hold + 2000));
    scheduleNudge(hold + 2000); // once these lines have melted away (2 s), and the sky has been quiet
  }, swap));
}

/** special days (all day, every visit) have one greeting instead of the day's words (Mintra, 2026-12-24) */
const greeting = () =>
  isChristmasDay() ? { lines: [christmas], icon: 'tree' as const }
  : isNewYearDay() ? { lines: newYear, icon: 'fireworks' as const }
  : isMissionDay() ? { lines: missionDay, icon: 'stars' as const }
  : isGiftDay() ? { lines: [giftDay, ...giftWords], icon: 'none' as const }
  : null;
let giftSeen = false; // the gift has been there (opened, or skipped by moving the sun): only its words are left
let greetSaid = false; // once a visit; after it, moving the sun brings no other words that day

// ───────── 3 August, one minute of it ─────────
// An ordinary day, but for one minute: when the clock on the page reads it (left open until then, or the sun moved there),
// two lines come up just as the day's words do, in the page's handwriting. Once for each time the clock comes to that minute; nothing is remembered
let augUp = false; // they're up, or still melting away: the day's words wait
let augSaid = false; // said already while the clock has been on this minute
const augNow = () => {
  const d = new Date();
  return d.getMonth() + 1 === augThird.month && d.getDate() === augThird.day && Math.floor(clock.hour(d) * 60 + 1e-6) === augThird.minute;
};
/** true while that minute has the word: the day's own words are not to begin now */
function maybeAugThird(): boolean {
  if (!augNow()) {
    if (!augUp) augSaid = false;
    return augUp;
  }
  if (augSaid || skyOnly?.on) return augUp;
  const byDial = performance.now() - dialUsedAt;
  if (byDial < 600) return true; // the sun is still being moved: only where it comes to rest
  // the clock came here by itself while something else is being read: that first, as long as the minute lasts
  if (byDial > 2500 && (phaseOn || secretUp || [...whisper.querySelectorAll('.line')].some((l) => Number(getComputedStyle(l).opacity) > 0.02))) return true;
  augSaid = true;
  say(augThird.lines(fmt(augThird.minute / 60)), 'phase');
  augUp = true;
  return true;
}

function maybeSayPhase(force = false) {
  const greet = greeting();
  if (greet) {
    if (greetSaid) return;
    if (skyOnly?.on && !force) return; // a special day turned while only the sky was up: its opening waits for the page
    // the sky was left open and midnight has just turned to a special day: its own opening (drawing, then words),
    // once nothing else is being read. (This is asked again every half second)
    if (littleNote?.isOpen()) return;
    if ([...whisper.querySelectorAll('.line')].some((l) => Number(getComputedStyle(l).opacity) > 0.02)) return;
    openGreeting(greet);
    return;
  }
  // the dial chooses the time of day, the device's own clock the day: the same phase on the same day, the same words.
  // (one reading of the clock for both, so 05:00 can never fall between them)
  const now = new Date();
  const p = phaseAt(clock.hour(now));
  const day = wordsDay(import.meta.env.DEV ? new Date(now.getTime() + devShift) : now);
  const key = `${day} ${p.id}`;
  if (!force && key === shownWords) return;
  shownWords = key;
  if (skyOnly?.on && !force) return; // the hours go by quietly while there's only the sky
  say(wordsOf(p, day), 'phase');
}

// on every visit a smile fades in and out slowly first, then the first lines come
const hello = $('[data-hello]');
let helloT: number[] = [];
const helloDone = () => {
  helloT.forEach((t) => waits.clear(t));
  helloT = [];
  hello?.classList.add('is-out');
  // the hello was skipped (the dial moved): if no words come up after all, the sky keeps its own timing
  window.setTimeout(() => { if (!phaseOn) phaseCue('cancel'); }, 900);
};
/** the name tapped while the smile is still there: the smile melts away first, so the secret never comes up over it. The first
 *  words come after the secret (firstWords). The gift day's box plays on to its end */
let helloFade: Animation | null = null;
function helloGivesWay() {
  if (!helloT.length || helloFade || !hello?.classList.contains('is-eyes') || hello.classList.contains('has-gift')) return false;
  helloT.forEach((t) => waits.clear(t));
  helloT = [waits.set(firstWords, 200)];
  helloFade = hello.animate([{ opacity: getComputedStyle(hello).opacity }, { opacity: 0 }], { duration: 900, easing: 'ease-in-out', fill: 'forwards' });
  hello.classList.add('is-out');
  return true;
}
const helloAt = (ms: number, fn: () => void) => { helloT.push(waits.set(fn, ms)); };
/** the hello's place in the sky as it was before anything happened there (at midnight the smile has come and gone) */
function freshHello() {
  if (!hello) return;
  helloFade?.cancel();
  helloFade = null;
  hello.classList.add('is-fresh'); // no transitions: the old face doesn't show again on its way out
  hello.classList.remove('is-eyes', 'is-smiling', 'is-winking', 'is-counting', 'is-out');
  hello.setAttribute('aria-hidden', 'true');
  hello.querySelectorAll<HTMLElement>('[data-hello-sparks], [data-hello-count]').forEach((el) => { el.hidden = true; });
  void hello.offsetWidth;
  hello.classList.remove('is-fresh');
}
/** a special day's opening: its drawing first, then its words */
function openGreeting(greet: NonNullable<ReturnType<typeof greeting>>) {
  if (greet.icon === 'none' && !giftSeen && hello && !reduced()) {
    if (!dialIn) waits.clear(dialT); // the dial waits for the words
    dialStepsBack();
    freshHello();
    giftHello(hello, helloAt); // says the words itself, at the end (firstWords)
    return;
  }
  greetSaid = true;
  const drawn = greet.icon !== 'none' && !reduced();
  if (drawn) freshHello();
  say(greet.lines, 'greet', greet.icon, drawn);
}
// the smile bloom's own sparkle and heart (also what comes out of the gift)
const SPARK = 'M12 1.5c.5 4.6 1.9 6.9 4.6 8.4 1.2.6 2.6 1 4.4 1.1-4.6.5-6.9 1.9-8.4 4.6-.6 1.2-1 2.6-1.1 4.4-.5-4.6-1.9-6.9-4.6-8.4C5.7 11 4.3 10.6 2.5 10.5c4.6-.5 6.9-1.9 8.4-4.6.6-1.2 1-2.6 1.1-4.4z';
const HEART = 'M12 20.3s-7.6-4.6-9-9.4C2 7.4 4.3 4.6 7.3 4.6c2 0 3.6 1.1 4.7 2.8 1.1-1.7 2.7-2.8 4.7-2.8 3 0 5.3 2.8 4.3 6.3-1.4 4.8-9 9.4-9 9.4z';
/** one loose end of the undone bow, waving in the breeze (the path itself moves: SMIL, since Safari has no CSS `d`) */
const giftTail = (a: string, b: string, c: string, s: number) =>
  `<path class="gift__line gift__ribbon gift__tail" pathLength="1" d="${a}">` +
  `<animate attributeName="d" dur="${s}s" repeatCount="indefinite" calcMode="spline" keyTimes="0;.33;.67;1" keySplines=".45 0 .55 1;.45 0 .55 1;.45 0 .55 1" values="${a};${b};${c};${a}"/></path>`;
/** the gift day's hello: a little box draws itself, takes one soft breath of light, then its bow comes undone and the
 *  loose ends wave, the lid lifts, and little hearts and sparkles drift out.
 *  Then one short greeting (firstWords). */
function giftHello(el: HTMLElement, at: (ms: number, fn: () => void) => void) {
  giftSeen = true;
  const gift = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  gift.setAttribute('class', 'gift');
  gift.setAttribute('viewBox', '-20 -24 104 128');
  // little hearts and sparkles, like the smile's bloom but a touch bigger: they slip out through the gap on the right,
  // one after another, drift up and melt away. [heart?, size, dx, dy, delay s, colour]
  const P = '#FFD0C2'; // soft peach, never a hot pink
  const [gold, aqua, lav] = ['#F0CF7E', '#85E0D4', '#C9BDEB'];
  const puffs = ([
    [1, 10.5, 20, -34, 0, P], [0, 8, 30, -20, 0.15, gold], [0, 6, 12, -26, 0.4, aqua], [1, 8, 31, -36, 0.55, lav],
    [1, 11, 14, -48, 0.85, P], [0, 8.5, 27, -47, 1.05, aqua], [0, 6, 33, -26, 1.25, lav], [1, 8.5, 22, -28, 1.45, gold],
    [1, 10, 29, -43, 1.75, P], [0, 7, 15, -38, 1.95, gold], [1, 8, 17, -54, 2.2, aqua], [0, 8, 32, -33, 2.4, lav],
    [1, 10.5, 23, -45, 2.65, P], [0, 6.5, 28, -56, 2.85, gold],
  ] as [number, number, number, number, number, string][]).map(([heart, size, dx, dy, delay, c], i) =>
    `<g class="gift__puff" style="--dx:${dx}px;--dy:${dy}px;--spin:${(i % 2 ? 1 : -1) * (heart ? 14 : 40)}deg;animation-delay:${(delay * 0.75).toFixed(2)}s">` +
    `<path fill="${c}" transform="scale(${(size / 24).toFixed(3)}) translate(-12 -12)" d="${heart ? HEART : SPARK}"/></g>`).join('');
  gift.innerHTML =
    '<rect class="gift__whole" x="-20" y="-24" width="104" height="128"/>' + // unseen (CSS): keeps the glow whole in Safari
    `<g class="gift__puffs">${puffs}</g>` +
    '<g class="gift__box">' +
      '<path class="gift__line" pathLength="1" d="M16 47V68.5a2.5 2.5 0 0 0 2.5 2.5H45.5a2.5 2.5 0 0 0 2.5-2.5V47"/>' +
      '<path class="gift__line gift__ribbon" pathLength="1" d="M32 48V71"/>' +
    '</g>' +
    '<g class="gift__lid">' +
      '<path class="gift__line" pathLength="1" d="M14.5 38.5H49.5a1.5 1.5 0 0 1 1.5 1.5V45a1.5 1.5 0 0 1-1.5 1.5H14.5A1.5 1.5 0 0 1 13 45V40a1.5 1.5 0 0 1 1.5-1.5Z"/>' +
      '<path class="gift__line gift__ribbon" pathLength="1" d="M32 38.5V46.5"/>' +
      '<path class="gift__line gift__ribbon gift__bow" pathLength="1" d="M32 38.2C28.5 31.5 22.5 28.5 20.8 31.6C19.3 34.6 25 38 32 38.2"/>' +
      '<path class="gift__line gift__ribbon gift__bow" pathLength="1" d="M32 38.2C35.5 31.5 41.5 28.5 43.2 31.6C44.7 34.6 39 38 32 38.2"/>' +
      giftTail('M32 38.2C27 31 22 40 16 34S6 30 0 35', 'M32 38.2C27 36 22 31 16 36S6 39 0 32', 'M32 38.2C28 29 21 36 16 31S5 34 1 38', 3.4) +
      giftTail('M32 38.2C28 33 25 27 19 29S11 22 6 24', 'M32 38.2C27 34 26 31 19 26S10 27 5 21', 'M32 38.2C29 32 24 30 19 30S12 24 5 27', 2.9) +
    '</g>';
  el.classList.add('has-gift');
  // the same lines once more, only for the breath: their glow comes up and goes (opacity only, so it stays smooth in Safari)
  const glow = gift.cloneNode(true) as SVGSVGElement;
  glow.classList.add('gift--glow');
  glow.querySelectorAll('.gift__puffs, .gift__tail, .gift__whole').forEach((n) => n.remove());
  el.append(gift, glow);
  at(600, () => el.classList.add('is-drawn')); // the box, then its ribbon, then the bow (2.8 s in all)
  at(3400, () => el.classList.add('is-breathing')); // all drawn: one breath of light (2 s) before anything opens
  at(5300, () => el.classList.add('is-untied')); // the bow comes undone (0.9 s); its loose ends stay, waving
  at(6600, () => el.classList.add('is-open')); // the lid lifts a little; the hearts and sparkles drift out (~4.5 s)
  at(10200, () => el.classList.add('is-out')); // everything melts into the sky (2 s)
  at(11800, () => {
    helloT = [];
    firstWords();
  });
}
if (hello && !reduced() && !isChristmasDay() && !isNewYearDay() && !isMissionDay()) { // 25 Dec / 1 Jan / 15 Dec: the tree / the fireworks / two shooting stars say hello instead (firstWords)
  const at = helloAt;
  if (isGiftDay()) giftHello(hello, at);
  else {
  // eyes first, then the smile draws in from left to right, a short hold, then it all fades out together
  at(600, () => hello.classList.add('is-eyes')); // eyes fade in, soft (1.9 s)
  // 30, 20, 3, 2, 1 days before Christmas: a few little sparkles come with the eyes, and the countdown once the smile is fully drawn;
  // both fade out with the face (.is-out)
  // 29–31 Dec: one, two, three little stars instead, and no words: a countdown without a number (CSS: .hello__star)
  hello.querySelectorAll('.hello__star').forEach((el, i) => el.classList.toggle('is-on', i < newYearStars()));
  const left = daysToChristmas();
  if (left) {
    const sparks = $('[data-hello-sparks]');
    const count = $('[data-hello-count]');
    if (sparks) sparks.hidden = false;
    if (count) {
      count.textContent = left === 1 ? 'one more sleep until christmas' : `${left} days until christmas`; // 24 Dec: one more sleep
      count.hidden = false;
    }
    hello.setAttribute('aria-hidden', 'false');
    at(2400, () => hello.classList.add('is-counting')); // a slow fade that starts with the mouth, whole just after it's drawn
  }
  at(2400, () => hello.classList.add('is-smiling')); // mouth draws itself, left to right (1 s)
  at(3600, () => hello.classList.add('is-winking')); // one little wink (~0.5 s)
  at(5600, () => hello.classList.add('is-out')); // hold, then everything fades out (2 s)
  at(7200, () => {
    helloT = [];
    firstWords();
  });
  }
} else {
  // kept in helloT, so the clock's tick waits for it too
  helloT.push(waits.set(firstWords, (isChristmasDay() || isNewYearDay() || isMissionDay()) && !reduced() ? 500 : 1400));
}

/** the first words of every visit. On a special day the greeting is all the day says (the dial comes in as it fades) */
function firstWords() {
  helloT = [];
  // the name was tapped while the hello was still on: its secret is read to the end first (Mintra + พี่เมฆ, 2026-12-30)
  if (secretUp) { helloT = [waits.set(firstWords, 200)]; return; }
  const greet = greeting();
  if (greet) openGreeting(greet);
  else if (!maybeAugThird()) maybeSayPhase(true);
}

// ───────── hidden wonders ─────────
let bag: string[] = [];
let lastWonder = '';
const nextWonder = (fromCloud = false) => {
  // the cloud-only line waits in the bag until a sparkle draws it; a star never says it
  if (!fromCloud && bag.length && bag.every((w) => w === cloudOnly)) bag = [];
  if (!bag.length) {
    bag = [...wonders.filter((w) => w !== PIANO), cloudOnly]; // the piano line belongs to Vega at midnight only
    for (let i = bag.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [bag[i], bag[j]] = [bag[j], bag[i]];
    }
    // a new round never opens with the line just read
    if (bag.length > 1 && bag[bag.length - 1] === lastWonder) [bag[0], bag[bag.length - 1]] = [bag[bag.length - 1], bag[0]];
  }
  let i = bag.length - 1;
  if (!fromCloud && bag[i] === cloudOnly) i--; // a star skips it (it stays in the bag for a sparkle)
  lastWonder = bag.splice(i, 1)[0];
  return lastWonder;
};

// ───────── a little secret in Lyra (round C) ─────────
// One of the hidden stars is Vega: it sits exactly on Lyra's brightest star, all night.
// During 23:59–00:00 it says the piano line, in the middle of the sky; no other star or minute ever does.
// Outside those two minutes it's just another wonder star.
const PIANO = 'thanks for bringing me back to the piano.';
const vega = starWonders[0];
vega?.classList.add('wonder--vega');
const placeVega = () => {
  if (!vega) return;
  const p = starAt('lyra', 'vega', window.innerWidth, window.innerHeight);
  vega.style.left = `${p.x.toFixed(1)}px`;
  vega.style.top = `${p.y.toFixed(1)}px`;
};
placeVega();
window.addEventListener('resize', () => window.setTimeout(placeVega, 220)); // after the sky has rebuilt
// while Lyra is away an ordinary star takes her turn, so there are as many to find as ever
const standIn: HTMLButtonElement | null = vega ? (vega.cloneNode(true) as HTMLButtonElement) : null;
if (vega && standIn) {
  standIn.classList.remove('wonder--vega');
  vega.after(standIn);
  starWonders.push(standIn);
}
const vegaLine = () => PIANO; // never in the bag: only Vega says it, only at midnight

// ───────── the Christmas tree's star (nights of 24 and 25 Dec) ─────────
// a little tree joins the constellations on those two nights (constellations.ts); its champagne top star
// is a place to tap, like Vega: the line comes up in the middle of the sky.
const treeTop: HTMLButtonElement | null = vega ? document.createElement('button') : null;
if (treeTop && vega) {
  treeTop.type = 'button';
  treeTop.className = 'wonder wonder--star wonder--vega wonder--treetop';
  treeTop.dataset.wonder = 'treetop';
  treeTop.lang = 'en';
  treeTop.setAttribute('aria-label', 'the star on the little tree');
  treeTop.disabled = true;
  treeTop.style.setProperty('--seen', '0');
  treeTop.innerHTML = '<span aria-hidden="true"></span>';
  vega.after(treeTop);
  const placeTop = () => {
    const p = starAt('tree', 'top', window.innerWidth, window.innerHeight);
    treeTop.style.left = `${p.x.toFixed(1)}px`;
    treeTop.style.top = `${p.y.toFixed(1)}px`;
  };
  placeTop();
  window.addEventListener('resize', () => window.setTimeout(placeTop, 220));
  treeTop.addEventListener('click', () => {
    if (quietAgain(treeTop)) return;
    treeTop.classList.remove('is-found');
    void treeTop.offsetWidth;
    treeTop.classList.add('is-found');
    // like every other star: the words come up beside it; only if there's truly no room, the middle
    // …but never over the little tree itself: the words keep clear of its branches and trunk
    const W = window.innerWidth, H = window.innerHeight;
    const pts = ['top', 'l3', 'r3', 'trunk'].map((id) => starAt('tree', id, W, H)).filter(Boolean) as { x: number; y: number }[];
    const tree: Box[] = pts.length === 4
      ? [{ l: pts[1].x - 10, r: pts[2].x + 10, t: pts[0].y + 10, b: pts[3].y + 10 }]
      : [];
    // (on the smallest phones there's no such room: then over its branches, still beside its star, not the middle)
    if (!whisperBeside(treeTop, treetop, tree) && !whisperBeside(treeTop, treetop)) {
      hideAside(true);
      say([treetop.replace('|', ' ')], 'wonder');
    }
  });
}

// ───────── the full moon (full moon nights only) ─────────
// a still, softly luminous moon, as if seen far away through a thin night air: a procedural surface (lunar maria
// in soft blue-grey, fine detail, low contrast, a soft edge, no 3D shading) and three layers of light fading into
// the sky (warm inner glow, lavender-blue outer glow, a barely-there haze). No twinkle, no pulse, no turning.
// It rises with the evening light and goes a little before dawn. Tap it: its light comes up ~15% (1.2 s) and two
// handwritten lines come out beside it, the second after a short pause
const moonEl: HTMLButtonElement | null = vega ? document.createElement('button') : null;
const isPhone = () => window.innerWidth <= 760;
// desktop: upper right, between the Pleiades and Lyra; phones: Lyra and the dial's time label hold the upper right,
// so the moon sits on the left, under Cassiopeia (the nebula takes the other corner: sky.ts)
const MOON_AT = () =>
  isPhone() ? { x: 0.25, y: 0.27 }
  : window.innerHeight > window.innerWidth ? { x: 0.74, y: 0.1 } // portrait tablets: Lyra comes closer, so a little higher
  : { x: 0.71, y: 0.2 };
const moonSize = () => (isPhone() ? 28 : 36);

/** the moon's face, drawn once per size: value-noise detail over maria laid out roughly like the real near side */
function paintMoonFace(cv: HTMLCanvasElement, D: number) {
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  const N = Math.round(D * dpr * 2); // drawn at twice the size, then shown smaller: softer, no jaggies
  cv.width = cv.height = N;
  const c = cv.getContext('2d');
  if (!c) return;
  // seeded so it's the same moon on every visit
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const G = 64, grid = Array.from({ length: G * G }, rnd);
  const vn = (x: number, y: number) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const g = (i: number, j: number) => grid[(((yi + j) % G) + G) % G * G + ((((xi + i) % G) + G) % G)];
    const sx = xf * xf * (3 - 2 * xf), sy = yf * yf * (3 - 2 * yf);
    return (g(0, 0) * (1 - sx) + g(1, 0) * sx) * (1 - sy) + (g(0, 1) * (1 - sx) + g(1, 1) * sx) * sy;
  };
  const fbm = (x: number, y: number, o: number) => {
    let v = 0, a = 0.5, f = 1;
    for (let i = 0; i < o; i++) { v += a * vn(x * f, y * f); a *= 0.5; f *= 2.03; }
    return v;
  };
  // the maria, as seen from Earth (x right, y down, unit disc): Imbrium, Serenitatis, Tranquillitatis, Crisium,
  // Fecunditatis, Nectaris, Procellarum, Nubium, Humorum, Frigoris
  const maria: [number, number, number, number][] = [
    [-0.3, -0.36, 0.3, 1], [0.13, -0.33, 0.2, 0.9], [0.3, -0.04, 0.25, 0.85], [0.66, -0.26, 0.12, 0.85],
    [0.55, 0.17, 0.16, 0.6], [0.33, 0.33, 0.12, 0.5], [-0.62, -0.05, 0.34, 0.75], [-0.55, 0.3, 0.2, 0.5],
    [-0.16, 0.42, 0.17, 0.5], [-0.48, 0.42, 0.11, 0.5], [-0.05, -0.64, 0.12, 0.35], [0.1, -0.6, 0.1, 0.3],
    [-0.05, -0.1, 0.14, 0.35], // Insularum / Vaporum: the bridge that joins them into one dark band
  ];
  const img = c.createImageData(N, N);
  const SURF = [240, 237, 228], MARE = [185, 187, 200], HIGH = [255, 253, 245];
  const R = N / 2;
  for (let py = 0; py < N; py++) {
    for (let px = 0; px < N; px++) {
      const x = (px + 0.5 - R) / R, y = (py + 0.5 - R) / R;
      const r = Math.hypot(x, y);
      const i = (py * N + px) * 4;
      if (r > 1) { img.data[i + 3] = 0; continue; }
      // maria: soft blobs, their edges broken up by noise so they look natural
      const wx = (fbm(x * 2.2 + 11, y * 2.2 + 4, 4) - 0.5) * 0.36;
      const wy = (fbm(x * 2.2 + 31, y * 2.2 + 17, 4) - 0.5) * 0.36;
      let sum = 0;
      for (const [mx, my, mr, w] of maria) {
        const d = Math.hypot(x + wx - mx, y + wy - my) / mr;
        sum += w * Math.exp(-d * d * 1.3);
      }
      // joined, irregular shores: a soft threshold over the summed field, broken up by noise
      const field = 1 - Math.exp(-sum * 1.5) + (fbm(x * 6 + 5, y * 6 + 1, 4) - 0.5) * 0.45;
      const t0 = Math.min(1, Math.max(0, (field - 0.36) / 0.3));
      let m = t0 * t0 * (3 - 2 * t0);
      m *= 0.55 + 0.45 * fbm(x * 9 + 2, y * 9 + 8, 3); // uneven darkness inside each sea
      m *= 0.68; // low contrast
      // fine detail: highland mottling + small bright craters (Tycho and Copernicus a touch brighter)
      const fine = (fbm(x * 18 + 3, y * 18 + 9, 3) - 0.5) * 0.07;
      const crater = Math.max(
        0.5 * Math.exp(-((Math.hypot(x + 0.12, y - 0.68) / 0.035) ** 2)),
        0.35 * Math.exp(-((Math.hypot(x + 0.3, y - 0.06) / 0.03) ** 2)),
      );
      const high = Math.max(0, fbm(x * 7 + 21, y * 7 + 2, 3) - 0.55) * 0.9 * (1 - m);
      for (let k = 0; k < 3; k++) {
        let v = SURF[k] + (MARE[k] - SURF[k]) * m + (HIGH[k] - SURF[k]) * Math.min(1, high + crater);
        v *= 1 + fine;
        img.data[i + k] = Math.max(0, Math.min(255, v));
      }
      // a soft edge, ~1 px wide on screen: no outline, no shadow
      const edge = Math.min(1, (1 - r) * R / (dpr * 2 * 1.1));
      img.data[i + 3] = Math.round(255 * edge * edge * (3 - 2 * edge));
    }
  }
  c.putImageData(img, 0, 0);
}

/** a glow that melts into the sky with no visible ring: many gaussian stops */
const glowGrad = (rgb: string, peak: number) =>
  `radial-gradient(circle closest-side, ${Array.from({ length: 11 }, (_, i) => {
    const t = i / 10;
    return `rgb(${rgb} / ${(peak * Math.exp(-((t * 2.3) ** 2)) * (1 - t)).toFixed(4)}) ${(t * 100).toFixed(0)}%`;
  }).join(', ')})`;

if (moonEl && vega) {
  moonEl.type = 'button';
  moonEl.className = 'moon';
  moonEl.lang = 'en';
  moonEl.setAttribute('aria-label', 'the full moon');
  moonEl.disabled = true;
  moonEl.style.setProperty('--seen', '0');
  moonEl.innerHTML =
    '<span class="moon__light" aria-hidden="true"><span class="moon__haze"></span><span class="moon__outer"></span><span class="moon__inner"></span></span>' +
    '<canvas class="moon__face" aria-hidden="true"></canvas>';
  vega.parentElement?.append(moonEl);
  const face = moonEl.querySelector('canvas')!;
  (moonEl.querySelector('.moon__inner') as HTMLElement).style.background = glowGrad('255 241 216', 0.55); // #FFF1D8, radius ≈ 1 × the moon
  (moonEl.querySelector('.moon__outer') as HTMLElement).style.background = glowGrad('196 200 238', 0.2); // #C4C8EE, ≈ 2.5 ×
  (moonEl.querySelector('.moon__haze') as HTMLElement).style.background = glowGrad('165 174 219', 0.075); // #A5AEDB, ≈ 5 ×
  let drawnAt = 0;
  const placeMoon = () => {
    const m = MOON_AT(), D = moonSize();
    moonEl.style.left = `${(m.x * 100).toFixed(1)}%`;
    moonEl.style.top = `${(m.y * 100).toFixed(1)}%`;
    moonEl.style.setProperty('--moon', `${D}px`);
    if (D !== drawnAt) { paintMoonFace(face, D); drawnAt = D; }
    moonSky.x = m.x * window.innerWidth;
    moonSky.y = m.y * window.innerHeight;
    moonSky.d = D;
  };
  placeMoon();
  window.addEventListener('resize', () => window.setTimeout(placeMoon, 220));
  moonEl.addEventListener('click', () => {
    if (!isFullMoonNight()) return;
    if (quietAgain(moonEl)) return;
    if (!whisperBeside(moonEl, moonLines.join('|'), [], true)) {
      hideAside(true);
      say(moonLines, 'wish');
    }
  });
}

// the stars sit somewhere new on every visit: never on the words, the dial or the smile
(function scatterStars() {
  const spots: { x: number; y: number }[] = [];
  const free = (x: number, y: number) =>
    !(x > 20 && x < 80 && y > 28 && y < 62) && // the lines in the middle
    !(x > 78 && y > 25 && y < 75) && // the dial
    !(x < 42 && y < 9) && // the little tag
    spots.every((p) => Math.hypot(p.x - x, (p.y - y) * 0.8) > 18);
  if (vega) {
    const p = starAt('lyra', 'vega', window.innerWidth, window.innerHeight);
    spots.push({ x: (p.x / window.innerWidth) * 100, y: (p.y / window.innerHeight) * 100 });
  }
  if (isFullMoonNight()) {
    // and off the moon
    const m = MOON_AT();
    spots.push({ x: m.x * 100, y: m.y * 100 });
  }
  if (isChristmasNight()) {
    // keep the other hidden stars off the little tree
    const p = starAt('tree', 'top', window.innerWidth, window.innerHeight);
    spots.push({ x: (p.x / window.innerWidth) * 100, y: (p.y / window.innerHeight) * 100 + 6 });
  }
  for (const el of starWonders) {
    if (el === vega || el === standIn) continue;
    let x = 50, y = 15;
    for (let t = 0; t < 200; t++) {
      x = rand(5, 94);
      y = rand(5, 66);
      if (free(x, y)) break;
    }
    spots.push({ x, y });
    el.style.left = `${x.toFixed(1)}%`;
    el.style.top = `${y.toFixed(1)}%`;
  }
  if (standIn) {
    let x = 60, y = 14;
    for (let t = 0; t < 200; t++) { x = 5 + roll() * 89; y = 5 + roll() * 61; if (free(x, y)) break; }
    standIn.style.left = `${x.toFixed(1)}%`;
    standIn.style.top = `${y.toFixed(1)}%`;
    standIn.style.setProperty('--breath', `${(7 + roll() * 2).toFixed(2)}s`);
    standIn.style.setProperty('--breath-delay', `${(-roll() * 9).toFixed(2)}s`);
  }
})();

// each findable wonder breathes a slow, soft halo every 7–9 s, each on its own rhythm
[...starWonders.filter((el) => el !== standIn), ...cloudWonders].forEach((el) => {
  el.style.setProperty('--breath', `${rand(7, 9).toFixed(2)}s`);
  el.style.setProperty('--breath-delay', `${(-rand(0, 9)).toFixed(2)}s`);
});

[...starWonders, ...cloudWonders].forEach((el) => {
  el.addEventListener('click', () => {
    if (quietAgain(el)) return;
    el.classList.remove('is-found');
    void el.offsetWidth;
    el.classList.add('is-found');
    // Vega at midnight is the one exception: her line is Mintra's own thank-you, so it fills the middle of the sky
    if (el === vega && isSecretMinute(clock.hour() * 60)) {
      hideAside(true);
      say([vegaLine()], 'wonder');
      return;
    }
    const line = nextWonder(el.classList.contains('wonder--cloud'));
    // every other star whispers beside itself; only if there's truly no room does it use the middle
    if (!whisperBeside(el, line)) {
      hideAside(true);
      say([line.replace('|', ' ')], 'wonder');
    }
  });
});

// ───────── the name in the tag ─────────
// tap "whenyouknowyouknow" (any time, again and again): the words in the middle fade, the sky keeps moving,
// and its two lines come up in their place, one after the other. Nothing to answer.
const nameBtn = $('[data-name]');
nameBtn?.addEventListener('click', () => {
  hideAside(true);
  say(nameSecret, 'name');
});
// once in a long while (a random 35–50 s), a faint champagne glint runs through the letters
if (nameBtn && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const glint = () => {
    nameBtn.classList.remove('is-glint');
    void nameBtn.offsetWidth;
    nameBtn.classList.add('is-glint');
    window.setTimeout(glint, 35000 + Math.random() * 15000);
  };
  window.setTimeout(glint, 35000 + Math.random() * 15000);
}

// ───────── the secret under the signature: a mission log ─────────
// tap the signature: a short log fades in just above it and stays until it is closed:
// the signature again, a tap anywhere else, or Escape. Nothing else in the sky changes.
const sigBtn = $<HTMLButtonElement>('[data-sig]');
const logEl = $('[data-log]');
const setLog = (open: boolean) => {
  if (!sigBtn || !logEl) return;
  logEl.classList.toggle('is-open', open);
  logEl.closest('.foot')?.classList.toggle('is-log', open); // phones: the smile steps aside for it
  logEl.inert = !open; // folded: nothing in it to reach
  sigBtn.setAttribute('aria-expanded', String(open));
};
setLog(false);
sigBtn?.addEventListener('click', () => setLog(!logEl?.classList.contains('is-open')));
document.addEventListener('click', (e) => {
  if (!logEl?.classList.contains('is-open')) return;
  if ((e.target as Element).closest('[data-sig], [data-log]')) return;
  setLog(false);
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && logEl?.classList.contains('is-open')) setLog(false);
});

// ───────── catch a shooting star ─────────
// tap one while it's still crossing (or melting): it keeps going, a little brighter (sky.ts), carrying the wish
// away with it; ~400 ms after it's gone, the wish comes up in the middle of the sky, line by line
let wishT = 0;
document.addEventListener('click', (e) => {
  if ((e.target as Element).closest('button, a, input, label, [data-tag]') || skyOnly?.quiet) return;
  const hit = shootingStarAt(e.clientX, e.clientY);
  if (!hit) return;
  window.clearTimeout(wishT);
  wishT = window.setTimeout(() => {
    hideAside(true);
    say(wish, 'wish');
  }, Math.max(0, hit.left + 400 - (whisper.querySelector('.line') ? 700 : 0))); // say() waits 700 ms for old lines to fade
});

// ───────── a whisper beside the star that was tapped ─────────
// Its words melt away by themselves after ~8 s. Sooner (Mintra, 2026-12-22): a tap on the empty sky, or on the
// same star again, lets them melt away softly (2 s, the same as on their own), and no new line comes in their place
/** the star (or moon, or tree top) tapped is the one speaking right now: just let its words go */
function quietAgain(el: HTMLElement): boolean {
  if (!asideUp || speaking !== el) return false;
  hideAside();
  return true;
}
document.addEventListener('click', (e) => {
  if (!asideUp) return;
  const t = e.target as Element;
  if (!t.isConnected || t.closest('button, a, input, label, [data-tag], [data-time-tap]')) return; // not the empty sky
  hideAside();
});
const aside = $('[data-aside]');
let asideT: number[] = [];
let speaking: HTMLElement | null = null;
let asideUp = false; // a star's words are out (or on their way), not yet melting away by themselves
function hideAside(quick = false) {
  asideUp = false;
  asideT.forEach(clearTimeout);
  asideT = [];
  if (!aside) return;
  aside.classList.toggle('is-quick', quick);
  aside.classList.remove('is-in');
  speaking?.classList.remove('is-speaking');
  speaking = null;
  moonSky.text.on = false;
  cancelAnimationFrame(followRaf);
}
// a sparkle rides its cloud: its words drift along with it, so they stay beside the light they came from
let followRaf = 0;
function follow(el: HTMLElement, x0: number, y0: number) {
  cancelAnimationFrame(followRaf);
  const step = () => {
    if (!aside || speaking !== el) return;
    const r = el.getBoundingClientRect();
    aside.style.translate = `${(r.left + r.width / 2 - x0).toFixed(1)}px ${(r.top + r.height / 2 - y0).toFixed(1)}px`;
    followRaf = requestAnimationFrame(step);
  };
  followRaf = requestAnimationFrame(step);
}
type Box = { l: number; t: number; r: number; b: number };
const overlaps = (a: Box, b: Box) => a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t;
const boxOf = (el: Element | null, pad = 8): Box | null => {
  const r = el?.getBoundingClientRect();
  return r && r.width && r.height ? { l: r.left - pad, t: r.top - pad, r: r.right + pad, b: r.bottom + pad } : null;
};
/** place `text` next to the star `el`: right or left of it first, then above or below; false if nowhere fits */
function whisperBeside(el: HTMLElement, text: string, keepClear: Box[] = [], staged = false): boolean {
  if (!aside) return false;
  if (littleNote?.isOpen()) littleNote.close(true); // one voice at a time
  const W = window.innerWidth, H = window.innerHeight;
  hideAside(true);
  // measure the words where nobody can see them
  aside.classList.add('is-measuring');
  aside.classList.remove('is-quick');
  aside.style.left = '0px';
  aside.style.top = '0px';
  aside.style.translate = '';
  // a line may carry a | where it should break if it needs two lines; on one line it's just a space
  const [first, rest] = text.split('|');
  aside.textContent = text.replace('|', ' ');
  aside.classList.toggle('is-staged', staged);
  const oneLine = aside.offsetHeight < parseFloat(getComputedStyle(aside).lineHeight) * 1.5;
  if (staged && rest !== undefined) {
    // always two lines, the second coming in after a little pause (the moon)
    const l1 = document.createElement('span'), l2 = document.createElement('span');
    l1.className = 'aside__l1';
    l2.className = 'aside__l2';
    l1.textContent = first;
    l2.textContent = rest;
    aside.textContent = '';
    aside.append(l1, document.createElement('br'), l2);
  } else if (rest !== undefined && !oneLine) {
    aside.textContent = '';
    aside.append(first, document.createElement('br'), rest);
  }
  const w = aside.offsetWidth, h = aside.offsetHeight; // layout size, without the entrance transform
  const sr = el.getBoundingClientRect();
  const cx = sr.left + sr.width / 2, cy = sr.top + sr.height / 2;
  const gap = el === moonEl ? moonSize() / 2 + 16 : 19; // from the star's centre: ~15px from its light (or the moon's edge) to the words
  const edge = 12;
  // the places the words must never sit on: the middle lines (where they are, or will be), the dial, the tag, the smile
  const avoid: Box[] = [];
  const wb = whisper.getBoundingClientRect();
  avoid.push({ l: wb.left - 12, r: wb.right + 12, t: Math.min(wb.top, H * 0.44 - 70) - 12, b: Math.max(wb.bottom, H * 0.44 + 70) + 12 });
  for (const e of [nudgeEl, dialEl, tagEl, footEl]) {
    const b = boxOf(e, 10);
    if (b) avoid.push(b);
  }
  avoid.push(...keepClear);
  type Spot = { x: number; y: number; side: 'right' | 'left' | 'above' | 'below' };
  const clampX = (x: number) => Math.min(Math.max(x, edge), W - edge - w);
  const spots: Spot[] = [
    { x: cx + gap, y: cy - h / 2, side: 'right' },
    { x: cx - gap - w, y: cy - h / 2, side: 'left' },
    { x: clampX(cx - w / 2), y: cy + gap, side: 'below' },
    { x: clampX(cx - w / 2), y: cy - gap - h, side: 'above' },
  ];
  if (cx > W / 2) [spots[0], spots[1]] = [spots[1], spots[0]]; // a star on the right speaks to its left first
  const fits = (p: Spot) => {
    const b = { l: p.x, t: p.y, r: p.x + w, b: p.y + h };
    if (b.l < edge || b.t < edge || b.r > W - edge || b.b > H - edge) return false;
    return !avoid.some((a) => overlaps(a, b));
  };
  let spot = spots.find(fits);
  if (!spot) {
    // nothing right next to it (a sparkle that drifted near the middle lines, a star in a crowded corner):
    // look a little further out, and take the free place closest to the star, so it still reads as its whisper
    let best: { p: Spot; d: number } | null = null;
    for (let y = cy - h - 150; y <= cy + 150; y += 8) {
      for (let x = cx - w - 150; x <= cx + 150; x += 8) {
        const dx = Math.max(x - cx, cx - (x + w), 0);
        const dy = Math.max(y - cy, cy - (y + h), 0);
        const d = Math.hypot(dx, dy);
        if (d < gap - 2 || d > 150) continue;
        const side: Spot['side'] = dx >= dy ? (x > cx ? 'right' : 'left') : y > cy ? 'below' : 'above';
        const p = { x, y, side };
        const score = d + (side === 'above' || side === 'below' ? 10 : 0); // beside reads nicer than over or under
        if ((!best || score < best.d) && fits(p)) best = { p, d: score };
      }
    }
    spot = best?.p;
  }
  aside.classList.remove('is-measuring');
  if (!spot) return false;

  // always white, like light coming off the star. On a bright sky the white letters get a soft dusty-blue halo
  // behind them so they still stand out; on a dark sky just a faint warm glow
  const bg = skyIn(spot.x, spot.y, w, h);
  const plain = bg ? contrast(bg, [255, 255, 255]) : 9; // how well bare white reads here
  const need = Math.min(1, Math.max(0, (4.5 - plain) / 2.5)); // 0 on a night sky … 1 on the pale day sky
  aside.style.setProperty('--aside-need', need.toFixed(2));

  // it comes out of the star's light: starts a few px towards the star, and grows from that side
  const from = { right: ['-6px', '0px', 'left center'], left: ['6px', '0px', 'right center'], below: ['0px', '-6px', 'center top'], above: ['0px', '6px', 'center bottom'] }[spot.side];
  aside.style.setProperty('--from-x', from[0]);
  aside.style.setProperty('--from-y', from[1]);
  aside.style.setProperty('--origin', from[2]);
  aside.style.left = `${spot.x.toFixed(1)}px`;
  aside.style.top = `${spot.y.toFixed(1)}px`;
  aside.style.textAlign = spot.side === 'left' ? 'right' : spot.side === 'right' ? 'left' : 'center';

  endNudge(false); // one voice at a time
  speaking = el;
  if (el === moonEl) { // the constellation lines behind the moon's words step back while they show (moonlight.ts)
    Object.assign(moonSky.text, { l: spot.x, t: spot.y, r: spot.x + w, b: spot.y + h, on: true });
  }
  el.classList.add('is-speaking'); // the star brightens first…
  if (el.classList.contains('wonder--cloud')) follow(el, cx, cy);
  const at = (ms: number, fn: () => void) => asideT.push(window.setTimeout(fn, ms));
  at(reduced() ? 0 : 450, () => aside.classList.add('is-in')); // …then the words come out of its light (1.6 s)
  asideUp = true;
  at(450 + 1600 + 8000 + (staged ? 3300 : 0), () => { // ~8 s to read (the staged second line is clear ~3.3 s later), then they melt back (2 s) and the star settles
    asideUp = false;
    aside.classList.remove('is-in');
    moonSky.text.on = false;
    at(2300, () => {
      speaking?.classList.remove('is-speaking');
      speaking = null;
      cancelAnimationFrame(followRaf);
    });
  });
  return true;
}

// ───────── text colour, per part of the page, from the sky right behind it ─────────
// The tag, the words in the middle, the dial and the smile + signature sit on different parts of the
// sky (deep blue at the top, a glowing horizon at the bottom). Each part looks at the real pixels
// behind it and picks dark or light ink, whichever reads better. It switches, never blends, so the
// words never pass through the same grey as the sky; a small margin stops it flickering at the edge.
type Side = 'dark' | 'light';
const sides = new Map<string, Side>();
const probe = document.createElement('canvas');
probe.width = 8;
probe.height = 4;
const pctx = probe.getContext('2d', { willReadFrequently: true })!;
const lin = (v: number) => {
  const c = v / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};
const relLum = (c: RGB) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
const contrast = (a: RGB, b: RGB) => {
  const [x, y] = [relLum(a), relLum(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
};
/** the average sky colour inside a box of the page (CSS px) */
function skyIn(x: number, y: number, w: number, h: number): RGB | null {
  if (w < 1 || h < 1 || !canvas.clientWidth) return null;
  const k = canvas.width / canvas.clientWidth;
  pctx.clearRect(0, 0, 8, 4);
  pctx.drawImage(canvas, x * k, y * k, w * k, h * k, 0, 0, 8, 4);
  const d = pctx.getImageData(0, 0, 8, 4).data;
  const sum: RGB = [0, 0, 0];
  for (let i = 0; i < d.length; i += 4) { sum[0] += d[i]; sum[1] += d[i + 1]; sum[2] += d[i + 2]; }
  const n = d.length / 4;
  return [sum[0] / n, sum[1] / n, sum[2] / n];
}
function pick(id: string, bg: RGB | null, darkInk: RGB): Side {
  const prev = sides.get(id);
  if (!bg) return prev ?? 'light';
  const cd = contrast(bg, darkInk), cl = contrast(bg, CREAM);
  let next: Side;
  if (prev === 'dark') next = cl > cd * 1.08 ? 'light' : 'dark';
  else if (prev === 'light') next = cd > cl * 1.08 ? 'dark' : 'light';
  else next = cd >= cl ? 'dark' : 'light';
  sides.set(id, next);
  return next;
}
const rgbVar = (c: RGB) => `${c[0] | 0} ${c[1] | 0} ${c[2] | 0}`;
// ───────── version B (chosen 2026-12-14, now the default): white words by day too ─────────
// version A (dusty-blue text by day) is still there for comparison with ?v=a; snapshot in output/versions/A. Wherever version A would use dark ink (a bright sky behind), B keeps the words warm white
// (their soft white light is in the CSS: --word-light; what still follows --halo gets a dusty blue, as strong as that sky needs).
// At night (light ink in A as well) nothing changes.
const VERSION_B = new URLSearchParams(location.search).get('v') !== 'a';
if (VERSION_B) root.dataset.v = 'b';
const WARM_WHITE: RGB = [255, 253, 248]; // #FFFDF8
const CLOUD_THIN = 0.45; // how much of a cloud fades behind the smile (0.35–0.5 asked)
const SHADOW_BLUE = '48 74 105'; // #304A69
/** 0 where white already reads (≥ 4.5:1) … 1 on the palest sky (≤ 2:1) */
const whiteNeed = (bg: RGB | null) => (bg ? Math.min(1, Math.max(0, (4.5 - contrast(bg, WARM_WHITE)) / 2.5)) : 0.5);
function inkB(el: HTMLElement | null, bg: RGB | null) {
  if (!el) return 0;
  const need = whiteNeed(bg);
  el.style.setProperty('--ink', rgbVar(WARM_WHITE));
  el.style.setProperty('--halo', SHADOW_BLUE);
  el.style.setProperty('--halo-a', (0.45 + 0.4 * need).toFixed(2));
  el.dataset.bLit = '';
  return need;
}
const offB = (el: HTMLElement | null) => {
  if (el) delete el.dataset.bLit;
};

function inkOn(el: HTMLElement | null, side: Side, darkInk: RGB) {
  if (!el) return;
  el.style.setProperty('--ink', rgbVar(side === 'dark' ? darkInk : CREAM));
  el.style.setProperty('--halo', side === 'dark' ? '255 255 255' : '6 10 24');
  el.style.setProperty('--halo-a', side === 'dark' ? '0.55' : '0.35');
}
const footEl = $('.foot');
const dialEl = $('[data-dial-wrap]');
const tagEl = $('[data-tag]');
const timeEl = $('[data-dial-time]');
const nowEl = $('[data-now]');
let smallMidnight = false;
/** 1 in the plain daytime (07:00–16:00), easing in from 06:30 and out until 16:30; 0 at dawn, dusk and night */
const dayInk = (h: number) => {
  const up = Math.min(1, Math.max(0, (h - 6.5) / 0.5));
  const down = Math.min(1, Math.max(0, (16.5 - h) / 0.5));
  const t = Math.min(up, down);
  return t * t * (3 - 2 * t);
};
function paintRegions(hour: number) {
  whereLow(hour);
  // the dark ink: dusty blue by day, midnight blue at dawn and dusk (two dark blues: blending them never passes through grey)
  const w = dayInk(hour);
  const MAIN = mix(MIDNIGHT, DUSTY, w);
  const SOFT = mix(MIDNIGHT, DUSTY_SOFT, w);
  const W = window.innerWidth, H = window.innerHeight;
  const box = (el: Element | null) => {
    const r = el?.getBoundingClientRect();
    return r && r.width ? skyIn(r.left, r.top, r.width, r.height) : null;
  };

  // the little tag, top left
  const tagBg = box(tagEl);
  const tagSide = pick('tag', tagBg, SOFT);
  const line = tagEl?.getBoundingClientRect();
  if (line?.width) {
    cornerLine.x = line.left + line.width / 2;
    cornerLine.y = line.top + line.height / 2;
    cornerLine.rx = line.width / 2 + 90;
    cornerLine.ry = line.height / 2 + 52;
  }
  cornerLine.target = line?.width && !skyOnly?.on ? 0.66 : 0; // (just the sky: nothing to read up there)
  inkOn(tagEl, tagSide, SOFT);
  if (VERSION_B && tagSide === 'dark') inkB(tagEl, tagBg);
  else offB(tagEl);

  // the words in the middle (and everything without a part of its own follows them)
  const midBg = skyIn(W * 0.18, H * 0.3, W * 0.64, H * 0.26);
  const mid = pick('mid', midBg, MAIN);
  inkOn(root, mid, MAIN);
  const glow = mid === 'dark' ? WHITE : LAVENDER_WHITE;
  root.style.setProperty('--glow', rgbVar(glow));
  root.style.setProperty('--glow-a', mid === 'dark' ? '0.55' : '0.35');
  root.style.setProperty('--glow-y', mid === 'dark' ? '1px' : '0px');
  if (VERSION_B && mid === 'dark') {
    const need = inkB(root, midBg);
    root.style.setProperty('--glow', SHADOW_BLUE);
    root.style.setProperty('--glow-a', (0.5 + 0.4 * need).toFixed(2));
    root.style.setProperty('--glow-y', '0px');
  } else offB(root);

  // the dial on the right
  const dialBg = box(dialEl);
  const dialSide = pick('dial', dialBg, SOFT);
  inkOn(dialEl, dialSide, SOFT);
  if (VERSION_B && dialSide === 'dark') {
    // white time and now, full strength
    inkB(dialEl, dialBg);
    dialEl?.style.setProperty('--dial-ink', rgbVar(WARM_WHITE));
    dialEl?.style.setProperty('--dial-a', '1');
    dialEl?.style.setProperty('--now-a', '1');
  } else if (dialSide === 'dark') {
    // the time and ↺ now are small: by day they get their own deeper dusty blue at full strength, and fall back to
    // midnight blue wherever that still wouldn't reach 4.5:1 (a little margin so it doesn't flick back and forth)
    offB(dialEl);
    const deep = mix(MIDNIGHT, DUSTY_DEEP, w);
    const bgs = [timeEl, nowEl].map((el) => box(el)).filter((c): c is RGB => !!c);
    const worst = bgs.length ? Math.min(...bgs.map((bg) => contrast(bg, deep))) : 99;
    if (worst < 4.5) smallMidnight = true;
    else if (worst >= 4.7) smallMidnight = false;
    dialEl?.style.setProperty('--dial-ink', rgbVar(smallMidnight ? MIDNIGHT : deep));
    dialEl?.style.setProperty('--dial-a', '1');
    dialEl?.style.setProperty('--now-a', '1');
  } else {
    offB(dialEl);
    dialEl?.style.setProperty('--dial-ink', rgbVar(CREAM)); // evening and night: exactly as before
    dialEl?.style.setProperty('--dial-a', '0.9');
    dialEl?.style.setProperty('--now-a', '0.8');
  }

  // the smile and the signature, low over the horizon
  const lowBg = box(footEl);
  const low = pick('low', lowBg, SOFT);
  inkOn(footEl, low, SOFT);
  const lit = low === 'dark' ? 1 : 0; // 1 = a bright sky or glowing sunset behind them
  // version B by day: the clouds thin out softly behind the smile and its words as they drift past
  const smileBox = $('.smile')?.getBoundingClientRect();
  if (VERSION_B && lit && smileBox && smileBox.width && !skyOnly?.on) { // (just the sky: no smile to make room for)
    cloudClear.x = smileBox.left + smileBox.width / 2;
    cloudClear.y = smileBox.top + smileBox.height / 2;
    cloudClear.rx = Math.max(140, smileBox.width * 1.25);
    cloudClear.ry = Math.max(90, smileBox.height * 1.4);
    cloudClear.target = CLOUD_THIN;
  } else cloudClear.target = 0;
  if (VERSION_B && lit) {
    inkB(footEl, lowBg);
    root.style.setProperty('--sig-ink', rgbVar(WARM_WHITE));
    root.style.setProperty('--sig-a', '1');
    root.style.setProperty('--smile-on', rgbVar(WARM_WHITE));
    root.style.setProperty('--smile-glow', '0');
    root.style.setProperty('--mint-text', rgbVar(WARM_WHITE));
    root.style.setProperty('--soft-text', rgbVar(WARM_WHITE));
    root.style.setProperty('--dark', '0');
    eveningInk(hour, true, lowBg);
    return;
  }
  offB(footEl);
  root.style.setProperty('--sig-ink', rgbVar(lit ? SOFT : CREAM));
  root.style.setProperty('--sig-a', '0.72'); // light-on-dusk was 0.5: too faint while the horizon glow fades
  root.style.setProperty('--sig-halo', lit ? '0' : '0.35');
  root.style.setProperty('--smile-on', rgbVar(lit ? AQUA_DEEP : AQUA));
  root.style.setProperty('--smile-glow', lit ? '0.16' : '0.49');
  root.style.setProperty('--mint-text', rgbVar(lit ? SOFT : MINT_LIGHT));
  root.style.setProperty('--soft-text', rgbVar(lit ? SOFT : CREAM));
  root.style.setProperty('--dark', lit ? '0' : '1');
  eveningInk(hour, lit === 1, lowBg);
}
/** after the sunset the words low over the horizon grow a little clearer where the sky behind each of them is bright, and go
 *  back to what they were as it darkens. No threshold, only as much as that spot needs; from the sunset itself, so the
 *  signature never drops when the sky turns from bright to dusk. The smile's own colours after a tap aren't touched */
const lowWords = [
  { el: $('.smile__text'), ink: '--ask-ink', base: 0.92 }, { el: $('.smile__btn'), ink: '--face-ink', base: 0.9 }, { el: $('.signature'), ink: '--sign-ink', base: 0.72 },
];
let lowCtx: CanvasRenderingContext2D | null = null;
let lowInk = false;
/** where they stand, asked before any colour changes: asking after makes the browser lay the page out again there and then */
let lowAt: DOMRect[] = [], lowK = 0;
function whereLow(hour: number) {
  const m = (hour - SET) * 60;
  lowAt = m > -15 && m < 46 && footEl ? [footEl, ...lowWords.map((w) => w.el)].map((e) => e?.getBoundingClientRect() ?? new DOMRect()) : [];
  if (lowAt.length) lowK = canvas.width / canvas.clientWidth;
}
function eveningInk(hour: number, lit: boolean, low: RGB | null) {
  const m = (hour - SET) * 60, [box, ...at] = lowAt, k = lowK;
  // (the sun slid back up past the sunset: the sky may still count as dusk for a moment; the words are already the day's)
  const back = lowInk && !lit && m <= 0 && m > -15;
  if ((m <= 0 && !back) || m >= 46 || !VERSION_B || skyOnly?.on || !box?.width || !k || !low || (import.meta.env.DEV && preview.oldWords)) {
    if (lowInk) for (const { ink } of lowWords) footEl?.style.removeProperty(ink);
    lowInk = false;
    return;
  }
  // the sky behind all three, read once and small (each reading of the canvas can cost a frame)
  const c = (lowCtx ??= Object.assign(document.createElement('canvas'), { width: 24, height: 32 }).getContext('2d', { willReadFrequently: true })!);
  c.clearRect(0, 0, 24, 32);
  c.drawImage(canvas, box.left * k, box.top * k, box.width * k, box.height * k, 0, 0, 24, 32);
  const d = c.getImageData(0, 0, 24, 32).data;
  const cut = (v: number, n: number) => Math.min(n, Math.max(0, v));
  const behind = (e: DOMRect): RGB => {
    const sum: RGB = [0, 0, 0];
    const x0 = Math.floor(cut(((e.left - box.left) / box.width) * 24, 23)), x1 = Math.max(x0 + 1, Math.ceil(cut(((e.right - box.left) / box.width) * 24, 24)));
    const y0 = Math.floor(cut(((e.top - box.top) / box.height) * 32, 31)), y1 = Math.max(y0 + 1, Math.ceil(cut(((e.bottom - box.top) / box.height) * 32, 32)));
    const n = (x1 - x0) * (y1 - y0);
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = (y * 24 + x) * 4; sum[0] += d[i] / n; sum[1] += d[i + 1] / n; sum[2] += d[i + 2] / n; }
    return sum;
  };
  const out = 1 - ease(40, 46, m), soft = ease(0, 6, m);
  // a phone on its side: down there it was dusk before the sunset (the sky darkens evenly, so the sunset can be read back
  // from now), and the words were already the evening's. There all of it comes slowly; elsewhere they were the day's
  const wasDusk = ease(1.04, 1.14, contrast(low, CREAM) / contrast(low, MIDNIGHT) - 0.06 * Math.min(6, m)), start = 1 - wasDusk * (1 - soft);
  for (const [i, { el, ink, base }] of lowWords.entries()) {
    if (!el) continue;
    const sign = ink === '--sign-ink', from = sign && lit ? 1 : base; // (the signature is at its fullest over a bright sky already)
    // how much: nothing where warm white would reach 7:1, all of it at 4.9:1. Warm white at once, as over the bright sky
    // before it, so nothing shows when that turns to dusk; the strength comes slowly
    const white = start * (back ? 1 : out * ease(0, 1, (7 - contrast(behind(at[i]), WARM_WHITE)) / 2.1)), full = sign ? white : white * soft;
    footEl!.style.setProperty(ink, `rgb(${mix(lit ? WARM_WHITE : CREAM, WARM_WHITE, white).map((v) => v.toFixed(1)).join(' ')} / ${(from + (1 - from) * full).toFixed(3)})`);
  }
  lowInk = true;
}
if (import.meta.env.DEV) (window as unknown as { __sides: unknown }).__sides = sides;
const preview = { oldWords: false, repaint: () => paintRegions(clock.light()) }; // (local preview only: dev-afterglow.ts)

// ───────── time slider ─────────
const dial = $<HTMLInputElement>('[data-dial]')!;
const dialTime = $('[data-dial-time]')!;
const dialWrap = $('[data-dial-wrap]')!;
const nowBtn = $<HTMLButtonElement>('[data-now]')!;
let dragging = false;
let settleT = 0;

const fmt = (h: number) => {
  const m = Math.floor(h * 60) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
};

// the handle turns from sun to full moon to crescent as the hours slide by
const orb = $('.dial__orb');
const orbShade = $('[data-orb-shade]');
const orbDisc = $('[data-orb-disc]');
const orbRays = $('[data-orb-rays]');
const orbStar = $('[data-orb-star]');
const SUN: RGB = [255, 190, 84];
const MOON: RGB = [247, 241, 224];
const ease = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
function paintOrb(h: number) {
  if (!orb || !orbShade || !orbDisc || !orbRays) return;
  const day = ease(5.3, 6.6, h) * (1 - ease(17.8, 19.2, h)); // 1 = sun, 0 = moon
  // how much of the moon is in shadow: full in the evening, a crescent from late night to dawn
  const crescent = h < 12 ? 1 - ease(5.0, 6.2, h) : ease(21.4, 23.2, h);
  orbShade.setAttribute('cx', (14 - crescent * 10.6).toFixed(2));
  orbShade.setAttribute('cy', (-crescent * 1.6).toFixed(2));
  orbDisc.setAttribute('r', (4.6 + 0.6 * day).toFixed(2));
  orbRays.style.opacity = day.toFixed(3);
  // full moon nights: the moon is up in the sky, so the handle is a small four-point star (still draggable)
  const away = isFullMoonNight() ? 1 - day : 0;
  orbDisc.style.opacity = (1 - away).toFixed(3);
  if (orbStar) orbStar.style.opacity = away.toFixed(3);
  orbRays.style.setProperty('--ray', (0.6 + 0.4 * day).toFixed(3));
  const c = mix(MOON, SUN, day);
  orb.style.setProperty('--orb', `${c[0] | 0} ${c[1] | 0} ${c[2] | 0}`);
  orb.style.setProperty('--orb-glow', (0.45 + 0.25 * day - 0.15 * crescent).toFixed(3));
  // the light along the path: thin gold near the sun, lavender-white near the moon
  const path = mix(LAVENDER_WHITE, SUN, day);
  orb.parentElement?.style.setProperty('--path-glow', `${path[0] | 0} ${path[1] | 0} ${path[2] | 0}`);
}

function placeDial(h: number) {
  if (!dragging) dial.value = String(Math.floor(h * 60));
  const t = Number(dial.value) / 1439;
  dialWrap.style.setProperty('--t', t.toFixed(4));
  paintOrb(lightOf(Number(dial.value) / 60)); // (sun or moon: it goes by the light, the time beside it by the clock)
  dialTime.textContent = fmt(Number(dial.value) / 60);
  dial.setAttribute('aria-valuetext', dialTime.textContent); // read as "23:00", not "1380"
  nowBtn.toggleAttribute('hidden', clock.isNow);
  if (!clock.isNow) closeWeather(true); // moving the sun: the weather melts away, `↺ now` steps in after it
  syncTimeTap();
  paintWx();
}

// a small invitation the first time; it fades once the sun has been moved
const hint = $('[data-dial-hint]');
const HINT_KEY = 'wykyk:moved-the-sun';
const seenHint = () => { try { return localStorage.getItem(HINT_KEY) === '1'; } catch { return false; } };
let hintT = 0;
// it waits for the dial itself (revealDial): a moment after the dial has come in
if (hint && !seenHint()) {
  // with the weather: after it has settled in, so the two don't arrive together
  const showHint = () => { hintT = window.setTimeout(() => { if (!wxOpen) hint.classList.add('is-in'); }, 1800); };
  if (dialIn) showHint(); else afterDialIn = showHint;
}
function dropHint() {
  if (!hint) return;
  clearTimeout(hintT);
  hint.classList.remove('is-in');
  try { localStorage.setItem(HINT_KEY, '1'); } catch { /* private mode: it just shows again next time */ }
}

dial.addEventListener('input', () => {
  dropHint();
  dragging = true;
  dialUsedAt = performance.now();
  clock.setMinute(Number(dial.value));
  placeDial(clock.hour());
  clearTimeout(settleT);
  if (helloT.length) helloDone(); // moving the sun skips the hello
  settleT = window.setTimeout(() => { if (!maybeAugThird()) maybeSayPhase(); }, 650);
});
dial.addEventListener('change', () => { dragging = false; });
dial.addEventListener('pointerup', () => { dragging = false; });
dial.addEventListener('blur', () => { dragging = false; });

nowBtn.addEventListener('click', () => {
  clock.reset();
  dialUsedAt = performance.now();
  dragging = false;
  if (helloT.length) helloDone();
  placeDial(clock.hour());
  // a little shake: "here I am, back to now"
  if (orb && !reduced()) {
    orb.classList.remove('is-shaking');
    void orb.offsetWidth;
    orb.classList.add('is-shaking');
  }
  if (!maybeAugThird()) maybeSayPhase();
  dial.focus({ preventScroll: true });
});

/** 1 January: the veil, and the aurora, grow thinner behind the words, while there are any, and behind the time on the dial */
function clearVeil() {
  const make = (r: typeof rooms.words, boxes: DOMRect[], much: number, px: number, py: number) => {
    boxes = boxes.filter((b) => b.width);
    r.target = boxes.length && !skyOnly?.on ? much : 0;
    if (!r.target) return;
    const l = Math.min(...boxes.map((b) => b.left)), e = Math.max(...boxes.map((b) => b.right)), t = Math.min(...boxes.map((b) => b.top)), z = Math.max(...boxes.map((b) => b.bottom));
    Object.assign(r, { x: (l + e) / 2, y: (t + z) / 2, rx: (e - l) / 2 + px, ry: (z - t) / 2 + py });
  };
  const box = (x: Element) => x.getBoundingClientRect();
  make(rooms.words, [...whisper.querySelectorAll('.line.is-in')].map(box), 0.62, 260, 120);
  make(rooms.dial, dialEl && Number(getComputedStyle(dialEl).opacity) > 0.05 ? [timeEl, nowEl].filter((x): x is HTMLElement => !!x).map(box) : [], 0.66, 190, 130);
}
/** 31 May: in the bright hours the clouds pale a little behind "happy birthday :)" and its two lines, for as long as they're
 *  there. So wide and so soft that it never shows as a place of its own */
function clearForWords(h: number) {
  const words = whisper.querySelector('.line--gift.is-in') ? [...whisper.querySelectorAll('.line')].map((l) => l.getBoundingClientRect()) : [];
  const bright = Math.min(1, Math.max(0, h - 6.5), Math.max(0, 17 - h));
  wordsClear.target = words.length && !skyOnly?.on ? 0.34 * bright : 0;
  if (!words.length) return;
  const top = Math.min(...words.map((b) => b.top)), end = Math.max(...words.map((b) => b.bottom)), mid = words[0];
  Object.assign(wordsClear, { x: mid.left + mid.width / 2, y: (top + end) / 2, rx: Math.min(window.innerWidth * 0.75, 400), ry: (end - top) * 1.25 });
}
// follow the real clock (and new phases) while nobody is touching anything
let lastTick = 0;
onSky((s) => {
  paintInk(s);
  const now = performance.now();
  if (now - lastTick > 500) {
    lastTick = now;
    placeDial(clock.hour());
    paintRegions(s.hour);
    if (rooms.on || aur.light > 0) clearVeil();
    if (!dragging && !helloT.length && !waits.held && !maybeAugThird()) maybeSayPhase(); // wait for the hello smile first
    clearForWords(s.hour);
    // Lyra's two minutes: decided only when the dial is let go (never mid-drag, never every frame)
    if (!dragging) constellations.midnight(isSecretMinute(clock.hour() * 60));
  }
});

// ───────── Smile Bloom (from mintraverse_ · little wonders) ─────────
// the same set as Little Wonders on mintraverse: soft gold, aqua splash, cosmic lavender, with a few little hearts
const BLOOM = ['#F0CF7E', '#85E0D4', '#B4A7D6'];

(function smile() {
  const wrap = $('[data-smile]');
  const btn = $<HTMLButtonElement>('[data-smile-btn]');
  const ask = $<HTMLButtonElement>('[data-smile-ask]');
  const done = $('[data-smile-done]');
  if (!wrap || !btn || !ask || !done) return;

  // each tap of the smile has its own words (Mintra, 2026-12-22); from the fifth on they stay. A reload starts again
  // from "made you smile?". Two lines: the first in mint, the second smaller and softer (as "one smile unlocked!")
  const SAYS: [string, string?][] = [
    ['one smile unlocked!', 'mission accomplished :)'],
    ['and there’s another smile. ♡'],
    ['now we’re both smiling. :)'],
    ['this might be my favorite part. :)'],
    ['as many as you like.', 'i love every single one. ♡'],
  ];
  const [line1, line2] = Array.from(done.children) as HTMLElement[];
  // ♡ is not in the page's mono font (each device borrowed its own), so it is drawn: a thin outline heart, the
  // text's own colour and weight, the same on every screen. Screen readers still hear the words (aria-label)
  const HEART_SVG = '<svg class="smile__heart" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 13.4C4.6 11 2.3 8.8 2.3 6.1 2.3 4.3 3.6 3 5.2 3c1.2 0 2.2.7 2.8 1.7C8.6 3.7 9.6 3 10.8 3c1.6 0 2.9 1.3 2.9 3.1 0 2.7-2.3 4.9-5.7 7.3z"/></svg>';
  const write = (el: HTMLElement, text: string) => {
    el.textContent = '';
    text.split('\u2661').forEach((part, k) => {
      if (k) el.insertAdjacentHTML('beforeend', HEART_SVG);
      if (part) el.append(part);
    });
  };
  let taps = 0;
  const sayNow = (i: number, swap: boolean) => {
    const [a, b = ''] = SAYS[i];
    write(line1, a);
    write(line2, b);
    line2.hidden = !b;
    btn.setAttribute('aria-label', `${a}${b ? ` ${b}` : ''} tap to bloom again`.replace(/\u2661/g, 'heart'));
    if (!swap || reduced()) return;
    // the new words come in together with the bloom, as the first ones did (700 ms fade), with no pause before
    done.classList.add('is-swapping');
    void done.offsetWidth;
    done.classList.remove('is-swapping');
  };

  let pulseT = 0;
  const bloom = () => {
    const first = !wrap.classList.contains('is-bloomed');
    wrap.classList.add('is-bloomed');
    taps++;
    const i = Math.min(taps, SAYS.length) - 1;
    if (taps <= SAYS.length) sayNow(i, !first); // from the fifth on, the last words simply stay
    if (first) {
      if (document.activeElement === ask) btn.focus({ preventScroll: true });
      ask.setAttribute('aria-hidden', 'true');
      ask.tabIndex = -1;
      done.setAttribute('aria-hidden', 'false');
    }
    btn.classList.remove('is-bouncing', 'is-pulsing');
    void btn.offsetWidth;
    btn.classList.add('is-bouncing', 'is-pulsing');
    window.clearTimeout(pulseT);
    pulseT = window.setTimeout(() => btn.classList.remove('is-pulsing'), 1900);
    if (!reduced()) burst(btn);
  };
  btn.addEventListener('click', bloom);
  ask.addEventListener('click', bloom);
  btn.addEventListener('animationend', () => btn.classList.remove('is-bouncing'));
})();

function burst(origin: HTMLElement) {
  const r = origin.getBoundingClientRect();
  const cx = r.left + r.width / 2;
  const cy = r.top + r.height / 2;
  const count = 11 + Math.floor(Math.random() * 4);
  const step = (Math.PI * 2) / count;
  for (let i = 0; i < count; i++) {
    const heart = Math.random() < 0.2;
    const colour = BLOOM[Math.floor(Math.random() * BLOOM.length)];
    const medium = !heart && Math.random() < 0.45;
    const size = heart ? rand(8, 10.5) : medium ? rand(11, 14) : rand(6.5, 9);
    const el = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    el.setAttribute('viewBox', '0 0 24 24');
    el.setAttribute('width', String(size));
    el.setAttribute('height', String(size));
    el.setAttribute('aria-hidden', 'true');
    el.classList.add('bloom-particle');
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', heart ? HEART : SPARK);
    path.setAttribute('fill', colour);
    el.append(path);
    el.style.filter = `drop-shadow(0 0 ${(size / 2.2).toFixed(1)}px ${colour})`;
    pageEl.append(el);

    const angle = i * step + rand(-0.25, 0.25);
    const up = Math.sin(angle) < 0;
    const dx = Math.cos(angle) * rand(44, 82);
    const dy = Math.sin(angle) * (up ? rand(22, 40) : rand(16, 26));
    const x0 = cx - size / 2;
    const y0 = cy - size / 2;
    const spin = rand(-50, 50);
    const peak = rand(0.7, 0.95);
    const anim = el.animate(
      [
        { transform: `translate(${x0}px, ${y0}px) scale(0.3) rotate(0deg)`, opacity: 0 },
        { transform: `translate(${x0 + dx * 0.5}px, ${y0 + dy * 0.5}px) scale(1.1) rotate(${spin * 0.4}deg)`, opacity: peak, offset: 0.28 },
        { transform: `translate(${x0 + dx * 0.8}px, ${y0 + dy * 0.8}px) scale(0.9) rotate(${spin * 0.75}deg)`, opacity: peak * 0.75, offset: 0.62 },
        { transform: `translate(${x0 + dx}px, ${y0 + dy}px) scale(0.6) rotate(${spin}deg)`, opacity: 0 },
      ],
      { duration: rand(1300, 1900), easing: 'cubic-bezier(0.33, 1, 0.68, 1)', delay: rand(0, 120), fill: 'both' },
    );
    anim.onfinish = () => el.remove();
    anim.oncancel = () => el.remove();
  }
}

// ───────── A Little Note: an envelope beside the name, on the days there is one (data/note.ts) ─────────
// local preview only:  ?note=on      the placeholder note, remembering whether it was read (as on the real site)
//                      ?note=unread  …always sealed      ?note=read  …always opened before      ?note=none  no note
// with ?note a small panel (left, below the middle) switches between them and resets the remembered state
let theNote: Note | null = liveNote;
// the placeholder note lives only on this computer (data/note.preview.ts is git-ignored): the public repo never has it
const previewNote: Note | undefined = import.meta.env.DEV
  ? (Object.values(import.meta.glob<{ previewNote: Note }>('../data/note.preview.ts', { eager: true }))[0]?.previewNote)
  : undefined;
if (import.meta.env.DEV && previewNote && devQ?.get('note')) {
  const mode = devQ.get('note');
  if (devQ.get('thai') === 'mali' || devQ.get('thai') === 'itim') root.dataset.noteFont = devQ.get('thai')!; // compare the earlier tries
  theNote = mode === 'none' ? null : previewNote;
  if (mode === 'unread') setReadId(null);
  if (mode === 'read') setReadId(previewNote.id);
  const panel = document.createElement('div');
  panel.className = 'dev-note';
  const go = (m: string, read?: string | null) => {
    if (read !== undefined) setReadId(read);
    const q = new URLSearchParams(location.search);
    q.set('note', m);
    location.search = q.toString();
  };
  const btn = (label: string, fn: () => void, on = false) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    if (on) b.className = 'is-on';
    b.addEventListener('click', fn);
    panel.append(b);
  };
  const read = localStorage.getItem('wykyk.note.read') === previewNote.id;
  btn('no note', () => go('none'), mode === 'none');
  btn('unread', () => go('on', null), mode !== 'none' && !read);
  btn('read', () => go('on', previewNote.id), mode !== 'none' && read);
  btn('reset', () => go('on', null));
  document.body.append(panel);
}

// ───────── A Little Sky to Keep: a little camera beside the name (camera.ts), in the envelope's place ─────────
// a letter not read yet has the place; once it has been opened, on this device, the camera stays there instead
let camera: Camera | null = null;
const tagName = $('[data-name]');
if (tagName) {
  const cam = camera = mountCamera(tagName);
  onSky((s) => cam.sky(s.hor, s.top));
  const preview = mountPreview(() => pageEls, () => cam.el);
  const room = mountDarkroom({
    sky: canvas,
    ready: () => skyDrawn.whole,
    lights: () => [moonEl, ...starWonders, treeTop, ...cloudWonders].filter((el): el is HTMLButtonElement => !!el),
    drawings: () => [...pageEl.querySelectorAll<SVGSVGElement>('.greet-fw')],
    show: (p) => {
      // the words in the middle wait too: nothing is missed while the picture is looked at
      waits.hold(true, [whisper, hello]);
      return preview.show(p).finally(() => waits.hold(false, [whisper, hello]));
    },
    when: () => ({ day: new Date(skyTime.now()), hour: clock.hour() }),
    shutter: () => cam.press(),
    failed: () => cam.missed(),
  });
  cam.take = () => void room.take();

  if (isNoteActive(theNote) && readId() !== theNote.id) {
    let env: HTMLElement | null = null;
    littleNote = mountNote(theNote, tagName, pageEl, {
      onOpen: () => {
        hideAside(true);
        endNudge(false);
        waits.clear(nudgeWaitT);
        constellations.hold(true); // no new constellation lines while it's read
        if (env) cam.opened(env);
      },
      onClose: () => {
        constellations.hold(false);
        scheduleNudge(2000);
        cam.closed();
      },
      need: (x, y, w, h) => {
        const bg = skyIn(x, y, w, h);
        const plain = bg ? contrast(bg, [255, 255, 255]) : 9;
        return Math.min(1, Math.max(0, (4.5 - plain) / 2.5));
      },
    });
    env = $('.env');
    if (env) cam.waiting(env);
  } else cam.ready();
}

// ───────── the little tag: one line, or two deliberate lines on narrow phones ─────────
const tag = $('[data-tag]');
const fitTag = () => {
  if (!tag) return;
  tag.classList.remove('is-stacked');
  camera?.slot.style.removeProperty('--cam-in');
  const r = tag.getBoundingClientRect(), W = window.innerWidth;
  // keep the same margin on the right as on the left. (The little camera, 18 px, may come closer to the edge than the words do,
  // 6 px: it never makes them break)
  const words = camera ? nameBtn!.getBoundingClientRect().right : r.right, cam = camera ? camera.slot.getBoundingClientRect().left + 1.5 : 0;
  if (words > W - r.left || cam + 19.5 > W - 6) tag.classList.add('is-stacked');
  else if (camera) {
    // on the narrowest screens that keep one line, up to 3 px closer to the name, so the right edge can breathe
    const spare = W - (cam + 18);
    if (spare < 16) camera.slot.style.setProperty('--cam-in', `${Math.min(3, 16 - spare).toFixed(1)}px`);
  }
};
fitTag();
window.addEventListener('resize', fitTag);
document.fonts?.ready.then(fitTag);

// ───────── just the sky. ─────────
// a double click / double tap on the empty sky (or Escape, to come back): skyonly.ts
skyOnly = mountSkyOnly({
  ui: pageEls,
  sky: canvas,
  words: $('[data-sky-words]')!,
  wonders: () => [...starWonders, ...cloudWonders, treeTop, moonEl].filter((el): el is HTMLButtonElement => !!el),
  taken: shootingStarNear,
  onEnter: () => { window.clearTimeout(wishT); root.dataset.skyOnly = ''; },
  onGone: () => {
    hideAside(true);
    closeWeather(true);
    setLog(false);
    if (littleNote?.isOpen()) littleNote.close(true);
  },
  onExit: () => { delete root.dataset.skyOnly; },
});

// local preview: the weather on/off, real (weather.json) or made up, and each made-up city's sky
if (import.meta.env.DEV && wxEl && devQ) {
  const panel = document.createElement('div');
  panel.className = 'dev-note dev-wx';
  const label = (c: CityWeather) => `${c.code} ${c.sky} ${c.temp}°`;
  const btn = (text: string, fn: (b: HTMLButtonElement) => void) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = text;
    b.addEventListener('click', () => fn(b));
    panel.append(b);
    return b;
  };
  const go = (set: Record<string, string | null>) => {
    const url = new URL(location.href);
    Object.entries(set).forEach(([k, v]) => (v === null ? url.searchParams.delete(k) : url.searchParams.set(k, v)));
    location.href = url.toString();
  };
  btn(wxOff ? 'weather: off' : 'weather: on', () => go({ wx: wxOff ? null : 'off' })).classList.toggle('is-on', !wxOff);
  if (!wxOff) {
    btn(wxMock ? 'data: mock' : 'data: MET Norway', () =>
      go(wxMock ? { cnx: null, bkk: null, cnxt: null, bkkt: null } : { cnx: 'clear', bkk: 'cloudy' }));
  }
  if (wxMock) wxCities?.forEach((c, i) => {
    btn(label(c), (b) => {
      c.sky = SKIES[(SKIES.indexOf(c.sky) + 1) % SKIES.length];
      c.night = undefined;
      b.textContent = label(c);
      const url = new URL(location.href);
      url.searchParams.set(i ? 'bkk' : 'cnx', c.sky);
      history.replaceState(null, '', url);
      paintWx(true);
      skyWeather(2500);
    });
  });
  document.body.append(panel);
}

if (import.meta.env.DEV && devQ?.get('breeze') === 'off') breeze.on = false; // local preview: ?breeze=off

// local preview: compare the six skies (?pal=…), the clouds (?sky=…) and the hours, on the same clouds (?seed=7).
// Everything but the cloud lock changes in place. `hide` puts the panel away, the H key brings it back
if (import.meta.env.DEV) void import('../styles/dev.css');
if (import.meta.env.DEV && devQ) {
  document.querySelector('.dev-wx')?.classList.toggle('is-away', devQ.has('sky') || devQ.has('pal') || devQ.has('form') || devQ.has('t') || devQ.has('play') || devQ.has('days') || devQ.has('season'));
}
if (import.meta.env.DEV && devQ?.has('air')) { // local preview: the day's light in the weather (dev-weather.ts)
  document.querySelectorAll<HTMLElement>('.dev-note').forEach((el) => { el.style.display = 'none'; });
  quiet.dev!.on = false;
  void import('./dev-weather').then(({ mountAir }) => mountAir({
    q: devQ, dial, place() { placeDial(clock.hour()); }, clear() { if (helloT.length) helloDone(); },
    weather(k, ms) { devSky = k; skyWeather(ms); }, quiet: quiet.dev!,
  }));
} else if (import.meta.env.DEV && devQ?.has('glow')) { // local preview: the light after the sunset (dev-afterglow.ts)
  document.querySelectorAll<HTMLElement>('.dev-note').forEach((el) => { el.style.display = 'none'; });
  quiet.dev!.on = false;
  void import('./dev-afterglow').then(({ mountAfterglow }) => mountAfterglow({
    q: devQ, dial, place() { placeDial(clock.hour()); }, clear() { if (helloT.length) helloDone(); },
    weather(k, ms) { devSky = k; skyWeather(ms); }, quiet: quiet.dev!, words: preview,
  }));
} else if (import.meta.env.DEV && devQ?.has('way')) { // local preview: where the light is, by the seasons (dev-sunway.ts)
  document.querySelectorAll<HTMLElement>('.dev-note').forEach((el) => { el.style.display = 'none'; });
  quiet.dev!.on = false;
  void import('./dev-sunway').then(({ mountSunway }) => mountSunway({
    q: devQ, dial, place() { placeDial(clock.hour()); }, clear() { if (helloT.length) helloDone(); },
    weather(k, ms) { devSky = k; skyWeather(ms); }, quiet(on) { quiet.dev!.on = on; },
  }));
} else if (import.meta.env.DEV && devQ && devQ.get('panel') !== 'off' && !devQ.has('words')) {
  const NAMES: Record<PaletteId, string> = {
    original: 'Original', peach: 'Peach Sorbet', lavender: 'Lavender Haze', aqua: 'Aqua Dream', candy: 'Cotton Candy', golden: 'Golden Hour',
  };
  const panel = document.createElement('div');
  panel.className = 'dev-note dev-sky';
  const row = (name: string) => {
    const r = document.createElement('div');
    r.append(name);
    panel.append(r);
    return (text: string, fn: () => void) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = text;
      b.addEventListener('click', (e) => { e.stopPropagation(); fn(); });
      r.append(b);
      return b;
    };
  };
  const keep = (k: string, v: string | null) => {
    const url = new URL(location.href);
    if (v === null) url.searchParams.delete(k); else url.searchParams.set(k, v);
    history.replaceState(null, '', url);
  };
  /** a row of choices, one of them on */
  const choose = (name: string, all: [string, string][], now: () => string | null, set: (k: string) => void) => {
    const add = row(name);
    const btns = all.map(([k, text]) => ({ k, b: add(text, () => { set(k); mark(); }) }));
    const mark = () => btns.forEach(({ k, b }) => b.classList.toggle('is-on', k === now()));
    mark();
    return { add, mark };
  };
  let pal = DAILY.includes(devQ.get('pal') as PaletteId) ? devQ.get('pal')! : 'daily';
  const asDate = devQ.has('season') && devQ.get('date') ? thaiDay(Date.parse(`${devQ.get('date')}T12:00+07:00`)) : null; // (dev-season.ts)
  if (asDate !== null && pal === 'daily') holdPalette(paletteOf(asDate));
  const daily = () => `today: ${NAMES[paletteOf(asDate ?? thaiDay())]}`;
  choose('sky', [['daily', daily()], ...DAILY.map((id): [string, string] => [id, NAMES[id]])], () => pal, (k) => {
    pal = k;
    holdPalette(k !== 'daily' ? (k as PaletteId) : asDate === null ? null : paletteOf(asDate));
    keep('pal', k === 'daily' ? null : k);
  });
  let at = devQ.get('at');
  const hours = choose('time', ['06:00', '08:00', '12:00', '15:00', '16:30', '17:50', '18:30', '21:30'].map((t): [string, string] => [t, t]), () => at, (k) => {
    at = k;
    const [hh, mm] = k.split(':').map(Number);
    if (helloT.length) helloDone();
    clock.pretendNow(hh * 60 + mm);
    placeDial(clock.hour());
    keep('at', k);
  });
  dial.addEventListener('input', () => { at = null; hours.mark(); });
  let slow = false;
  const wx = choose('clouds', ['original', ...SKIES].map((k): [string, string] => [k, k]), () => devSky, (k) => {
    devSky = k;
    skyWeather(slow ? undefined : 2500);
    keep('sky', k);
  });
  // the seasons of Chiang Mai (dev-season.ts), on their own: the other tools step aside
  if (devQ.has('season')) {
    document.querySelectorAll<HTMLElement>('.dev-note').forEach((el) => { if (el !== panel) el.style.display = 'none'; });
    (panel.children[1] as HTMLElement).style.display = 'none'; // (its own row of times is below)
    void import('./dev-season').then(({ mountSeason }) => mountSeason({
      q: devQ, row, keep, dial() { placeDial(clock.hour()); }, clear() { if (helloT.length) helloDone(); },
    }));
  } else {
    // the cloud timeline (dev-clouds.ts). ?form=cirrus… holds one kind, ?t=2026-12-28T14:30 (Thai time), ?play=cirrus-cumulus, ?days
    void import('./dev-clouds').then(({ mountDevClouds }) => mountDevClouds({
      q: devQ, row, keep,
      dial() { placeDial(clock.hour()); },
      light(minute, day) {
        if (helloT.length) helloDone();
        clock.pretendNow(minute);
        placeDial(clock.hour());
        at = null; hours.mark();
        if (pal === 'daily') holdPalette(paletteOf(day));
      },
      home() {
        const d = new Date();
        clock.pretendNow(d.getHours() * 60 + d.getMinutes());
        placeDial(clock.hour());
        if (pal === 'daily') holdPalette(null);
      },
    }));
    // the veil of 1 January (dev-nacre.ts). ?day=01-01 (as on the day), ?nacre=on|off, ?light=dusk|dawn, ?nacreseed=3
    // 31 May's clouds and light (dev-gift.ts)
    void import('./dev-gift').then(({ mountGift }) => mountGift({ q: devQ, row, keep }));
    // the shooting stars (dev-meteors.ts). ?met=old|new|none|PER…, &on=2027-08-12 (the evening), &h=22:00, &hurry=6
    void import('./dev-meteors').then(({ mountMeteors }) => mountMeteors({ q: devQ, row, keep, clear() { if (helloT.length) helloDone(); }, dial() { placeDial(clock.hour()); } }));
    void import('./dev-nacre').then(({ mountNacre }) => mountNacre({ q: devQ, row, keep, dial() { placeDial(clock.hour()); } }));
  }
  const speed = wx.add('fade 2.5s', () => { slow = !slow; speed.textContent = slow ? 'fade 45s' : 'fade 2.5s'; });
  // a little breeze (breeze.ts): brush the mouse, or a finger, across the clouds
  choose('breeze', [['on', 'on'], ['off', 'off']], () => (breeze.on ? 'on' : 'off'), (k) => { breeze.on = k === 'on'; keep('breeze', k); });
  // The Quiet Moment (quiet.ts): on or off, and one now / the same again / its best moment kept still.
  // ?quiet=off, ?moment=now|best (starts one as the page opens)
  const light = quiet.dev!;
  (window as unknown as { __quiet: unknown }).__quiet = light;
  light.on = devQ.get('quiet') !== 'off';
  choose('quiet', [['on', 'on'], ['off', 'off']], () => (light.on ? 'on' : 'off'), (k) => { light.on = k === 'on'; keep('quiet', k); });
  const play = row('moment');
  const tell = (b: HTMLButtonElement, ok: boolean) => {
    best.classList.toggle('is-on', light.held);
    if (ok) return;
    const was = b.textContent;
    b.textContent = 'no cloud for it';
    window.setTimeout(() => { b.textContent = was; }, 1500);
  };
  const go = play('now', () => tell(go, light.start()));
  const again = play('again ↻', () => tell(again, light.again()));
  const best = play('hold best', () => tell(best, light.keep(!light.held)));
  const moment = devQ.get('moment');
  if (moment === 'now' || moment === 'best') window.setTimeout(() => { if (moment === 'now') tell(go, light.start()); else tell(best, light.keep(true)); }, 400);
  // 1 Jan plays again where it is; any other day the page starts over
  const replay = () => {
    if (!isNewYearDay()) { location.reload(); return; }
    if (helloT.length) helloDone();
    greetSaid = false;
    say([], 'phase'); // (clears the way; the greeting follows on the next tick)
  };
  const more = row('');
  more('replay ↻', replay);
  const locked = !!Number(devQ.get('seed'));
  more(locked ? 'same clouds: on' : 'same clouds: off', () => { keep('seed', locked ? null : '7'); location.reload(); }).classList.toggle('is-on', locked);
  more('hide (H)', () => { panel.hidden = true; });
  if (devQ.get('panel') === 'hide') panel.hidden = true; // (there, but out of the way: H brings it back)
  document.addEventListener('keydown', (e) => { if (e.key.toLowerCase() === 'h' && !e.metaKey && !e.ctrlKey && !e.altKey) panel.hidden = !panel.hidden; });
  document.body.append(panel);
}

// local preview: ?words (or ?words=M01) reads any set, on any day, without waiting for it
if (import.meta.env.DEV && devQ?.has('words')) {
  void import('./dev-words').then(({ mountDevWords }) => mountDevWords({
    word: devQ.get('words'),
    date: devQ.get('date'),
    at: devQ.get('at'),
    /** as if it were this moment, holding one set (or none: the day's own) */
    set(when, code) {
      devShift = when.getTime() - Date.now();
      devWord = code;
      forceDay(`${String(when.getMonth() + 1).padStart(2, '0')}-${String(when.getDate()).padStart(2, '0')}`);
      clock.pretendNow(when.getHours() * 60 + when.getMinutes());
      placeDial(clock.hour());
    },
    play() {
      if (helloT.length) helloDone();
      greetSaid = false;
      shownWords = '';
      if (greeting()) say([], 'phase'); // (clears the way; the greeting follows on the next tick)
      else maybeSayPhase(true);
    },
  }));
}

if (devQ && !devQ.has('words') && !devQ.has('way')) {
  const at = devQ.get('at');
  if (at && /^\d{1,2}:\d{2}$/.test(at)) {
    const [hh, mm] = at.split(':').map(Number);
    // as if the page had been opened at that time: the hello and the first words play as usual
    const m = (hh * 60 + mm) % 1440;
    dial.value = String(m);
    clock.pretendNow(m); // …and it counts as now (the weather shows, ↺ now comes back here)
    placeDial(clock.hour());
  }
  const day = devQ.get('day');
  const midnight = Number(devQ.get('midnight'));
  if (import.meta.env.DEV && day && midnight > 0) {
    window.setTimeout(() => {
      const d = new Date(2027, Number(day.slice(0, 2)) - 1, Number(day.slice(3)) + 1);
      forceDay(`${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`);
      clock.pretendNow(0);
      placeDial(clock.hour());
    }, midnight * 1000);
  }
  const show = devQ.get('show');
  if (show) window.setTimeout(() => constellations.startNow(show), 4000);
}
