/**
 * Everything around the sky: phase lines, ink colour, the time slider,
 * hidden wonders, Smile Bloom.
 */
import { cloudOnly, nameSecret, nudge as NUDGE, phases, wish, wonders } from '../data/lines';
import { isSecretMinute, starAt } from './constellations';
import { clock, cloudClear, constellations, mix, mountSky, onSky, shootingStarAt, type RGB, type SkyState } from './sky';

const $ = <T extends Element = HTMLElement>(s: string) => document.querySelector<T>(s);
const $$ = <T extends Element = HTMLElement>(s: string) => Array.from(document.querySelectorAll<T>(s));
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const rand = (a: number, b: number) => a + Math.random() * (b - a);

const root = document.documentElement;
const canvas = $<HTMLCanvasElement>('[data-sky]')!;
const cloudWonders = $$<HTMLElement>('[data-wonder="cloud"]');
const starWonders = $$<HTMLElement>('[data-wonder="star"]');

mountSky(canvas, cloudWonders);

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
  if (night !== lastNight) {
    lastNight = night;
    const dayA = Math.max(0, Math.min(1, (s.cA - 0.4) / 0.4)) * (1 - s.stars);
    starWonders.forEach((el) => setFindable(el, s.stars));
    cloudWonders.forEach((el) => setFindable(el, dayA));
  }
}

function setFindable(el: HTMLElement, a: number) {
  el.style.setProperty('--seen', a.toFixed(2));
  const on = a > 0.35;
  el.toggleAttribute('disabled', !on);
  el.tabIndex = on ? 0 : -1;
  el.toggleAttribute('aria-hidden', !on); // out of sight is out of the screen reader's list too
}

// ───────── phase lines: fade in, stay a little, fade out ─────────
const whisper = $('[data-whisper]')!;
let shownPhase = '';
let whisperT: number[] = [];

const phaseAt = (h: number) => {
  let p = phases[phases.length - 1];
  for (const ph of phases) if (h >= ph.from) p = ph;
  return p;
};

