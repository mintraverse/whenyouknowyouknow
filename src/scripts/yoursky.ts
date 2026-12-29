/**
 * A Little Sky to Keep: one press, one sky.
 *
 * The whole sky is one canvas (sky.ts), and what it shows at this moment is still in it: it is copied as it is, pixel for
 * pixel, inside the press itself, before the shutter moves. Nothing is drawn again, chosen again or hidden on the screen.
 * Only a few lights in the sky are not on that canvas but small elements above it, so they can be tapped: the hidden stars,
 * the sparkles on the clouds, the star on the little tree, the full moon. They are painted onto the copy as they are right
 * then: where they are, how bright, at which point of their breathing. (The same list is what "just the sky." keeps.)
 *
 * Everything stays on this device: no upload, no history, nothing stored, nothing written into the file but the picture.
 */

type RGBA = string;
interface Shadow { c: RGBA; x: number; y: number; blur: number }

/** something small, painted by itself first and then laid down with one opacity, the way the page does it */
function group(g: CanvasRenderingContext2D, cx: number, cy: number, half: number, a: number, paint: (t: CanvasRenderingContext2D, x: number, y: number) => void) {
  if (a < 0.004) return;
  const x0 = Math.floor(cx - half), y0 = Math.floor(cy - half), c = document.createElement('canvas');
  c.width = c.height = Math.ceil(half * 2) + 1;
  const t = c.getContext('2d');
  if (t) { paint(t, cx - x0, cy - y0); g.save(); g.globalAlpha = Math.min(1, a); g.drawImage(c, x0, y0); g.restore(); }
  c.width = c.height = 0;
}
/** "rgba(…) 0px 0px 4px 0px, …" or "drop-shadow(rgba(…) 0px 0px 3px)" */
const shadows = (css: string): Shadow[] =>
  [...css.matchAll(/(rgba?\([^)]*\))\s+(-?[\d.]+)px\s+(-?[\d.]+)px\s+([\d.]+)px/g)].map((m) => ({ c: m[1], x: +m[2], y: +m[3], blur: +m[4] }));
/** a shape's shadows alone (the shape itself is drawn far outside), then the shape */
function lit(t: CanvasRenderingContext2D, list: Shadow[], k: number, fill: string, shape: (dx: number) => Path2D) {
  const away = 4000;
  t.fillStyle = '#000';
  for (const s of list) { t.shadowColor = s.c; t.shadowBlur = s.blur * k; t.shadowOffsetX = away + s.x * k; t.shadowOffsetY = s.y * k; t.fill(shape(-away)); }
  t.shadowColor = 'transparent';
  t.fillStyle = fill;
  t.fill(shape(0));
}
/** CSS ease-in-out, cubic-bezier(.42, 0, .58, 1): how far along at x */
function ease(x: number) {
  let a = 0, b = 1, t = x;
  for (let i = 0; i < 24; i++) { t = (a + b) / 2; if (3 * t * (1 - t) * (1 - t) * 0.42 + 3 * t * t * (1 - t) * 0.58 + t ** 3 < x) a = t; else b = t; }
  return t * t * (3 - 2 * t);
}
/** how far a wonder's halo has breathed (base.css `breathe`). Safari doesn't tell the style of a moving ::before (its opacity and
 *  transform come back empty), so it's worked out from the animation's own clock and keyframes, the same way in every browser */
function breath(el: HTMLElement, halo: CSSStyleDeclaration) {
  const fx = el.getAnimations?.({ subtree: true }).map((a) => a.effect as KeyframeEffect).find((e) => e?.pseudoElement === '::before' && e.target === el);
  const p = fx?.getComputedTiming().progress, ks = fx?.getKeyframes() ?? [];
  const i = p == null ? -1 : ks.findIndex((q, n) => n > 0 && p <= q.computedOffset);
  if (i > 0) {
    const a = ks[i - 1], b = ks[i], q = ease((p! - a.computedOffset) / (b.computedOffset - a.computedOffset || 1));
    const mix = (of: (f: ComputedKeyframe) => number) => of(a) + (of(b) - of(a)) * q;
    return { o: mix((f) => Number(f.opacity)), s: mix((f) => parseFloat(String(f.transform).replace('scale(', '')) || 1) };
  }
  return { o: +halo.opacity || 0, s: /matrix/.test(halo.transform) ? new DOMMatrixReadOnly(halo.transform).a : 1 };
}

