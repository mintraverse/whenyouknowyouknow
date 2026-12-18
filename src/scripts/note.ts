/**
 * A Little Note: a small envelope beside the name, holding one note for a special day.
 *
 *   unread  sealed with a pale peach heart, floating 3–4 px in place, a slow breathing glow, now and then a sparkle
 *   open    the flap folds back where it is, a few peach motes drift out and fade, then the note comes up in the
 *           sky like a star's whisper (same light, same fade), signed small underneath. It stays until closed:
 *           a tap anywhere else, the envelope again, or Escape
 *   read    a little open, a paper edge just showing, the heart kept; still, no glow. Tap to read again
 *
 * No note (or outside its start/end days): nothing is added to the page at all.
 */
import type { Note } from '../data/note';

const READ_KEY = 'wykyk.note.read'; // the id of the last note opened on this device

export type NoteHooks = {
  /** the note is about to come up: quiet every other voice in the sky */
  onOpen: () => void;
  /** the note has gone (its fade has started) */
  onClose: () => void;
  /** 0 where white reads on its own … 1 on the palest sky, for the box (CSS px) */
  need: (x: number, y: number, w: number, h: number) => number;
};

/** the hand-drawn heart, one pen line (filled peach where it's used) */
const PEN_HEART = 'M6.1 10.3C4.3 8.8 1.5 6.8 1.35 4.2 1.25 2.35 2.6 1.2 3.95 1.3 5.05 1.4 5.75 2.35 6.05 3.45 6.45 2.25 7.35 1.2 8.65 1.3 10.15 1.45 11.05 2.75 10.7 4.35 10.25 6.65 7.85 8.55 5.85 10.55';
const penHeart = (cls: string) => {
  const h = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  h.setAttribute('class', cls);
  h.setAttribute('viewBox', '0 0 12 11.5');
  h.setAttribute('aria-hidden', 'true');
  h.innerHTML = `<path d="${PEN_HEART}"/>`;
  return h;
};

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** 'YYYY-MM-DD' in the visitor's own calendar */
const ymd = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const isNoteActive = (n: Note | null): n is Note => {
  if (!n || !n.id || !n.lines.length) return false;
  const t = ymd();
  if (n.start && t < n.start) return false;
  if (n.end && t > n.end) return false;
  return true;
};

export const readId = () => {
  try { return localStorage.getItem(READ_KEY); } catch { return null; }
};
export const setReadId = (id: string | null) => {
  try { id ? localStorage.setItem(READ_KEY, id) : localStorage.removeItem(READ_KEY); } catch { /* private mode: just this visit */ }
};

// the envelope, drawn by hand in thin lines: a body that isn't quite square, the flap meeting a little below the
// middle, the paper inside (only its top edge ever shows), a peach heart sealing the flap, and a tiny sparkle
const HEART = 'M10 11.5C7.83 10.15 6.93 8.8 7.52 7.83 8.12 6.93 9.33 7 10 8.05 10.67 7 11.88 6.93 12.48 7.83 13.08 8.8 12.17 10.15 10 11.5Z';
const ENVELOPE = `
<svg class="env__svg" viewBox="0 -4 20 18" aria-hidden="true" focusable="false">
  <defs>
    <mask id="env-behind-paper" maskUnits="userSpaceOnUse" x="0" y="-4" width="20" height="18">
      <rect x="0" y="-4" width="20" height="18" fill="#fff"/>
      <rect class="env__paper-shade" x="5.3" y="2.1" width="9.4" height="1.3" fill="#000"/>
    </mask>
  </defs>
  <path class="env__paper" d="M5.6 3.45 5.55 2.35Q10 2.15 14.45 2.4L14.4 3.45"/>
  <path class="env__body" d="M4 3.4Q10 3.05 16 3.38Q17.9 3.4 17.92 5.3Q18.05 8.3 17.86 11.3Q17.8 13.15 15.95 13.18Q10 13.55 4.05 13.22Q2.2 13.2 2.14 11.35Q1.95 8.3 2.12 5.3Q2.15 3.45 4 3.4Z"/>
  <path class="env__fold" d="M3.6 12.4Q5.6 10.6 7.6 9.1M16.4 12.35Q14.4 10.55 12.45 9.05"/>
  <g mask="url(#env-behind-paper)"><path class="env__flap" d="M2.9 4.15Q6.3 6.75 10 8.95 13.75 6.7 17.1 4.1"/></g>
  <path class="env__heart" d="${HEART}"/>
  <path class="env__spark" d="M18.6 -2.6Q18.85 -1.45 20 -1.2 18.85 -.95 18.6 .2 18.35 -.95 17.2 -1.2 18.35 -1.45 18.6 -2.6Z"/>
</svg>`;

