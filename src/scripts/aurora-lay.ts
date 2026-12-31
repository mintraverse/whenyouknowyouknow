/**
 * The aurora of 1 January, laid on the sky: behind the stars, in front of the painted night (aurora.ts makes it).
 *
 * A picture of it is worked out in small sips, a couple of thousandths of a second in each frame; what shows is always on its way
 * from one picture to the next, and the two are so close (about a pixel) that nothing is ever seen twice.
 *
 * The day is the visitor's own (sky.ts decides it, for the pearl too), so it begins with the fireworks. On every other day nothing
 * here is made, kept or drawn; by day it lets go of what it held.
 *
 * In the rests between its times it is almost still, so a picture is made only now and then, and a smaller one.
 */
import { ahead, createPainter, leftOn, nightAt, sizeOf, WAVES, type Night } from './aurora';
import { rooms } from './pearlveil';

const SIP = 2.2; // ms in a frame (a little more where a picture takes long)
const MELT = 90000; // ms: should the day turn while it's up (the sun held on the dial), it goes as slowly as the pearl
const APART = 4.5; // s: from one picture to the next in a rest
const REST = 120000; // ms after it has gone before its pictures are let go

/** how much of it there is now, 0…1: its times' own light (the shooting stars go by it), and all there is, a rest's too.
 *  (What follows is for the local preview: dev-aurora.ts) */
export const aur = {
  much: 0, light: 0, off: false, all: false, /** worked out whole, at once: for timelapses */ snap: false,
  now: { made: 0, step: 0, count: 0, sip: 0, lay: 0, late: 0 },
};
interface Sheet { c: HTMLCanvasElement; s: number }
const canvas = () => document.createElement('canvas');

