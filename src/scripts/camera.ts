/**
 * A Little Sky to Keep: the little camera beside the name.
 *
 * It shares one place with A Little Note's envelope, never both at once: a letter not read yet has the place; the moment
 * it is opened the envelope fades and the camera fades in. Afterwards (and with no letter at all) only the camera is there.
 *
 * Drawn after the front of a Nikon FM2, 20 units = the width of the body. Measured on a photograph: the lens and the prism
 * sit 57% across, not in the middle; the body is 9.8 high, the prism rises another 3; from the left (as we see it): wind
 * lever, shutter button, speed dial | prism | rewind knob. The picture itself: yoursky.ts; what comes after: preview.ts.
 */
type RGB = [number, number, number];

const BODY = 'M7.75 3.42Q4.6 3.36 1.45 3.45.12 3.5.1 4.85-.02 8.4.12 11.8.18 13.1 1.5 13.12 10 13.3 18.5 13.12 19.84 13.08 19.88 11.8 20.03 8.4 19.9 4.85 19.86 3.5 18.55 3.45 16.9 3.38 15.25 3.42';
const PRISM = 'M7.75 3.42 8.05 2.75 10.1.62Q10.25.5 10.5.5H12.5Q12.75.5 12.9.62L14.95 2.75 15.25 3.42';
/** the silver top: the body above the leather and the prism, white like the lines, behind everything else. The dials stay
 *  lines. A hole a little wider than the lens keeps a thin rim of sky around its ring, so the ring never melts into it */
const SILVER = '<mask id="cam-top" maskUnits="userSpaceOnUse" x="-1" y="-1" width="22" height="15"><path d="M-1-1H21V14H-1Z" fill="#fff" stroke="none"/><circle cx="11.5" cy="8.35" r="4.95" fill="#000" stroke="none"/></mask>' +
  '<path class="cam__silver" mask="url(#cam-top)" d="M.1 5.6V4.85Q.12 3.5 1.45 3.45 4.6 3.36 7.75 3.42L8.05 2.75 10.1.62Q10.25.5 10.5.5H12.5Q12.75.5 12.9.62L14.95 2.75 15.25 3.42Q16.9 3.38 18.55 3.45 19.86 3.5 19.9 4.85V5.6Z"/>';

/** the lens: how wide its ring is */
const R = 3.65;
/** where a point of the lens is: `deg` clockwise from twelve o'clock, `r` units from its middle */
const at = (deg: number, r: number) => `${(11.5 + r * Math.sin(deg * Math.PI / 180)).toFixed(2)} ${(8.35 - r * Math.cos(deg * Math.PI / 180)).toFixed(2)}`;
/** the shutter: six blades, each a straight edge sliding in, turning a little as they meet. (First the blades, then their edges
 *  on top, each only from its own corner outwards: that is what makes them a pinwheel) */
const six = (cls: string, d: string) => Array.from({ length: 6 }, (_, i) => `<g transform="translate(11.5 8.35) rotate(${i * 60})"><path class="cam__blade${cls}" d="${d}"/></g>`).join('');
/** clear glass with the real sky behind it, the sky's colour on it at one to two o'clock, and the blades, which close over that */
const LENS = `<g class="cam__sky"><path class="cam__glint" d="M${at(20, 1.8)}A1.8 1.8 0 0 1 ${at(72, 1.8)}"/></g>` +
  `<clipPath id="cam-lens"><circle cx="11.5" cy="8.35" r="${R}"/></clipPath><g clip-path="url(#cam-lens)"><g class="cam__six">${six('', 'M-6 0H6V6H-6Z')}${six(' cam__blade--edge', 'M-.32 0H6')}</g></g>` +
  `<circle cx="11.5" cy="8.35" r="${R}"/>`;

const DRAWING = `<svg class="cam__svg" viewBox="0 0 20 13.6" aria-hidden="true" focusable="false">${SILVER}<path d="${BODY}"/><path d="${PRISM}"/>` +
  '<path class="cam__fine" d="M4.75 3.3V1.7H7.35V3.3M3 3.3V2.25H4.1V3.3M.95 3.3V2.75H2.3M15.95 3.3V2.1H18.6V3.3"/>' + // speed dial, shutter button, wind lever, rewind knob
  `<path class="cam__fine" d="M5.6 8.3V10.3"/><circle class="cam__fine" cx="5.6" cy="11" r=".4"/>${LENS}</svg>`; // (first the self-timer lever)

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const light = (c: RGB) => 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];