export function mountNote(n: Note, tagName: HTMLElement, room: HTMLElement, hooks: NoteHooks) {
  // the envelope sits right after the name, on the same line
  const env = document.createElement('button');
  env.type = 'button';
  env.className = 'env';
  env.dataset.note = '';
  env.setAttribute('aria-controls', 'little-note');
  env.setAttribute('aria-expanded', 'false');
  env.innerHTML = ENVELOPE;
  tagName.after(env);

  // the note itself: words in the sky, no paper, no box
  const box = document.createElement('div');
  box.className = 'note';
  box.id = 'little-note';
  box.setAttribute('aria-live', 'polite');
  box.hidden = true;
  const inner = document.createElement('div');
  inner.className = 'note__in';
  for (const text of n.lines) {
    const p = document.createElement('p');
    if (!text.trim()) {
      p.className = 'note__gap';
      p.setAttribute('aria-hidden', 'true');
    } else {
      p.className = 'note__line';
      // a ♡ / ♥ in the note becomes the same full peach heart as the one by the signature
      text.split(/([♡♥])/).forEach((part) => {
        if (part === '♡' || part === '♥') {
          const label = document.createElement('span');
          label.className = 'visually-hidden';
          label.textContent = '♡';
          p.append(penHeart('note__heart'), label);
        } else if (part) p.append(part);
      });
      p.lang = /^[\x00-\x7f]*$/.test(text) ? 'en' : 'th';
    }
    inner.append(p);
  }
  box.append(inner);
  room.append(box);

  // while it's read, a small peach heart sits beside the signature at the bottom (absolutely placed: nothing moves)
  const sigBtn = document.querySelector<HTMLElement>('[data-sig-words]');
  // Caveat has no heart of its own: this one is drawn like its letters, one pen line, the same weight and lean
  const sigHeart = penHeart('sig-heart');
  sigBtn?.append(sigHeart);

  const whisper = document.querySelector<HTMLElement>('[data-whisper]');
  const tag = tagName.closest<HTMLElement>('[data-tag]');

  /** under the name, leaning towards the envelope, as if it unfolded from there */
  const place = () => {
    const W = window.innerWidth;
    const edge = Math.max(16, Math.min(32, W * 0.035));
    const nr = tagName.getBoundingClientRect(), er = env.getBoundingClientRect();
    const tr = (tag ?? tagName).getBoundingClientRect();
    box.style.maxWidth = `${Math.min(W - 2 * edge, 400)}px`;
    const w = box.offsetWidth;
    const ex = er.left + er.width / 2;
    const cx = (nr.left + nr.width / 2) * 0.45 + ex * 0.55;
    const left = Math.min(Math.max(cx - w / 2, edge), W - edge - w);
    box.style.left = `${left.toFixed(1)}px`;
    box.style.top = `${(tr.bottom + 18).toFixed(1)}px`;
    // it opens out of the envelope: grows from the point right under it
    box.style.setProperty('--origin', `${(ex - left).toFixed(1)}px 0px`);
  };
  /** the day's words stay, a little dimmer; only if the note would sit on them do they step right back */
  const dim = () => {
    if (!whisper) return;
    const a = box.getBoundingClientRect();
    const lines = Array.from(whisper.querySelectorAll('.line')).map((l) => l.getBoundingClientRect()).filter((r) => r.width);
    const hit = lines.some((b) => a.left < b.right && a.right > b.left && a.top < b.bottom + 8 && a.bottom + 8 > b.top);
    room.classList.toggle('is-note-over', hit);
  };

  let open = false;
  let t: number[] = [];
  let needT = 0;
  const later = (ms: number, fn: () => void) => t.push(window.setTimeout(fn, ms));
  const clear = () => { t.forEach(clearTimeout); t = []; };

  const label = () =>
    env.setAttribute('aria-label', env.classList.contains('is-read') ? 'a little note, opened. tap to read again' : 'a little note for you');
  const setState = (state: 'unread' | 'read') => {
    env.classList.toggle('is-read', state === 'read');
    env.classList.toggle('is-unread', state === 'unread');
    label();
  };
  setState(readId() === n.id ? 'read' : 'unread');

  // white words on a pale sky need their soft dusty-blue edge; on a night sky only a faint warm glow
  const paintNeed = () => {
    const r = inner.getBoundingClientRect();
    if (r.width) box.style.setProperty('--note-need', hooks.need(r.left, r.top, r.width, r.height).toFixed(2));
    dim();
  };
  window.addEventListener('resize', () => { if (open) { place(); paintNeed(); } });
  // the Thai lines are in Sriracha, loaded only when first used: fetch it now, and place again once any font arrives,
  // so the note is measured in its own letters (not the fallback's)
  const thai = { mali: "300 18px 'Mali'", itim: "18px 'Itim'" }[document.documentElement.dataset.noteFont ?? ''] ?? "18px 'Sriracha'";
  document.fonts?.load(thai, n.lines.join('')).catch(() => {});
  document.fonts?.addEventListener('loadingdone', () => { if (open) place(); });

  // a few peach motes drift out of the envelope and fade
  const motes = () => {
    if (reduced()) return;
    const r = env.getBoundingClientRect();
    const x0 = r.left + r.width / 2, y0 = r.top + r.height * 0.42;
    for (let i = 0; i < 7; i++) {
      const m = document.createElement('span');
      m.className = 'note-mote';
      const s = 1.6 + Math.random() * 1.8;
      m.style.width = m.style.height = `${s.toFixed(1)}px`;
      room.append(m);
      const ang = -Math.PI / 2 + (Math.random() - 0.35) * 1.9; // mostly up, leaning a little towards the sky's middle
      const dist = 16 + Math.random() * 26;
      const dx = Math.cos(ang) * dist + 6, dy = Math.sin(ang) * dist * 0.8 + 10 + Math.random() * 10;
      const a = m.animate(
        [
          { transform: `translate(${x0}px, ${y0}px) scale(.4)`, opacity: 0 },
          { transform: `translate(${x0 + dx * 0.35}px, ${y0 + dy * 0.2 - 6}px) scale(1)`, opacity: 0.95, offset: 0.25 },
          { transform: `translate(${x0 + dx}px, ${y0 + dy}px) scale(.7)`, opacity: 0 },
        ],
        { duration: 1500 + Math.random() * 900, delay: 120 + i * 70 + Math.random() * 80, easing: 'cubic-bezier(.33,1,.68,1)', fill: 'both' },
      );
      a.onfinish = a.oncancel = () => m.remove();
    }
  };

  function openNote() {
    if (open) return;
    open = true;
    clear();
    hooks.onOpen();
    setReadId(n.id);
    env.setAttribute('aria-expanded', 'true');
    env.classList.remove('is-unread', 'is-read');
    env.classList.add('is-open');
    box.hidden = false;
    box.classList.remove('is-in', 'is-quick');
    place();
    void box.offsetWidth;
    room.classList.add('is-note-reading');
    paintNeed();
    needT = window.setInterval(paintNeed, 4000); // the sky keeps moving while it's read
    const q = reduced();
    if (!q) later(450, motes); // once the flap is back
    later(q ? 0 : 1250, () => box.classList.add('is-in')); // then the words come out of the light
  }

  function closeNote(quick = false) {
    if (!open) return;
    open = false;
    clear();
    clearInterval(needT);
    env.setAttribute('aria-expanded', 'false');
    env.classList.remove('is-open');
    setState('read');
    box.classList.toggle('is-quick', quick);
    box.classList.remove('is-in');
    room.classList.remove('is-note-reading', 'is-note-over');
    later(quick ? 600 : 2300, () => { box.hidden = true; });
    hooks.onClose();
  }

  env.addEventListener('click', () => (open ? closeNote() : openNote()));
  // a tap anywhere else closes it. A tap on empty sky does only that (no shooting star caught, no log closed by
  // the same tap); a tap on a star, the moon or the name closes it and lets that speak
  document.addEventListener(
    'click',
    (e) => {
      if (!open) return;
      const el = e.target as Element;
      if (el.closest('[data-note], .note__in')) return;
      const busy = !!el.closest('button, a, input, label');
      closeNote(busy);
      if (!busy) e.stopImmediatePropagation();
    },
    true,
  );
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && open) {
      closeNote();
      env.focus({ preventScroll: true });
    }
  });

  return { isOpen: () => open, close: closeNote };
}
