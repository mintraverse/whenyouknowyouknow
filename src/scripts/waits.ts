/**
 * Timers that can wait (A Little Sky to Keep): what the page is saying stands still while a picture is being looked at, then goes
 * on from there. Only what page.ts sets through here; every other timer on the page is the browser's own.
 */
interface Wait { fn: () => void; left: number; from: number; id: number }
const all = new Map<number, Wait>();
let next = -1, held = false;
const still = new Set<Animation>(); // the ones stopped here
const start = (k: number, w: Wait) => { w.from = performance.now(); w.id = window.setTimeout(() => { all.delete(k); w.fn(); }, w.left); };
export const waits = {
  get held() { return held; },
  set(fn: () => void, ms = 0) { const k = next--, w = { fn, left: ms, from: 0, id: 0 }; all.set(k, w); if (!held) start(k, w); return k; },
  clear(k?: number) { const w = all.get(k!); if (w) { clearTimeout(w.id); all.delete(k!); } else clearTimeout(k); },
  /** `els`: where the words and their drawings are; what moves in them stops too */
  hold(on: boolean, els: (Element | null)[]) {
    if (on === held) return;
    held = on;
    for (const [k, w] of all) if (on) { clearTimeout(w.id); w.left = Math.max(0, w.left - (performance.now() - w.from)); } else start(k, w);
    for (const el of els) {
      for (const a of el?.getAnimations?.({ subtree: true }) ?? []) { if (on ? a.playState === 'running' : a.playState === 'paused') { if (on) { a.pause(); still.add(a); } else if (still.has(a)) a.play(); } }
      el?.querySelectorAll('svg').forEach((s) => { if (on) s.pauseAnimations?.(); else s.unpauseAnimations?.(); });
    }
    if (!on) still.clear();
  },
};
