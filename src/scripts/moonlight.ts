/**
 * The full moon's light on the rest of the sky (shared by sky.ts, constellations.ts and page.ts).
 * page.ts says where the moon is, how big, and how much of it is up; it also marks where its words are
 * while they're showing. The sky uses this to let faint stars and constellation lines melt into the moonlight.
 */
export const moonSky = {
  x: 0, y: 0, // centre, CSS px
  d: 0, // diameter, CSS px
  a: 0, // 0 … 1: how much of the moon is up (0 = no moon tonight / by day)
  /** the moon's words, while they're up: the lines behind them step back for a while */
  text: { l: 0, t: 0, r: 0, b: 0, on: false },
  textK: 0, // eased 0 … 1 (constellations.ts eases it)
};

const smooth = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/**
 * how much of a constellation line (or star) still shows at (x, y): 1 = as usual.
 * Inside 1.3 × the moon's radius: nothing; 1.3–3 ×: smoothstep back up; beyond 3 ×: untouched.
 * Weighted by how much of the moon is up. Behind the moon's words (while they show): mostly faded.
 */
export function moonVeil(x: number, y: number): number {
  if (moonSky.a <= 0.001) return 1;
  const R = moonSky.d / 2;
  const q = Math.hypot(x - moonSky.x, y - moonSky.y);
  let v = 1 - moonSky.a * (1 - smooth(1.3 * R, 3 * R, q));
  if (moonSky.textK > 0.001) {
    const { l, t, r, b } = moonSky.text;
    const pad = 10, soft = 18; // a little room around the words, and a soft edge
    const dx = Math.max(l - pad - x, 0, x - (r + pad));
    const dy = Math.max(t - pad - y, 0, y - (b + pad));
    const inside = 1 - smooth(0, soft, Math.hypot(dx, dy));
    v *= 1 - 0.85 * moonSky.textK * inside;
  }
  return v;
}