function createLight() {
  const painter = createPainter(), dial = [0, 0];
  let mixed = canvas(), g = mixed.getContext('2d')!;
  let px: ImageData | null = null, work: Generator<void> | null = null, workS = 0;
  let old: Sheet | null = null, next: Sheet | null = null, ready: Sheet | null = null, spare: Sheet[] = [];
  let held = false, night = 0, shape = 0, q = 0, key = '', W0 = 0, H0 = 0, show = 0, p = 0, step = 0.3, was = 0, began = 0, spent = 0;
  let ghost: { c: HTMLCanvasElement; a: number; w: number; h: number } | null = null; // (a phone turned round: the one there was, until the new one is ready)
  const run = new Map<number, number>(); // each shape's own seconds
  // the seconds of this day on the visitor's own clock: it moves with real time, never with the dial, and goes on past midnight
  const start = new Date().setHours(0, 0, 0, 0), seconds = () => (Date.now() - start) / 1000;
  const fresh = (): Sheet => spare.pop() ?? { c: canvas(), s: 0 };
  const forget = () => { for (const o of [old, next, ready]) if (o) spare.push(o); old = next = ready = work = null; };
  const size = (W: number, H: number, small = false) => { const z = sizeOf(W, H, small); if (!px || px.width !== z.w || px.height !== z.h) px = new ImageData(z.w, z.h); return px; };
  const put = (sh: Sheet, from: ImageData) => {
    if (sh.c.width !== from.width || sh.c.height !== from.height) { sh.c.width = from.width; sh.c.height = from.height; }
    sh.c.getContext('2d')!.putImageData(from, 0, 0);
  };

  /** @returns is there anything of it left on the sky? */
  function draw(ctx: CanvasRenderingContext2D, W: number, H: number, at: Night | null, hour: number, still: boolean): boolean {
    const t = performance.now(), gap = t - was, dt = Math.min(100, gap); was = t;
    if (!at && show < 0.004) { show = 0; ghost = null; if (old || work) forget(); held = false; return false; }
    // (a phone's address bar coming and going is no new window)
    if (W !== W0 || Math.abs(H - H0) > 120) {
      if (old && show > 0.01 && gap < 3000) { ghost = { c: mixed, a: show, w: W, h: H }; mixed = canvas(); g = mixed.getContext('2d')!; } else if (ghost) Object.assign(ghost, { w: W, h: H });
      W0 = W; H0 = H; forget(); show = 0;
    }
    if (gap > 3000) { forget(); ghost = null; show = 0; held = false; } // back from the background: it comes again
    // another time it comes: this one leaves first
    const same = () => (at && held && at.night === night && Math.abs(at.at - shape) < 0.25 ? at : null);
    if (at && !same() && (show < 0.01 || !old)) { held = true; night = at.night; shape = at.at; run.clear(); forget(); show = 0; }
    if (!held) return true;
    const mine = same(), calm = mine?.calm ?? 0, open = still ? 1 : at?.open ?? 1;
    const lapse = import.meta.env.DEV ? Number((window as any).__clock?.rate ?? 1) : 1; // (the review page's timelapse)
    // its seconds go slowly in a rest, and the pictures come further apart
    const fast = lapse * (mine?.pace ?? 1), stride = lapse > 1 ? step * fast : Math.max(step, APART * calm) * fast, gone = Math.min(gap, 3000) / 1000;
    // the shape follows the clock; when the dial moves a little it goes there gently
    if (mine) { const most = (dt / 8000) * lapse; shape += Math.max(-most, Math.min(most, mine.at - shape)); }
    const a0 = Math.floor(shape + 1e-6), f0 = Math.max(0, shape - a0), b0 = f0 > 0 ? a0 + 1 : -1;
    for (const k of [...run.keys()]) if (k === a0 || k === b0) run.set(k, run.get(k)! + gone * fast); else run.delete(k);
    for (const k of [a0, b0]) if (k >= 0 && !run.has(k)) run.set(k, seconds() - WAVES[k].pose * 3600 + ahead(k, hour));
    q += gone * (still ? 1 : fast);
    const now = q, small = calm > 0.995, then = (k: number, s: number) => (still || k < 0 ? 0 : run.get(k)! + s - now);
    const ask = (s: number) => ({ W, H: H0, wave: WAVES[a0], open, s: then(a0, s), to: WAVES[b0], f: f0, s1: then(b0, s), calm, small });
    const looks = `${Math.round(shape * 60)} ${Math.round(calm * 12)}`; // (when nothing may move: a new picture only once it would look different)

    if (import.meta.env.DEV && aur.snap) {
      const img = size(W, H0, small);
      for (const _ of painter.paint(ask(now), img.data)) { /* all of it */ }
      if (next || ready || work) forget();
      old ??= fresh(); put(old, img); old.s = p = now;
    } else if (!still || !old || work || ready || (!next && looks !== key)) {
      if (!work && !ready) {
        workS = !old ? now : !next ? now + stride : Math.max(next.s + stride * 0.4, Math.min(next.s, now + stride * 2) + stride);
        key = looks; work = painter.paint(ask(workS), size(W, H0, small).data); spent = 0; began = t;
      }
      if (work) {
        const a = performance.now(), sip = lapse > 1 ? 45 : calm > 0.5 ? 1.3 : step > 0.6 ? 3.4 : SIP;
        let b = a, done = false;
        while (b - a < sip && !(done = !!work.next().done)) b = performance.now();
        if (import.meta.env.DEV) { b = performance.now(); spent += b - a; aur.now.sip = Math.max(aur.now.sip, b - a); }
        if (done) {
          ready = fresh(); put(ready, px!); ready.s = workS; work = null;
          const want = Math.min(1.4, Math.max(lapse > 1 ? 0.03 : 0.25, ((t - began) / 1000) * 1.35));
          step += (want - step) * (want > step ? 0.8 : 0.15);
          if (import.meta.env.DEV) { aur.now.made = spent; aur.now.count++; aur.now.step = step; }
        }
      }
    }
    if (!old && ready) { old = ready; ready = null; p = old.s; }
    if (ghost) {
      if (old) ghost.a -= dt / 900;
      if (ghost.a <= 0) ghost = null; else over(ctx, ghost.c, ghost.a, ghost.w, ghost.h);
    }
    if (!old) return true;
    if (ready && !next) { next = ready; ready = null; if (still) { old.s = now; next.s = now + 5; } p = old.s; }
    if (next) {
      // the clock went somewhere else (a sleeping phone): begin again from there
      if (!still && Math.abs(now - next.s) > 6 * Math.max(1, lapse)) { forget(); show = 0; return true; }
      // on its way; a little quicker when it has fallen behind, never a jump
      const lag = (now - stride * 1.2 - p) / fast;
      p += (dt / 1000) * (still ? 1 : fast) * (1 + Math.max(-0.5, Math.min(0.5, lag * 0.4)));
      if (p >= next.s) { if (ready) { spare.push(old); old = next; next = ready; ready = null; } else if (still) { spare.push(old); old = next; next = null; } else { p = next.s; if (import.meta.env.DEV) aur.now.late++; } }
    }
    const want = mine?.much ?? 0;
    if (import.meta.env.DEV && aur.snap) show = want;
    show += (want - show) * Math.min(1, dt / (mine ? 650 : 260));

    const a = performance.now();
    const big = next && next.c.width > old.c.width ? next.c : old.c;
    if (mixed.width !== big.width || mixed.height !== big.height) { mixed.width = big.width; mixed.height = big.height; }
    g.imageSmoothingQuality = 'medium';
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.drawImage(old.c, 0, 0, mixed.width, mixed.height);
    if (next) { const f = Math.min(1, Math.max(0, (p - old.s) / (next.s - old.s))); if (f > 0) { g.globalAlpha = f; g.drawImage(next.c, 0, 0, mixed.width, mixed.height); g.globalAlpha = 1; } }
    // (it steps back slowly as words come, and comes back as slowly)
    [rooms.words, rooms.dial].forEach((r, i) => {
      dial[i] += (r.target - dial[i]) * Math.min(1, dt / 1400);
      if (dial[i] < 0.01) return;
      const z = mixed.width / W;
      g.save(); g.translate(r.x * z, r.y * z); g.scale(r.rx * z * 0.72, r.ry * z);
      const c = g.createRadialGradient(0, 0, 0, 0, 0, 1);
      for (let j = 0; j <= 8; j++) { const v = Math.min(1, Math.max(0, (j / 8 - 0.3) / 0.7)); c.addColorStop(j / 8, `rgba(0,0,0,${(dial[i] * 0.7 * (1 - v * v * (3 - 2 * v))).toFixed(3)})`); }
      g.fillStyle = c; g.fillRect(-1, -1, 2, 2); g.restore();
    });
    over(ctx, mixed, Math.min(1, show), W, H0);
    if (import.meta.env.DEV) aur.now.lay = performance.now() - a;
    return true;
  }
  function over(ctx: CanvasRenderingContext2D, c: HTMLCanvasElement, a: number, w: number, h: number) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = a; ctx.imageSmoothingQuality = 'medium';
    ctx.drawImage(c, 0, 0, w, h);
    ctx.restore();
  }
  return {
    draw,
    end() { forget(); for (const o of spare) o.c.width = o.c.height = 1; mixed.width = mixed.height = 1; },
  };
}