/** the stops of a computed radial-gradient, on a circle of this radius */
function glow(t: CanvasRenderingContext2D, css: string, x: number, y: number, r: number) {
  const stops = [...css.matchAll(/(rgba?\([^)]*\))(?:\s+([\d.]+)%)?/g)];
  if (stops.length < 2) return;
  const gr = t.createRadialGradient(x, y, 0, x, y, r);
  stops.forEach((m, i) => gr.addColorStop(m[2] ? Math.min(1, +m[2] / 100) : i ? 1 : 0, m[1]));
  t.fillStyle = gr;
}
const disc = (x: number, y: number, r: number) => { const p = new Path2D(); p.arc(x, y, r, 0, Math.PI * 2); return p; };

function paintLight(g: CanvasRenderingContext2D, el: HTMLElement, k: number, ox: number, oy: number) {
  const own = getComputedStyle(el), seen = +own.opacity;
  if (seen < 0.004 || own.visibility === 'hidden' || own.display === 'none') return;
  const box = (e: Element) => { const r = e.getBoundingClientRect(); return { x: (r.left + r.width / 2 - ox) * k, y: (r.top + r.height / 2 - oy) * k, w: r.width * k }; };
  const at = box(el);
  const face = el.querySelector('canvas');
  if (face) { // the full moon: its light first, then its face
    const D = box(face).w;
    // (the browser lays the moon down on whole pixels, so the picture does too: Safari on the screen's own, Chrome on CSS ones)
    const step = navigator.vendor.startsWith('Apple') ? 1 : k, whole = (v: number) => Math.round(v / step) * step;
    group(g, whole(at.x), whole(at.y), D * 5 + 2, seen, (t, x, y) => {
      const light = el.querySelector('.moon__light');
      if (light) group(t, x, y, D * 5 + 1, +getComputedStyle(light).opacity, (u, ux, uy) => {
        for (const s of light.children) {
          const r = box(s).w / 2;
          glow(u, getComputedStyle(s).backgroundImage, ux, uy, r);
          u.fill(disc(ux, uy, r));
        }
      });
      t.imageSmoothingQuality = 'high';
      if ('filter' in t) t.filter = `blur(${0.25 * k}px)`;
      t.drawImage(face, x - D / 2, y - D / 2, D, D);
    });
    return;
  }
  group(g, at.x, at.y, 36 * k, seen, (t, x, y) => {
    const halo = getComputedStyle(el, '::before'), { o, s } = breath(el, halo);
    group(t, x, y, 20 * k, o, (u, ux, uy) => {
      glow(u, halo.backgroundImage, ux, uy, 10 * Math.SQRT2 * s * k); // (a gradient reaches the corners of its box)
      u.fill(disc(ux, uy, 10 * s * k));
    });
    const svg = el.querySelector('svg'), it = svg ?? el.querySelector('span');
    if (!it) return;
    const css = getComputedStyle(it), b = box(it), px = x + b.x - at.x, py = y + b.y - at.y;
    group(t, px, py, 32 * k, +css.opacity, (u, ux, uy) => {
      if (!svg) { lit(u, shadows(css.boxShadow), b.w / 2.6, css.backgroundColor, (dx) => disc(ux + dx, uy, b.w / 2)); return; }
      const d = new Path2D(svg.querySelector('path')!.getAttribute('d')!), z = b.w / 24;
      // (a drop-shadow's length is the spread of its blur; a canvas shadow counts twice that)
      lit(u, shadows(css.filter).map((q) => ({ ...q, blur: q.blur * 2 })), b.w / 10, css.fill, (dx) => { const p = new Path2D(); p.addPath(d, new DOMMatrix([z, 0, 0, z, ux + dx - b.w / 2, uy - b.w / 2])); return p; });
    });
  });
}

/** a little drawing (the New Year fireworks), shape by shape, just as far as each has opened. Only the drawing: not the words
 *  beside it, though it fades as they do */
