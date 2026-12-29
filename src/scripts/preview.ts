/**
 * A Little Sky to Keep: the picture just taken, before anyone decides to keep it.
 *
 * The page melts away, the sky behind goes on moving and dims a little, and the picture stands still in front of it.
 * A computer: `keep this sky?` downloads the very same file. A phone or tablet: press and hold the picture, the way
 * the device itself keeps pictures. A tap (or click) outside the picture, or Escape, goes back to the sky.
 * Nothing says "saved": no browser tells a page whether it was.
 */
import { toneOf } from './burn';
import { dress, undress } from './film';
import { nextFrame } from './roll';

/** a picture on its way: what is seen at once, and the file as soon as it's ready */
export interface Print { copy: HTMLCanvasElement; file: Promise<Blob>; name: () => string; alt: string }

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
/** phones and tablets, an iPad with a mouse too: holding the picture (or a right click) is the way into Photos there; a
 *  download would only reach Files */
const holds = () => /iPhone|iPad|iPod|Android/.test(navigator.userAgent) || (/Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1);

/** `ui`: what isn't sky and steps aside meanwhile; its state is left alone. `home`: where the focus goes back to (the camera) */
export function mountPreview(ui: () => HTMLElement[], home: () => HTMLElement | null) {
  let turn = 0;
  const fade = (el: HTMLElement, to: 0 | 1, ms: number) => { el.style.transition = `opacity ${ms}ms cubic-bezier(0.45, 0, 0.55, 1)`; el.style.opacity = String(to); };
  const veil = (on: boolean) => {
    const mine = ++turn, ms = reduced() ? 1 : on ? 600 : 900;
    ui().forEach((el) => { if (on) { el.classList.add('is-veiled'); void el.offsetWidth; } fade(el, on ? 0 : 1, ms); });
    if (!on) window.setTimeout(() => { if (mine === turn) ui().forEach((el) => { el.classList.remove('is-veiled'); el.style.transition = el.style.opacity = ''; }); }, ms + 50);
  };

  return {
    /** resolves when it's put away; rejects when the file couldn't be made (the picture is put away first) */
    show(p: Print) {
      return new Promise<void>((done, fail) => {
        const hold = holds();
        const v = document.createElement('dialog');
        v.className = 'print'; v.lang = 'en'; v.tabIndex = -1;
        v.dataset.note = ''; // a letter being read stays open too (note.ts lets [data-note] through)
        v.dataset.keep = hold ? 'hold' : 'button';
        v.setAttribute('aria-label', p.alt);
        v.innerHTML = `<div class="print__all"><div class="print__sky"><div class="print__pic"></div></div>${hold
          ? '<p class="print__say">hold to keep this sky.</p>'
          : '<button type="button" class="print__say print__keep"><span>keep this sky?</span></button>'}</div><button type="button" class="print__back">back to the sky</button>`;
        const sky = v.querySelector<HTMLElement>('.print__sky')!, pic = v.querySelector<HTMLElement>('.print__pic')!, keep = v.querySelector<HTMLButtonElement>('.print__keep');
        const openedAt = performance.now();
        let url = '', out = false, used = false, quietTill = openedAt + 600, startedOut = false, heldAt = 0;

        // the copy itself first, so nobody waits for the file; then the real picture takes its place, pixel for pixel
        const ar = p.copy.width / p.copy.height;
        p.copy.className = 'print__img'; p.copy.setAttribute('role', 'img'); p.copy.setAttribute('aria-label', p.alt);
        v.style.setProperty('--ar', String(ar));
        pic.append(p.copy);
        // the film. Whatever goes wrong with it, there is still the picture by itself
        const tone = toneOf(p.copy), { frame, giveBack } = nextFrame();
        const lay = () => { try { dress(v, sky, ar, frame, tone); } catch { undress(v, sky); } };
        p.file.catch(giveBack);
        const img = new Image();
        img.className = 'print__img'; img.alt = p.alt; img.decoding = 'sync';
        const filed = p.file.then((blob) => { if (!out) img.src = url = URL.createObjectURL(blob); });
        const ready = filed.then(async () => {
          if (out) return;
          await img.decode().catch(() => { /* it draws itself when it can */ });
          // (never while the picture is still coming up: changing places would cost that a frame or two)
          const left = openedAt + (reduced() ? 0 : 530) - performance.now();
          if (left > 0) await new Promise((r) => window.setTimeout(r, left));
          if (out) return;
          p.copy.before(img);
          // (one more frame with both, so there is never a moment without a picture)
          requestAnimationFrame(() => requestAnimationFrame(() => { p.copy.remove(); p.copy.width = p.copy.height = 0; }));
        });
        ready.catch((e) => { fail(e); away(); });

        let turning = 0;
        const resized = () => { cancelAnimationFrame(turning); turning = requestAnimationFrame(() => { if (!out) lay(); }); };
        const away = () => {
          if (out) return;
          out = true;
          window.removeEventListener('keydown', key, true); window.removeEventListener('resize', resized);
          document.removeEventListener('visibilitychange', rest); window.removeEventListener('focus', rest);
          v.classList.add('is-out');
          veil(false);
          window.setTimeout(() => {
            if (v.open) v.close();
            // (the image is emptied while it's still in the page: afterwards Chrome would hold on to it, and through it to all of this)
            img.removeAttribute('src'); undress(v, sky); v.remove(); p.copy.width = p.copy.height = 0;
            home()?.focus({ preventScroll: true });
            // (a download or the device's own menu may still be reading it)
            if (url) window.setTimeout(() => URL.revokeObjectURL(url), used ? 40000 : 0);
          }, reduced() ? 60 : 480);
          done();
        };

        keep?.addEventListener('click', () => {
          void filed.then(() => {
            if (!url || out) return;
            const a = document.createElement('a');
            a.href = url; a.download = p.name();
            a.click(); // (never part of the page: nothing on it hears a click)
            used = true;
          }, () => { /* said already */ });
        });
        v.querySelector('.print__back')!.addEventListener('click', away);

        // ── putting it away: one whole tap that began and ended outside, and never the one that closes the device's own menu
        // (where it's held, the picture reaches down under the words as wide as the film, unseen, so that holding the words keeps it
        // too. But beside them it looks empty: a short tap there puts it away like anywhere else; a long one is still a hold)
        const beside = (e: MouseEvent) => {
          if (!hold) return false;
          const w = v.querySelector('.print__say')!.getBoundingClientRect();
          return e.clientY > sky.getBoundingClientRect().bottom + 1 && (e.clientX < w.left || e.clientX > w.right);
        };
        const outside = (e: MouseEvent) => beside(e) || !(e.target as Element).closest('.print__sky, .print__say, .print__back');
        const rest = () => { quietTill = Math.max(quietTill, performance.now() + 500); };
        v.addEventListener('pointerdown', (e) => {
          startedOut = outside(e) && e.isPrimary && e.button === 0;
          heldAt = (e.target as Element).closest('.print__sky') ? performance.now() : 0;
        });
        const lifted = () => { if (heldAt && performance.now() - heldAt > 380) { used = true; rest(); } heldAt = 0; };
        v.addEventListener('pointerup', lifted); v.addEventListener('pointercancel', lifted);
        v.addEventListener('contextmenu', () => { used = true; rest(); });
        v.addEventListener('click', (e) => { if (startedOut && outside(e) && performance.now() > quietTill) away(); });
        document.addEventListener('visibilitychange', rest); window.addEventListener('focus', rest);
        // nothing done here reaches the sky or the page behind
        for (const t of ['click', 'pointerdown', 'pointerup', 'pointermove', 'pointercancel', 'mousedown', 'touchstart', 'touchmove', 'touchend', 'dblclick'])
          v.addEventListener(t, (e) => e.stopPropagation(), { passive: true });
        const key = (e: KeyboardEvent) => {
          e.stopImmediatePropagation();
          if (e.key === 'Escape') { e.preventDefault(); away(); }
        };
        window.addEventListener('keydown', key, true);
        v.addEventListener('cancel', (e) => { e.preventDefault(); away(); }); // (Android's back, a screen reader's own way out)
        v.addEventListener('close', away);

        document.body.append(v);
        if (v.showModal) v.showModal(); else v.setAttribute('open', '');
        v.focus({ preventScroll: true });
        lay();
        window.addEventListener('resize', resized);
        void v.offsetWidth;
        v.classList.add('is-in');
        veil(true);
      });
    },
  };
}