function clearWhisper() {
  whisperT.forEach(clearTimeout);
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

function scheduleNudge(afterMs: number) {
  clearTimeout(nudgeWaitT);
  if (nudged || !nudgeEl) return;
  nudgeWaitT = window.setTimeout(showNudge, afterMs + QUIET);
}

function showNudge() {
  if (nudged || !nudgeEl || smileWrap?.classList.contains('is-bloomed')) return;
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
  nudgeT.push(window.setTimeout(() => smileBtn?.classList.add('is-listening'), 1800 + 600));
  nudgeT.push(window.setTimeout(() => endNudge(false), 1800 + 7000)); // holds 7 s, then fades out over 2.5 s
}

/** quick = they smiled (fades with the smile), otherwise the slow 2.5 s fade */
function endNudge(quick: boolean) {
  clearTimeout(nudgeWaitT);
  if (!nudgeOn || !nudgeEl) return;
  nudgeOn = false;
  nudgeT.forEach(clearTimeout);
  nudgeT = [];
  nudgeEl.classList.toggle('is-leaving', quick);
  nudgeEl.classList.remove('is-in');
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

/** lines appear one by one, stay ~9 s, then the sky is quiet again */
function say(lines: string[], kind: 'phase' | 'wonder' | 'name' | 'wish') {
  clearWhisper();
  endNudge(false); // never two voices at once
  const old = whisper.querySelectorAll('.line');
  old.forEach((el) => el.classList.remove('is-in'));
  const swap = old.length ? 700 : 0;
  whisperT.push(window.setTimeout(() => {
    whisper.replaceChildren(...lines.map((text) => {
      const p = document.createElement('p');
      p.className = `line line--${kind === 'wish' ? 'wonder' : kind}`;
      if (/^[\x00-\x7f]*$/.test(text)) p.lang = 'en'; // English wonder lines get an English voice
      // Thai can break inside a word; only let lines break at the spaces between phrases
      // (a `|` in lines.ts is an invisible place to wrap)
      text.replace(/ ๆ/g, '\u00a0ๆ').split(' ').forEach((group, i) => {
        if (i) p.append(' ');
        group.split('|').forEach((part, j) => {
          if (j) p.append(document.createElement('wbr'));
          const span = document.createElement('span');
          span.className = 'phrase';
          span.textContent = part;
          p.append(span);
        });
      });
      return p;
    }));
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
    // phase lines and the name's secret come one line at a time; the wish's second line follows 700 ms behind
    const gap = kind === 'wonder' ? 0 : kind === 'wish' ? 700 : 2200;
    ps.forEach((p, i) => whisperT.push(window.setTimeout(() => p.classList.add('is-in'), 60 + i * gap)));
    // +600 ms because the fade-in is now 2.2 s (was 1.6 s): the time it reads fully clear stays the same
    // the name's secret stays a little longer than anything else
    // the wish stays ~7 s once both lines are clear: time to actually make one
    const hold =
      kind === 'phase' ? 9600 + (ps.length - 1) * gap
      : kind === 'name' ? 12500 + (ps.length - 1) * gap
      : kind === 'wish' ? 9200 + (ps.length - 1) * gap
      : 7100;
    whisperT.push(window.setTimeout(() => ps.forEach((p) => p.classList.remove('is-in')), hold));
    scheduleNudge(hold + 2000); // once these lines have melted away (2 s), and the sky has been quiet
  }, swap));
}

function maybeSayPhase(h: number, force = false) {
  const p = phaseAt(h);
  if (!force && p.id === shownPhase) return;
  shownPhase = p.id;
  say(p.lines, 'phase');
}

// on every visit a smile fades in and out slowly first, then the first lines come
const hello = $('[data-hello]');
let helloT: number[] = [];
const helloDone = () => {
  helloT.forEach(clearTimeout);
  helloT = [];
  hello?.classList.add('is-out');
};
if (hello && !reduced()) {
  // eyes first, then the smile draws in from left to right, a short hold, then it all fades out together
  const at = (ms: number, fn: () => void) => helloT.push(window.setTimeout(fn, ms));
  at(600, () => hello.classList.add('is-eyes')); // eyes fade in, soft (1.9 s)
  at(2400, () => hello.classList.add('is-smiling')); // mouth draws itself, left to right (1 s)
  at(3600, () => hello.classList.add('is-winking')); // one little wink (~0.5 s)
  at(5600, () => hello.classList.add('is-out')); // hold, then everything fades out (2 s)
  at(7200, () => {
    helloT = [];
    maybeSayPhase(clock.hour(), true);
  });
} else {
  window.setTimeout(() => maybeSayPhase(clock.hour(), true), 1400);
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
const vegaLine = () => PIANO; // never in the bag: only Vega says it, only at midnight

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
  for (const el of starWonders) {
    if (el === vega) continue;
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
})();

// each findable wonder breathes a slow, soft halo every 7–9 s, each on its own rhythm
[...starWonders, ...cloudWonders].forEach((el) => {
  el.style.setProperty('--breath', `${rand(7, 9).toFixed(2)}s`);
  el.style.setProperty('--breath-delay', `${(-rand(0, 9)).toFixed(2)}s`);
});

[...starWonders, ...cloudWonders].forEach((el) => {
  el.addEventListener('click', () => {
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
// and one line comes up in its place, line by line, staying a little longer than the others. Nothing to answer.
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
  if ((e.target as Element).closest('button, a, input, label, [data-tag]')) return;
  const hit = shootingStarAt(e.clientX, e.clientY);
  if (!hit) return;
  window.clearTimeout(wishT);
  wishT = window.setTimeout(() => {
    hideAside(true);
    say(wish, 'wish');
  }, Math.max(0, hit.left + 400 - (whisper.querySelector('.line') ? 700 : 0))); // say() waits 700 ms for old lines to fade
});

// ───────── a whisper beside the star that was tapped ─────────
const aside = $('[data-aside]');
let asideT: number[] = [];
let speaking: HTMLElement | null = null;
function hideAside(quick = false) {
  asideT.forEach(clearTimeout);
  asideT = [];
  if (!aside) return;
  aside.classList.toggle('is-quick', quick);
  aside.classList.remove('is-in');
  speaking?.classList.remove('is-speaking');
  speaking = null;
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
function whisperBeside(el: HTMLElement, text: string): boolean {
  if (!aside) return false;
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
  const oneLine = aside.offsetHeight < parseFloat(getComputedStyle(aside).lineHeight) * 1.5;
  if (rest !== undefined && !oneLine) {
    aside.textContent = '';
    aside.append(first, document.createElement('br'), rest);
  }
  const w = aside.offsetWidth, h = aside.offsetHeight; // layout size, without the entrance transform
  const sr = el.getBoundingClientRect();
  const cx = sr.left + sr.width / 2, cy = sr.top + sr.height / 2;
  const gap = 19; // from the star's centre: ~15px from its light to the words
  const edge = 12;
  // the places the words must never sit on: the middle lines (where they are, or will be), the dial, the tag, the smile
  const avoid: Box[] = [];
  const wb = whisper.getBoundingClientRect();
  avoid.push({ l: wb.left - 12, r: wb.right + 12, t: Math.min(wb.top, H * 0.44 - 70) - 12, b: Math.max(wb.bottom, H * 0.44 + 70) + 12 });
  for (const e of [nudgeEl, dialEl, tagEl, footEl]) {
    const b = boxOf(e, 10);
    if (b) avoid.push(b);
  }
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
  el.classList.add('is-speaking'); // the star brightens first…
  if (el.classList.contains('wonder--cloud')) follow(el, cx, cy);
  const at = (ms: number, fn: () => void) => asideT.push(window.setTimeout(fn, ms));
  at(reduced() ? 0 : 450, () => aside.classList.add('is-in')); // …then the words come out of its light (1.6 s)
  at(450 + 1600 + 8000, () => { // ~8 s to read, then they melt back (2 s) and the star settles
    aside.classList.remove('is-in');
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
// and puts a soft dusty-blue shadow under them instead; the shadow is as strong as that spot of sky needs.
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
  el.style.setProperty('--b-need', need.toFixed(2));
  el.dataset.bLit = '';
  return need;
}
const offB = (el: HTMLElement | null) => {
  if (el && 'bLit' in el.dataset) {
    delete el.dataset.bLit;
    el.style.removeProperty('--b-need');
  }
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
    // white time and now, full strength, with the shadow measured right behind each of them
    const need = Math.max(whiteNeed(box(timeEl)), whiteNeed(box(nowEl)), whiteNeed(dialBg));
    inkB(dialEl, dialBg);
    dialEl?.style.setProperty('--b-need', need.toFixed(2));
    dialEl?.style.setProperty('--halo-a', (0.45 + 0.4 * need).toFixed(2));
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
  if (VERSION_B && lit && smileBox && smileBox.width) {
    cloudClear.x = smileBox.left + smileBox.width / 2;
    cloudClear.y = smileBox.top + smileBox.height / 2;
    cloudClear.rx = Math.max(140, smileBox.width * 1.25);
    cloudClear.ry = Math.max(90, smileBox.height * 1.4);
    cloudClear.target = CLOUD_THIN;
  } else cloudClear.target = 0;
  if (VERSION_B && lit) {
    const need = inkB(footEl, lowBg);
    root.style.setProperty('--sig-ink', rgbVar(WARM_WHITE));
    root.style.setProperty('--sig-a', '1');
    root.style.setProperty('--sig-halo', (0.5 + 0.4 * need).toFixed(2));
    root.style.setProperty('--smile-on', rgbVar(WARM_WHITE));
    root.style.setProperty('--smile-glow', '0');
    root.style.setProperty('--mint-text', rgbVar(WARM_WHITE));
    root.style.setProperty('--soft-text', rgbVar(WARM_WHITE));
    root.style.setProperty('--dark', '0');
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
}
if (import.meta.env.DEV) (window as unknown as { __sides: unknown }).__sides = sides;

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
  paintOrb(Number(dial.value) / 60);
  dialTime.textContent = fmt(Number(dial.value) / 60);
  dial.setAttribute('aria-valuetext', dialTime.textContent); // read as "23:00", not "1380"
  nowBtn.toggleAttribute('hidden', clock.isNow);
}

// a small invitation the first time; it fades once the sun has been moved
const hint = $('[data-dial-hint]');
const HINT_KEY = 'wykyk:moved-the-sun';
const seenHint = () => { try { return localStorage.getItem(HINT_KEY) === '1'; } catch { return false; } };
let hintT = 0;
if (hint && !seenHint()) hintT = window.setTimeout(() => hint.classList.add('is-in'), 3200);
function dropHint() {
  if (!hint) return;
  clearTimeout(hintT);
  hint.classList.remove('is-in');
  try { localStorage.setItem(HINT_KEY, '1'); } catch { /* private mode: it just shows again next time */ }
}

dial.addEventListener('input', () => {
  dropHint();
  dragging = true;
  clock.setMinute(Number(dial.value));
  placeDial(clock.hour());
  clearTimeout(settleT);
  if (helloT.length) helloDone(); // moving the sun skips the hello
  settleT = window.setTimeout(() => maybeSayPhase(clock.hour()), 650);
});
dial.addEventListener('change', () => { dragging = false; });
dial.addEventListener('pointerup', () => { dragging = false; });
dial.addEventListener('blur', () => { dragging = false; });

nowBtn.addEventListener('click', () => {
  clock.reset();
  dragging = false;
  if (helloT.length) helloDone();
  placeDial(clock.hour());
  // a little shake: "here I am, back to now"
  if (orb && !reduced()) {
    orb.classList.remove('is-shaking');
    void orb.offsetWidth;
    orb.classList.add('is-shaking');
  }
  maybeSayPhase(clock.hour());
  dial.focus({ preventScroll: true });
});

// follow the real clock (and new phases) while nobody is touching anything
let lastTick = 0;
onSky((s) => {
  paintInk(s);
  const now = performance.now();
  if (now - lastTick > 500) {
    lastTick = now;
    placeDial(s.hour);
    paintRegions(s.hour);
    if (!dragging && !helloT.length) maybeSayPhase(s.hour); // wait for the hello smile first
    // Lyra's two minutes: decided only when the dial is let go (never mid-drag, never every frame)
    if (!dragging) constellations.midnight(isSecretMinute(s.hour * 60));
  }
});

// ───────── Smile Bloom (from mintraverse_ · little wonders) ─────────
const SPARK = 'M12 1.5c.5 4.6 1.9 6.9 4.6 8.4 1.2.6 2.6 1 4.4 1.1-4.6.5-6.9 1.9-8.4 4.6-.6 1.2-1 2.6-1.1 4.4-.5-4.6-1.9-6.9-4.6-8.4C5.7 11 4.3 10.6 2.5 10.5c4.6-.5 6.9-1.9 8.4-4.6.6-1.2 1-2.6 1.1-4.4z';
const HEART = 'M12 20.3s-7.6-4.6-9-9.4C2 7.4 4.3 4.6 7.3 4.6c2 0 3.6 1.1 4.7 2.8 1.1-1.7 2.7-2.8 4.7-2.8 3 0 5.3 2.8 4.3 6.3-1.4 4.8-9 9.4-9 9.4z';
// the same set as Little Wonders on mintraverse: soft gold, aqua splash, cosmic lavender, with a few little hearts
const BLOOM = ['#F0CF7E', '#85E0D4', '#B4A7D6'];

(function smile() {
  const wrap = $('[data-smile]');
  const btn = $<HTMLButtonElement>('[data-smile-btn]');
  const ask = $<HTMLButtonElement>('[data-smile-ask]');
  const done = $('[data-smile-done]');
  if (!wrap || !btn || !ask || !done) return;

  let pulseT = 0;
  const bloom = () => {
    const first = !wrap.classList.contains('is-bloomed');
    wrap.classList.add('is-bloomed');
    btn.setAttribute('aria-label', 'one smile unlocked! tap to bloom again');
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
    document.body.append(el);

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

// ───────── the little tag: one line, or two deliberate lines on narrow phones ─────────
const tag = $('[data-tag]');
const fitTag = () => {
  if (!tag) return;
  tag.classList.remove('is-stacked');
  const r = tag.getBoundingClientRect();
  // keep the same margin on the right as on the left
  if (r.right > window.innerWidth - r.left) tag.classList.add('is-stacked');
};
fitTag();
window.addEventListener('resize', fitTag);
document.fonts?.ready.then(fitTag);