function paintDrawing(g: CanvasRenderingContext2D, svg: SVGSVGElement, k: number, ox: number, oy: number) {
  let a = 1;
  for (let e: Element | null = svg; e && !e.matches('[data-page]'); e = e.parentElement) {
    const c = getComputedStyle(e);
    if (c.visibility === 'hidden' || c.display === 'none') return;
    a *= +c.opacity;
  }
  const r = svg.getBoundingClientRect(), box = svg.viewBox.baseVal, z = (r.width * k) / box.width;
  if (a < 0.004 || !z) return;
  const x0 = (r.left - ox) * k, y0 = (r.top - oy) * k, W = Math.ceil(r.width * k) + 2, H = Math.ceil(r.height * k) + 2;
  const X = Math.floor(x0), Y = Math.floor(y0), home = svg.getScreenCTM()!.inverse();
  const layer = (t: CanvasRenderingContext2D, o: number, paint: (u: CanvasRenderingContext2D) => void) => {
    if (o < 0.004) return;
    if (o > 0.999) { paint(t); return; }
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const u = c.getContext('2d');
    if (u) { paint(u); t.save(); t.setTransform(1, 0, 0, 1, 0, 0); t.globalAlpha = o; t.drawImage(c, 0, 0); t.restore(); }
    c.width = c.height = 0;
  };
  const draw = (t: CanvasRenderingContext2D, el: SVGGraphicsElement) => {
    if (el.nodeName === 'defs') return;
    const css = getComputedStyle(el);
    layer(t, +css.opacity, (u) => {
      if (el.nodeName === 'g') { for (const c of el.children) draw(u, c as SVGGraphicsElement); return; }
      const m = home.multiply(el.getScreenCTM()!);
      u.setTransform(new DOMMatrix([z, 0, 0, z, x0 - X - box.x * z, y0 - Y - box.y * z]).multiply(new DOMMatrix([m.a, m.b, m.c, m.d, m.e, m.f])));
      const p = new Path2D(el.getAttribute('d') ?? undefined), n = (q: string) => Number(el.getAttribute(q));
      if (el.nodeName === 'circle') p.arc(n('cx'), n('cy'), n('r'), 0, Math.PI * 2);
      const id = /url\(["']?#([^"')]+)/.exec(css.fill)?.[1];
      if (id) {
        const gr = u.createRadialGradient(n('cx'), n('cy'), 0, n('cx'), n('cy'), n('r'));
        for (const s of svg.querySelectorAll(`#${id} stop`)) {
          const c = getComputedStyle(s), rgb = /[\d.]+[, ]+[\d.]+[, ]+[\d.]+/.exec(c.stopColor)?.[0] ?? '255, 255, 255';
          gr.addColorStop(Number(s.getAttribute('offset')), `rgba(${rgb.split(/[, ]+/).join(',')},${c.stopOpacity})`);
        }
        u.fillStyle = gr; u.fill(p);
      } else if (css.fill !== 'none') { u.fillStyle = css.fill; u.fill(p); }
      if (css.stroke !== 'none') { u.strokeStyle = css.stroke; u.lineWidth = parseFloat(css.strokeWidth); u.lineCap = css.strokeLinecap as CanvasLineCap; u.stroke(p); }
    });
  };
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const t = c.getContext('2d');
  if (t) { for (const e of svg.children) draw(t, e as SVGGraphicsElement); g.save(); g.globalAlpha = Math.min(1, a); g.drawImage(c, X, Y); g.restore(); }
  c.width = c.height = 0;
}

/** a painted sky is solid everywhere, however dark the night; a canvas the browser has emptied is see-through. (Only that is asked,
 *  never how light it is.) If it can't be asked, it is taken for a sky */
function empty(sky: HTMLCanvasElement) {
  try {
    const c = document.createElement('canvas'); c.width = c.height = 4;
    const g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(sky, 0, 0, 4, 4);
    const d = g.getImageData(0, 0, 4, 4).data; c.width = c.height = 0;
    for (let i = 3; i < d.length; i += 4) if (d[i] < 250) return true;
  } catch { /* a sky, then */ }
  return false;
}

/** the sky as it is on the screen now: the canvas's own size (what was really painted, nothing enlarged) */
function copySky(sky: HTMLCanvasElement, lights: HTMLElement[], drawings: SVGSVGElement[] = []) {
  const c = document.createElement('canvas');
  c.width = sky.width; c.height = sky.height;
  const g = c.getContext('2d', { alpha: false });
  if (!g || !c.width || !c.height) throw new Error('no room for a picture');
  g.drawImage(sky, 0, 0);
  const r = sky.getBoundingClientRect(), k = sky.width / r.width;
  for (const el of lights) { try { paintLight(g, el, k, r.left, r.top); } catch { /* the sky without this one light */ } }
  for (const el of drawings) { try { paintDrawing(g, el, k, r.left, r.top); } catch { /* the sky without it */ } }
  return c;
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const two = (n: number) => String(n).padStart(2, '0');
const clockOf = (hour: number) => { const m = Math.floor(hour * 60 + 0.01) % 1440; return `${two(Math.floor(m / 60))}:${two(m % 60)}`; };
const taken = new Map<string, number>(); // names of the pictures kept since the page was opened; the browser itself numbers older ones
function nameOf(day: Date, hour: number) {
  const m = Math.floor(hour * 60 + 0.01) % 1440;
  const name = `your-sky-${day.getFullYear()}-${two(day.getMonth() + 1)}-${two(day.getDate())}-${two(Math.floor(m / 60))}${two(m % 60)}`;
  const n = (taken.get(name) ?? 0) + 1;
  taken.set(name, n);
  return `${name}${n > 1 ? `-${n}` : ''}.png`;
}

const pngHere = (c: HTMLCanvasElement) => new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('no picture'))), 'image/png'));