export function mountCamera(tagName: HTMLElement) {
  const slot = document.createElement('span');
  slot.className = 'cam-slot';
  slot.dataset.note = ''; // a tap here never closes the letter (note.ts lets [data-note] through)
  const cam = document.createElement('button');
  cam.type = 'button';
  cam.className = 'cam';
  cam.setAttribute('aria-label', 'a little camera: keep this sky');
  cam.innerHTML = DRAWING;
  slot.append(cam);
  tagName.after(slot);

  let sorryT = 0, night = -1, glint: RGB | null = null;
  let t: number[] = [], come: (() => void) | null = null;
  const later = (ms: number, fn: () => void) => t.push(window.setTimeout(fn, ms));
  const show = (on: boolean) => {
    cam.classList.toggle('is-in', on);
    cam.inert = !on;
  };
  const api = {
    el: cam, slot,
    /** what a press does (yoursky.ts) */
    take: () => { /* set by page.ts */ },
    /** the picture didn't work: the reflection stays away for a moment, then comes back; and a few quiet words under the name,
     *  that go by themselves */
    missed() {
      cam.querySelector('.cam__sky')?.animate([{ opacity: 1 }, { opacity: 0, offset: 0.12 }, { opacity: 0, offset: 0.7 }, { opacity: 1 }], { id: 'missed', duration: 5200, easing: 'ease' });
      let p = tagName.parentElement!.querySelector<HTMLElement>('.cam-sorry');
      if (!p) { p = document.createElement('span'); p.className = 'cam-sorry'; p.lang = 'en'; p.setAttribute('role', 'status'); slot.after(p); }
      const words = p;
      words.textContent = ''; words.classList.remove('is-in');
      clearTimeout(sorryT);
      sorryT = window.setTimeout(() => {
        words.textContent = "couldn't capture this sky. try again?";
        void words.offsetWidth; words.classList.add('is-in');
        sorryT = window.setTimeout(() => { words.classList.remove('is-in'); sorryT = window.setTimeout(() => { words.textContent = ''; }, 1600); }, 5000);
      }, 60);
    },
    /** the sky as it paints (sky.ts onSky): its colour low down, and at the top. Nothing is read back from the picture, and
     *  nothing is written unless it has really changed */
    sky(hor: RGB, top: RGB) {
      // its glow (camera.css): the whole of it on a dark sky, less on a light one. It goes by how light the top of the sky is,
      // behind the drawing itself, from one to the other without a step
      const n = Math.round(Math.min(1, Math.max(0, (66 - light(top)) / 26)) * 50) / 50;
      if (n !== night) { night = n; slot.style.setProperty('--cam-night', String(n)); }
      // the reflection: lifted until it can be seen, and a little white, as the sky itself is behind it
      const l = light(hor), k = l < 190 ? (190 - l) / (255 - l) : 0;
      const c = hor.map((v) => { const up = Math.round(v + (255 - v) * k); return Math.round(up + (255 - up) * 0.2); }) as RGB;
      if (glint && Math.max(...c.map((v, i) => Math.abs(v - glint![i]))) < 3) return;
      glint = c;
      slot.style.setProperty('--cam-hor', c.join(' '));
    },
    /** the press: shuts in 60 ms, stays shut 50, opens softly in 170: 280 ms in all */
    press() {
      cam.getAnimations({ subtree: true }).forEach((a) => a.id === 'press' && a.cancel());
      const go = (el: Element | null, frames: Keyframe[], o: KeyframeAnimationOptions) => el?.animate(frames, { id: 'press', ...o });
      if (reduced()) { go(cam.querySelector('.cam__svg'), [{ opacity: 1 }, { opacity: 0.55, offset: 0.3 }, { opacity: 1 }], { duration: 400, easing: 'ease' }); return; }
      const HOLE = 0.75; // on clear glass the hole is sky: just wide enough to be seen
      const D = 280, SHUT = 60 / D, OPEN = 110 / D, fast = 'cubic-bezier(.5,0,.9,.6)', soft = 'cubic-bezier(.2,.6,.3,1)';
      const pose = (a: Keyframe, b: Keyframe): Keyframe[] => [{ ...a, easing: fast }, { ...b, offset: SHUT }, { ...b, offset: OPEN, easing: soft }, a];
      cam.querySelectorAll('.cam__blade').forEach((b) => go(b, pose({ transform: `translateY(${R + 0.4}px)` }, { transform: `translateY(${HOLE}px)` }), { duration: D }));
      go(cam.querySelector('.cam__six'), pose({ transform: 'rotate(-38deg)' }, { transform: 'rotate(0deg)' }), { duration: D });
      go(cam.querySelector('.cam__sky'), pose({ opacity: 1 }, { opacity: 0 }), { duration: D });
    },
    /** no letter, or one already read: the camera from the first moment */
    ready() { show(true); },
    /** a letter waiting: its envelope takes the place */
    waiting(env: HTMLElement) { slot.prepend(env); show(false); },
    /** it was opened. The flap folds back and the first words come (1.25 s, note.ts) before anything here moves:
     *  the envelope goes 1.5–2.5 s, the camera comes 2–3.6 s */
    opened(env: HTMLElement) {
      slot.classList.add('is-swap');
      const gone = () => {
        const had = document.activeElement === env;
        env.inert = true;
        show(true);
        if (had) cam.focus({ preventScroll: true });
      };
      if (reduced()) { slot.classList.add('is-going'); gone(); return; }
      come = gone;
      later(1500, () => slot.classList.add('is-going'));
      later(2000, gone);
    },
    /** closed before the change was over: the envelope never settles half open */
    closed() {
      if (cam.classList.contains('is-in')) return;
      t.forEach(clearTimeout); t = [];
      slot.classList.add('is-going');
      if (come) later(600, come);
    },
  };
  // the tap is the camera's alone: nothing open anywhere else on the page (mission log, weather, a star's words) hears of it
  cam.addEventListener('click', (e) => { e.stopPropagation(); api.take(); });
  return api;
}
export type Camera = ReturnType<typeof mountCamera>;
