/**
 * just the sky.
 *
 * A double click (or double tap) on the empty sky: everything on the page melts away, three small words come and go,
 * and only the sky is left, moving on as it always does. The same again, or Escape, brings the page back.
 * Nothing on the page says so. Not remembered: a reload is the usual page.
 *
 * The page's own timers are left alone: they run on behind the curtain, so what comes back is whatever belongs there
 * by then, and nothing plays twice. The sky itself is never touched.
 */

const FADE = 1500; // the page melts away, and comes back
const WORDS_IN = 1000;
const WORDS_STAY = 2000;
const WORDS_OUT = 2000;

export interface SkyOnlyHooks {
  /** the page's layers: everything that isn't sky */
  ui: HTMLElement[];
  sky: HTMLElement;
  words: HTMLElement;
  /** what can be tapped in the sky (stars, sparkles, the moon): still there, but they keep quiet */
  wonders: () => HTMLElement[];
  /** a tap here belongs to something else (a shooting star) */
  taken: (x: number, y: number) => boolean;
  onEnter: () => void;
  /** the page is all gone: close what was left open */
  onGone: () => void;
  onExit: () => void;
}

export function mountSkyOnly(h: SkyOnlyHooks) {
  let on = false;
  let turnedAt = -Infinity;
  let timers: number[] = [];
  const later = (ms: number, fn: () => void) => timers.push(window.setTimeout(fn, ms));
  const clear = () => { timers.forEach(clearTimeout); timers = []; };

  /** fade from wherever it is now, so turning back halfway never jumps */
  const fade = (el: HTMLElement, to: 0 | 1, ms: number) => {
    el.style.transition = `opacity ${ms}ms cubic-bezier(0.45, 0, 0.55, 1)`;
    el.style.opacity = String(to);
  };

  function enter() {
    clear();
    on = true;
    h.ui.forEach((el) => {
      el.inert = true;
      el.classList.add('is-veiled'); // a box of its own only while it's fading or gone
      void el.offsetWidth;
      fade(el, 0, FADE);
    });
    h.wonders().forEach((el) => { el.inert = true; });
    h.onEnter();
    later(FADE, () => {
      h.onGone();
      fade(h.words, 1, WORDS_IN);
    });
    later(FADE + WORDS_IN + WORDS_STAY, () => fade(h.words, 0, WORDS_OUT));
  }

  function exit() {
    clear();
    on = false;
    // left while the words are up: they go first, quickly, so they never meet the page's own words in the same place
    const wait = Number(getComputedStyle(h.words).opacity) > 0.02 ? 450 : 0;
    fade(h.words, 0, wait || 1);
    later(wait, () => h.ui.forEach((el) => fade(el, 1, FADE)));
    h.onExit();
    later(wait + FADE + 50, () => {
      h.ui.forEach((el) => {
        el.inert = false;
        el.classList.remove('is-veiled');
        el.style.transition = '';
        el.style.opacity = '';
      });
      h.wonders().forEach((el) => { el.inert = false; });
    });
  }

  function turn() {
    turnedAt = performance.now();
    if (on) exit(); else enter();
  }

  // ───────── two taps in the same place ─────────
  // Counted here rather than with `dblclick`, so mouse, finger and pen follow one rule and a drag or a swipe
  // (or two fingers) is never taken for a tap
  let down: { id: number; x: number; y: number; t: number } | null = null;
  let last: { x: number; y: number; t: number } | null = null;
  const forget = () => { down = null; last = null; };
  document.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || down || e.button !== 0 || e.target !== h.sky) { forget(); return; }
    down = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now() };
  });
  document.addEventListener('pointermove', (e) => {
    if (down && e.pointerId === down.id && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 10) forget();
  });
  document.addEventListener('pointercancel', forget);
  document.addEventListener('pointerup', (e) => {
    if (!down || e.pointerId !== down.id) return;
    const now = performance.now();
    const tap = { x: e.clientX, y: e.clientY, t: now };
    const long = now - down.t > 400;
    down = null;
    if (long || e.target !== h.sky || (!on && h.taken(tap.x, tap.y))) { last = null; return; }
    const mouse = e.pointerType === 'mouse';
    if (last && now - last.t < (mouse ? 500 : 380) && Math.hypot(tap.x - last.x, tap.y - last.y) < (mouse ? 10 : 36)) {
      last = null; // a third tap starts a new pair
      turn();
    } else last = tap;
  });
  // a double click would select the words nearest to it
  h.sky.addEventListener('mousedown', (e) => { if (e.detail > 1) e.preventDefault(); });

  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && on) turn(); });

  return {
    get on() { return on; },
    /** taps on the sky open nothing now: in the mode, or as the second tap that just left it */
    get quiet() { return on || performance.now() - turnedAt < 500; },
  };
}