/** The PNG is made in a worker, so the sky keeps moving meanwhile (Chrome packs a canvas on the page's own thread, a slice at a
 *  time). The worker lives for one picture. Where there is no such worker, or it fails, the canvas makes the PNG itself */
const WORK = `onmessage=async e=>{try{const b=e.data,c=new OffscreenCanvas(b.width,b.height);c.getContext('2d',{alpha:false}).drawImage(b,0,0);b.close();postMessage(await c.convertToBlob({type:'image/png'}))}catch(x){postMessage(null)}}`;
async function png(c: HTMLCanvasElement): Promise<Blob> {
  if ('OffscreenCanvas' in window && 'createImageBitmap' in window) {
    let w: Worker | null = null, url = '', t = 0;
    try {
      const bitmap = await createImageBitmap(c);
      w = new Worker(url = URL.createObjectURL(new Blob([WORK], { type: 'text/javascript' })));
      const blob = await new Promise<Blob | null>((ok) => {
        w!.onmessage = (e) => ok(e.data); w!.onerror = () => ok(null);
        t = window.setTimeout(() => ok(null), 8000); // (nobody waits: the copy is on the screen already)
        w!.postMessage(bitmap, [bitmap]);
      });
      if (blob?.size) return blob;
    } catch { /* the canvas itself, then */ } finally { clearTimeout(t); w?.terminate(); if (url) URL.revokeObjectURL(url); }
  }
  return pngHere(c);
}

// ───────── the press ─────────
interface Darkroom {
  sky: HTMLCanvasElement;
  /** is there a whole sky on it? (sky.ts skyDrawn) */
  ready: () => boolean;
  lights: () => HTMLElement[];
  /** drawings on the page that belong to the sky: the New Year fireworks */
  drawings: () => SVGSVGElement[];
  /** the day and the hour the sky is showing */
  when: () => { day: Date; hour: number };
  /** the shutter: it moves once the frame is taken */
  shutter: () => void;
  /** the picture just taken, until it is put away */
  show: (p: { copy: HTMLCanvasElement; file: Promise<Blob>; name: () => string; alt: string }) => Promise<void>;
  /** it didn't work */
  failed: () => void;
}
export function mountDarkroom(d: Darkroom) {
  let busy = false;
  return {
    async take() {
      // no sky yet, no picture: nothing moves, nothing is counted, and nothing is kept for later. The next press is a new one
      if (busy || !d.ready()) return;
      busy = true;
      let copy: HTMLCanvasElement | null = null;
      try {
        if (empty(d.sky)) throw new Error('no sky');
        copy = copySky(d.sky, d.lights(), d.drawings());
        const { day, hour } = d.when();
        // (a picture gets its name, and its number within the same minute, only when it's kept)
        let given = '';
        const name = () => (given ||= nameOf(day, hour));
        d.shutter();
        // one file, made once: the picture shown and the picture kept are both this one
        const file = png(copy);
        file.catch(() => { /* told below */ });
        await new Promise((r) => window.setTimeout(r, 320)); // the shutter is seen to the end
        await d.show({ copy, file, name, alt: `the sky at ${clockOf(hour)}, ${day.getDate()} ${MONTHS[day.getMonth()]} ${day.getFullYear()}` });
      } catch {
        d.failed();
      } finally {
        if (copy) copy.width = copy.height = 0;
        busy = false;
      }
    },
  };
}