export function createAurora() {
  let up: ReturnType<typeof createLight> | null = null, here = 0, rest = 0, lost = false, opened = true;
  /** @param due is it the visitor's 1 January?  @param away no frames for a while: be right at once */
  return (ctx: CanvasRenderingContext2D, W: number, H: number, hour: number, dt: number, still: boolean, due: boolean, away: boolean) => {
    const want = due && !lost && !(import.meta.env.DEV && aur.off) ? 1 : 0;
    const first = opened; opened = false;
    if (!want && !here) { aur.much = aur.light = 0; if (up) { up.end(); up = null; } return; } // every other day of the year
    const at = nightAt(hour, leftOn(W, H)), lit = at?.much ?? 0;
    // (it turns unseen, but for a sun held on the dial: at midnight there is nothing of it yet)
    here = first || away || lit < 0.02 ? want : Math.min(1, Math.max(0, here + (want ? 1 : -1) * (dt / MELT)));
    if (at) at.much *= here;
    aur.much = (at?.own ?? 0) * here; aur.light = lit * here;
    if (!at && !up) return;
    try {
      up ??= createLight();
      rest = up.draw(ctx, W, H, at, hour, still) ? 0 : rest + dt;
      if (rest > REST) { up.end(); up = null; rest = 0; }
    } catch (e) { // (should anything ever go wrong with it, the night goes on without it)
      if (import.meta.env.DEV) throw e;
      lost = true; here = aur.much = aur.light = 0; up = null;
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    }
  };
}

/** While there is a lot of this light, fewer of the special night's shooting stars are let through. Every one of them is still
 *  drawn by lot as before (so nothing else that throws dice notices); some simply don't come */
let credit = 1;
export function letThrough() {
  if (aur.much <= 0 || (import.meta.env.DEV && aur.all)) return true;
  credit += 1 - 0.55 * Math.min(1, aur.much);
  if (credit < 1) return false;
  credit = Math.min(1, credit - 1);
  return true;
}
