/**
 * First Light of Mintraverse: mother-of-pearl (nacreous) clouds, on 1 January only (Mintra, 2026-12-26).
 *
 * Once a year, from first light until about 19:40, a few clouds of pearl white with mint and lavender in them lie far above
 * the usual ones. Nobody is told. They may be a whole cloud, only the end of one at the side, or a scrap one has to look
 * for; there may be none for a while. Every other cloud passes in front of them, and no breeze reaches them.
 *
 * The day is the day in Thailand, like the palettes (daily.ts); the light is the page's own hour, so the sun on its dial
 * moves it too. They have dice of their own: the usual clouds and their timeline are the same with or without them. On
 * every other day nothing here is made or drawn.
 *
 * Looked at first: the WMO International Cloud Atlas (nacreous clouds: like cirrus or lenticular altocumulus, very marked
 * irisation, most brilliant when the sun is several degrees below the horizon, pale cirrus by day, still coloured when the
 * other clouds have gone grey). A cloud here is a few thin sheets lying over one another; its look was chosen by Mintra
 * ("A Little Glimpse of Pearl"): leave its numbers, and the order in which the dice are thrown, alone.
 */
import { thaiDay } from './daily';
import { pretendDay } from './nights';
import type { RGB, SkyState } from './sky';
import { skyTime } from './timeline';

type Sheet = HTMLCanvasElement;
interface Spot { x: number; y: number; rx: number; ry: number; a: number; target: number }
interface Drawn { body: Sheet; pearl: Sheet }
interface Plan { w: number; h: number; y: number; speed: number; base: number; gap: number; draw: Generator<void, Drawn>; done?: Drawn }
interface Pearl { x: number; y: number; w: number; h: number; speed: number; base: number; art?: Drawn; next?: Plan; shown?: Sheet; ink: string; seen: number }
interface Lent { W: number; H: number; dt: number; still: boolean; weather: string;
  /** where they make room: behind the smile and its words, and behind the line in the corner */
  clear: Spot; line: Spot }

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const ramp = (v: number, a: number, b: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const mix3 = (a: RGB, b: RGB, t: number): RGB => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const dice = (seed: number) => () => { // mulberry32
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
type Dice = () => number;
/** smooth unevenness, about -1…1, one hill or hollow per unit */
function terrain(r: Dice) {
  const g = Float32Array.from({ length: 1024 }, () => r() * 2 - 1), k = Math.floor(r() * 1024);
  const at = (i: number, j: number) => g[(Math.imul(i, 57) + Math.imul(j, 131) + k) & 1023];
  const one = (x: number, y: number) => {
    const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b);
    return lerp(lerp(at(i, j), at(i + 1, j), u), lerp(at(i, j + 1), at(i + 1, j + 1), u), v);
  };
  return (x: number, y: number) => (one(x, y) + 0.5 * one(x * 2.1 + 7, y * 2.1 + 3)) / 1.1;
}

const PEARL: RGB = [253, 249, 245];
const HUES: [RGB, number, number, number][] = [[[140, 236, 220], 1, 0.42, 0], [[194, 168, 250], 1.05, 0.62, 0], [[255, 184, 206], 1.15, 0.22, -0.06], [[255, 202, 168], 0.95, 0.1, 0.02]]; // which, how much, at what thickness, how much rarer
const canvasOf = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); return c; };
/** a picture from one function of the place: how much cloud, which colour, how much of the colour */
function* print(w: number, h: number, k: number, r: Dice, at: (x: number, y: number, out: Float32Array) => void): Generator<void, Drawn> {
  const W = Math.ceil(w * k), H = Math.ceil(h * k), body = canvasOf(W, H), pearl = canvasOf(W, H);
  const gb = body.getContext('2d')!, gp = pearl.getContext('2d')!, ib = gb.createImageData(W, H), ip = gp.createImageData(W, H), o = new Float32Array(5);
  const frayed = terrain(r);
  for (let j = 0; j < H; j++) {
    const y = j / k, v = Math.abs((y / h) * 2 - 1);
    for (let i = 0; i < W; i++) {
      const x = i / k, u = Math.abs((x / w) * 2 - 1);
      if (u * u + v * v > 1) continue;
      // (nothing may end in a straight line: it thins out towards a frayed, roundish outside)
      const edge = 1 - ramp(Math.sqrt(u * u + v * v) + 0.17 * (1 + frayed((x / h) * 2.1, (y / h) * 2.9)), 0.6, 1);
      if (edge <= 0) continue;
      at(x, y, o);
      const a = o[0] * edge;
      if (a < 0.002) continue;
      const n = (j * W + i) * 4, grain = r() - 0.5; // (a grain too fine to see, so the softest slopes never show steps)
      ib.data[n] = ib.data[n + 1] = ib.data[n + 2] = 255;
      ib.data[n + 3] = a * 255 + grain;
      ip.data[n] = o[1]; ip.data[n + 1] = o[2]; ip.data[n + 2] = o[3];
      ip.data[n + 3] = o[4] * 255 * ramp(a, 0, 0.05) + grain;
    }
    if (j % 6 === 5) yield;
  }
  gb.putImageData(ib, 0, 0);
  gp.putImageData(ip, 0, 0);
  return { body, pearl };
}

/** the same map, melted a little: broad places stay as they are, a thin line in it spreads out and goes */
function melt(f: Float32Array, w: number, h: number, s: number) {
  const n = Math.ceil(s * 2.5), bell = Array.from({ length: n * 2 + 1 }, (_, i) => Math.exp(-(((i - n) / s) ** 2) / 2)), all = bell.reduce((a, b) => a + b, 0);
  const pass = (from: Float32Array, len: number, step: number, lines: number, hop: number) => {
    const to = new Float32Array(from.length);
    for (let l = 0; l < lines; l++) for (let i = 0; i < len; i++) {
      let m = 0;
      for (let e = -n; e <= n; e++) m += bell[e + n] * from[l * hop + clamp(i + e, 0, len - 1) * step];
      to[l * hop + i * step] = m / all;
    }
    return to;
  };
  return pass(pass(f, w, 1, h, w), h, w, w, 1);
}
/** The colour in one cloud. Mint, lavender, blush and a little sun each lie in soft places of their own, drawn out along the
 *  cloud, each fondest of a certain thickness. They meet and overlap here and there, and white rests in between. Where in
 *  the cloud it shows is each one's own. (Not one run of colours read off a slow unevenness: that was tried, and drew rings
 *  like a soap bubble.) */
function* glimpse(seed: number, large: boolean, wide: number): Generator<void, (u0: number, v0: number, u: number, n: number) => number[]> {
  const r = dice(seed ^ 0x51ed27), b = (a: number, c: number) => a + r() * (c - a), what = r(), way = (r() < 0.5 ? -1 : 1) * b(0.45, 0.85), out = [0, 0, 0, 0];
  const kind = what < 0.5 ? 'all' : what < 0.7 ? 'ends' : what < (large ? 0.95 : 0.9) ? 'deep' : 'pale', lead = Math.floor(r() * 3);
  const hues = HUES.map(([c, much, n, rare], i) => ({ c, much: much * (i === lead ? 1.2 : b(0.65, 1.05)), n: n + b(-0.08, 0.08), rare: rare + (i === lead ? -0.12 : b(-0.05, 0.08)), at: terrain(r), fx: b(0.75, 1.25), fy: b(2.3, 3.4) }));
  const deepness = terrain(r), rest = terrain(r), stir = terrain(r);
  // Where each colour lies is mapped first, coarsely, and melted. Read straight off the unevenness, a colour with only a
  // narrow gap to fit into (blush or sun between mint and lavender) came out as a drawn line, and two that met made a seam.
  const C = 40, pad = 6, mw = Math.ceil(wide * C) + pad * 2 + 1, mh = C + pad * 2 + 1; // C places to the cloud's height
  const places = hues.map(() => new Float32Array(mw * mh)), about = [new Float32Array(mw * mh), new Float32Array(mw * mh)]; // how much of each; and is mint, is lavender, anywhere near?
  for (let j = 0, p = 0; j < mh; j++) for (let i = 0; i < mw; i++, p++) {
    const u0 = (i - pad) / C, v0 = (j - pad) / C, x = u0 + 0.16 * stir(u0 * 1.4, v0 * 3), y = v0 + way * x + 0.09 * stir(u0 * 2.3 + 8, v0 * 3); // (on a slant, and stirred: no seam straight up and down)
    for (const [e, q] of hues.entries()) {
      const v = q.at(x * q.fx, y * q.fy);
      places[e][p] = ramp(v, q.rare - 0.32, q.rare + 0.5);
      if (e < 2) about[e][p] = ramp(v, q.rare - 0.55, q.rare - 0.1);
    }
    if (i === mw - 1 && j % 6 === 5) yield;
  }
  const map: Float32Array[] = [], near: Float32Array[] = [];
  for (const [i, f] of places.entries()) { map.push(melt(f, mw, mh, (i < 2 ? 0.04 : 0.08) * C)); yield; }
  for (const f of about) { near.push(melt(f, mw, mh, 0.08 * C)); yield; }
  return (u0: number, v0: number, u: number, n: number) => {
    const end = Math.max(ramp(Math.abs(u), 0.3, 0.72), 1 - ramp(n, 0.06, 0.3)), inner = (1 - ramp(Math.abs(u), 0.45, 0.85)) * ramp(n, 0.05, 0.3);
    const where = kind === 'all' ? 1 : kind === 'ends' ? 0.3 + 0.7 * end : kind === 'deep' ? 0.35 + 0.65 * inner : 0.3 + 0.35 * end;
    let sum = 0, R = 0, G = 0, B = 0;
    const px = clamp(u0 * C + pad, 0, mw - 1.001), py = clamp(v0 * C + pad, 0, mh - 1.001), pi = Math.floor(px), pj = Math.floor(py), p = pj * mw + pi;
    const x = u0 + 0.16 * stir(u0 * 1.4, v0 * 3), y = v0 + way * x + 0.09 * stir(u0 * 2.3 + 8, v0 * 3);
    const read = (f: Float32Array) => lerp(lerp(f[p], f[p + 1], px - pi), lerp(f[p + mw], f[p + mw + 1], px - pi), py - pj), both = read(near[0]) * read(near[1]);
    for (const [i, q] of hues.entries()) { // (no blush or sun squeezed in between mint and lavender: three in a row would be a rainbow)
      const m = (i > 1 ? 1 - 0.85 * both : 1) * q.much * read(map[i]) * (0.45 + 0.55 * Math.exp(-(((n - q.n) / 0.3) ** 2))), w = m * Math.sqrt(m);
      R += w * q.c[0]; G += w * q.c[1]; B += w * q.c[2]; sum += w;
    }
    const f = sum > 1e-5 ? 1 / sum : 0;
    out[0] = R * f; out[1] = G * f; out[2] = B * f;
    out[3] = 0.88 * (1 - Math.exp(-3 * sum)) * where * (0.86 + 0.34 * deepness(u0 * 2.4, v0 * 3.6)) * (1 - 0.7 * ramp(rest(x * 1.3 + 4, y * 2.9), 0.02, 0.5));
    return out;
  };
}

/** One cloud: a few thin sheets on the same slow wave. No two margins run side by side for long: each sheet has its own wave,
 *  thickens and thins, is crisp here and gone soft there, and may simply stop halfway and take up again. A few are hardly
 *  more than a sheen, and a few scraps have come loose. (The dice thrown for nothing are what is left of earlier versions:
 *  without them every cloud would come out another one than those Mintra chose) */
function* cloud(seed: number, large: boolean, w: number, h: number, k: number): Generator<void, Drawn> {
  const r = dice(seed), skip = (n: number) => { for (let i = 0; i < n; i++) r(); }, hue = yield* glimpse(seed, large, w / h);
  const b = (a: number, c: number) => a + r() * (c - a), side = r() < 0.5 ? -1 : 1, up = r() < 0.7 ? 1 : -1, many = b(2.1, 3.3), way = b(-0.15, 0.15), bow = b(-0.45, 0.45);
  skip(1);
  const fold = Array.from({ length: 9 }, () => {
    const ghost = r() < 0.26, q = {
      a: ghost ? b(0.2, 0.36) : b(0.7, 1), set: b(-0.34, 0.34), sway: b(0.14, 0.34), pace: b(0.55, 1.2), nose: b(0.05, 0.9), round: b(0.5, 1.1), tail: b(0.4, 1.2),
      thick: b(0.9, 2.5), firm: ghost ? b(0.5, 0.8) : b(0.13, 0.42), miss: b(-0.85, -0.1), own: 0,
    };
    skip(2);
    q.own = r() * 50;
    return q;
  });
  const loose = Array.from({ length: 2 + Math.floor(r() * 4) }, () => { const t = b(0, 6.28), d = b(0.45, 0.72), turn = way + b(-0.3, 0.3); return { x: w * (0.5 + 0.5 * d * Math.cos(t)), y: h * (0.5 + 0.5 * d * Math.sin(t)), L: w * b(0.05, 0.13), T: h * b(0.025, 0.06), a: b(0.14, 0.42), co: Math.cos(turn), si: Math.sin(turn), bend: b(-0.6, 0.6) }; });
  const wx = terrain(r), wy = terrain(r), silk = terrain(r), worn = terrain(r), hm = terrain(r);
  skip(2 * 1025);
  const wave = b(0.8, 1.7), ph = b(0, 6.28), high = b(0.08, 0.24);
  yield;
  const at0 = (x0: number, y0: number, o: Float32Array) => {
    const u0 = x0 / h, v0 = y0 / h, u = ((x0 / w) * 2 - 1) * side + 0.2 * wx(u0 * 1.2, v0 * 1.9), v = (v0 * 2 - 1) * up;
    const at = (v + way * u * 2 + bow * u * u + high * Math.sin(u0 * wave + ph) + 0.2 * wy(u0 * 0.9, v0 * 1.2) + 0.06 * wx(u0 * 3.1 + 5, v0 * 4)) * 0.5 * many + 4.5;
    const tired = 0.92 + 0.4 * worn(u0 * 1.7, v0 * 3.1);
    let A = 0, R = PEARL[0], G = PEARL[1], B = PEARL[2], M = 0;
    const lay = (a: number, n: number) => { // one more thin sheet over what's there
      const all = a + A * (1 - a), t = a / all, c = hue(u0, v0, u, n);
      // (plain pearl where it's thickest; each colour weighs as much as there is of it, so white lying over mint only softens the mint)
      const had = M * (1 - t), more = clamp(c[3], 0, 0.9) * (1 - 0.3 * ramp(a, 0.5, 0.95)) * t, f = had + more > 1e-4 ? more / (had + more) : 0;
      R = lerp(R, c[0], f); G = lerp(G, c[1], f); B = lerp(B, c[2], f);
      M = had + more; A = all;
    };
    for (let i = Math.floor(at) - 4; i <= Math.floor(at) + 1; i++) {
      const q = fold[i];
      if (!q) continue;
      const curl = Math.max(0, (u - q.nose + q.round) / q.round), s = at - i - q.set - q.sway * silk(u * q.pace + q.own, 3) - 0.3 * curl ** 2.2;
      if (s <= 0) continue;
      const lean = u + 1.15 * s; // (whatever changes along a sheet changes on a slant, never straight up and down)
      const full = q.thick * (0.62 + 0.62 * ramp(silk(u * 1.1 + q.own, 7), -0.5, 0.5));
      if (s >= full) continue;
      const soft = q.firm + 0.75 * ramp(silk(lean * 1.3 + q.own, 11), -0.15, 0.55), n = s / full;
      const cover = ramp(s, 0, Math.min(soft, full * 0.8)) * (1 - ramp(n, 0.3, 1)) * (1 - ramp(0.5 * s - u, q.tail - 0.95, q.tail + 0.2)) * (1 - ramp(curl, 0.6, 1.4)) * ramp(silk(lean * 1.3 + q.own, 17 + s * 0.6), q.miss - 0.4, q.miss + 0.35);
      const threads = 0.92 + 0.36 * silk(u * 0.9 + q.own, s * 4.4) + 0.08 * silk(u * 1.7 + q.own, s * 12 + 20);
      const a = clamp(0.98 * q.a * cover * threads * tired);
      if (a > 0.003) lay(a, n + 0.22 * hm(u0 * 2.3 + q.own, v0 * 2.6));
    }
    for (const q of loose) {
      const dx = x0 - q.x + wx(u0 * 2, v0 * 3) * h * 0.05, dy = y0 - q.y + wy(u0 * 2.4, v0 * 2) * h * 0.05, x = (dx * q.co + dy * q.si) / q.L, y = (dy * q.co - dx * q.si) / q.T - q.bend * x * x;
      if (Math.abs(x) > 2.4 || Math.abs(y) > 2.6) continue;
      const a = q.a * Math.exp(-x * x - y * y) * (0.8 + 0.5 * silk(u0 * 3, v0 * 16));
      if (a > 0.003) lay(clamp(a), 0.4 + 0.2 * y);
    }
    // (so much blue comes through where it's thin that the colour needs to be a little purer there; no lighter)
    const l = 0.21 * R + 0.72 * G + 0.07 * B, q = 1 + 0.42 * (1 - ramp(A, 0.15, 0.8));
    R = Math.min(255, l + (R - l) * q); G = Math.min(255, l + (G - l) * q); B = Math.min(255, l + (B - l) * q);
    o[0] = A * 0.94; o[1] = R; o[2] = G; o[3] = B; o[4] = M;
  };
  // a quick look first: one that came out too thin to be seen gets a little more substance (its shape stays its own)
  const o = new Float32Array(5);
  let sum = 0, tint = 0;
  for (let j = 0; j < 12; j++) { for (let i = 0; i < 24; i++) { at0(w * (0.14 + 0.72 * (i / 23)), h * (0.16 + 0.68 * (j / 11)), o); sum += o[0]; tint += o[0] * o[4] * Math.min(1, (Math.max(o[1], o[2], o[3]) - Math.min(o[1], o[2], o[3])) / 80); } yield; }
  const more = clamp(0.32 / Math.max(0.01, sum / 288), 1, 2.4), purer = clamp(((large ? 0.5 : 0.38) * sum) / Math.max(0.01, tint), 1, 2.6); // (and one that came out too white, a little more of its colour)
  return yield* print(w, h, k, r, (x, y, p) => { at0(x, y, p); p[0] = 0.76 * (1 - (1 - Math.min(1, p[0] / 0.94)) ** more); if (purer > 1) p[4] = 0.92 * (1 - (1 - Math.min(1, p[4] / 0.92)) ** purer); });
}

// ───────── the light on them ─────────
/** by the hour: how much of them is there, how much colour, and the one last warm colour before the light goes (or as it comes) */
const LIGHT: [number, number, number, number][] = [
  [4.65, 0, 0, 1], [4.95, 0.3, 0.2, 0.8], [5.25, 0.72, 0.75, 0.3], [5.55, 0.86, 1, 0.05], [6, 0.8, 0.8, 0], [6.5, 0.68, 0.46, 0], [7.5, 0.55, 0.2, 0], [9, 0.48, 0.12, 0],
  [15.2, 0.48, 0.12, 0], [16.6, 0.56, 0.22, 0], [17.3, 0.66, 0.42, 0], [17.85, 0.76, 0.66, 0], [18.25, 0.86, 0.9, 0], [18.5, 0.9, 1, 0], [18.8, 0.86, 1, 0.05], [19, 0.74, 0.8, 0.28], [19.2, 0.5, 0.5, 0.6], [19.45, 0.2, 0.25, 0.9], [19.7, 0, 0, 1],
];
function lightAt(h: number) {
  if (h <= LIGHT[0][0] || h >= LIGHT[LIGHT.length - 1][0]) return { a: 0, p: 0, last: 0 };
  let i = 0;
  while (LIGHT[i + 1][0] < h) i++;
  const A = LIGHT[i], B = LIGHT[i + 1], t = (h - A[0]) / (B[0] - A[0]);
  return { a: lerp(A[1], B[1], t), p: lerp(A[2], B[2], t), last: lerp(A[3], B[3], t) };
}
/** how strong they are at their brightest */
const STRONG = 0.95;
/** a thick sky lets less of them through than the clouds in front of them hide already */
const THROUGH: Record<string, number> = { clear: 1, partly: 1, cloudy: 0.8, rain: 0.5 };

function createPearl(seed: number) {
  const scaleOf = (W: number) => clamp(W / 1200, 0.55, 1.25);
  const luck = dice(seed * 6151 + 29), between = (a: number, c: number) => a + luck() * (c - a);
  let all: Pearl[] = [], size = 0, through = -1;
  const jobs: { c: Pearl; job: Plan }[] = [];
  /** what happens to be up there: one larger cloud at most, and often not even that */
  function chance(large: boolean, W: number, H: number): Plan {
    const s = scaleOf(W), small = W < 700, w = (large ? between(660, 890) : between(250, 420)) * s * (small ? 1.25 : 1), h = w * between(0.36, 0.48) * (small ? 0.76 : 0.92) * (large ? 1 : between(0.7, 1)), drawn = Math.floor(luck() * 1e9);
    return { w, h, y: H * between(0, small ? 0.34 : 0.3) - h * 0.12, speed: between(1.1, 1.7) * s * (large ? 1 : 0.8) * 0.5, base: large ? between(0.86, 1) : between(0.55, 0.85), gap: between(0.3, 1.8) * W, draw: cloud(drawn, large, w, h, small ? 1.15 : 0.75) };
  }
  function happen(W: number, H: number) {
    const what = luck(), left = luck() < 0.5, side = (w: number, l = left) => W * (l ? between(0.1, 0.32) : between(0.68, 0.9)) - w / 2;
    const add = (large: boolean, where: (w: number) => number) => {
      const j = chance(large, W, H), c: Pearl = { x: where(j.w), y: j.y, w: j.w, h: j.h, speed: 1, base: 1, ink: '', seen: 0, next: j };
      all.push(c); jobs.push({ c, job: j });
    };
    all = [];
    if (what < 0.46) { add(true, (w) => side(w)); if (luck() < 0.6) add(false, (w) => side(w, !left)); } // one, and perhaps a small one far off
    else if (what < 0.72) { const out = between(0.35, 0.62); add(true, (w) => (left ? -w * out : W - w * (1 - out))); if (luck() < 0.4) add(false, (w) => side(w, !left)); } // only part of one, at the side
    else if (what < 0.86) { add(false, (w) => side(w)); add(false, (w) => W * between(0.3, 0.7) - w / 2); } // small ones, far away
    else if (what < 0.93) add(false, (w) => side(w)); // one scrap in a wide sky
    else add(true, (w) => -w * between(0.5, 0.64)); // hardly anything yet: one is just coming in
  }
  const order = (c: Pearl, W: number, H: number) => { c.next = chance(luck() < 0.45, W, H); jobs.push({ c, job: c.next }); };
  const empty = (...s: (Sheet | undefined)[]) => { for (const n of s) if (n) n.width = n.height = 1; };
  const drop = (c: Pearl) => { empty(c.art?.body, c.art?.pearl, c.shown); c.art = c.shown = undefined; c.ink = ''; };
  function become(c: Pearl) {
    const j = c.next!;
    drop(c);
    Object.assign(c, { w: j.w, h: j.h, y: j.y, speed: j.speed, base: j.base, art: j.done, next: undefined, ink: '' });
  }
  /** the cloud in the light of this minute: painted again only when the light has changed enough to see */
  function light(c: Pearl, s: SkyState, W: number) {
    const L = lightAt(s.hour), sunX = W * (0.12 + 0.76 * clamp((s.hour - 5.8) / 12.9)), low = Math.max(ramp(s.hour, 15.6, 17.8), 1 - ramp(s.hour, 6.2, 8.2));
    const dusk = ramp(s.hour, 15.6, 17.8) * (1 - 0.55 * ramp(s.hour, 18.15, 18.75)); // (the first light is cool, the evening peach, and the twilight mint and lavender again)
    const by = mix3(mix3([255, 255, 255], s.cTop, 0.35), mix3([249, 248, 251], [255, 240, 230], dusk), low).map((v) => Math.round(v / 2) * 2), p = Math.round(L.p * 60) / 60, last = Math.round(L.last * 40) / 40;
    const ink = `${by}|${p}|${last}|${Math.round(sunX / 30)}`;
    if (c.ink === ink) return;
    c.ink = ink;
    const { body, pearl } = c.art!, n = (c.shown ??= canvasOf(body.width, body.height)), g = n.getContext('2d')!, k = body.width / c.w;
    g.globalCompositeOperation = 'copy'; g.globalAlpha = 1;
    g.drawImage(body, 0, 0);
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = `rgb(${by})`;
    g.fillRect(0, 0, n.width, n.height);
    g.globalAlpha = p;
    g.drawImage(pearl, 0, 0);
    if (low > 0.02) { // a little warmer towards the sun
      g.globalAlpha = 0.13 * low + 0.18 * dusk;
      const x = (sunX - c.x) * k, gr = g.createRadialGradient(x, n.height * 1.6, 0, x, n.height * 1.6, W * 0.5 * k);
      gr.addColorStop(0, 'rgba(255,222,190,1)'); gr.addColorStop(1, 'rgba(255,222,190,0)');
      g.fillStyle = gr; g.fillRect(0, 0, n.width, n.height);
    }
    if (last > 0) { g.globalAlpha = 0.8 * last; g.fillStyle = 'rgb(226,164,168)'; g.fillRect(0, 0, n.width, n.height); }
    g.globalAlpha = 1;
  }
  const spare = canvasOf(1, 1);
  const end = () => { for (const c of all) { empty(c.next?.done?.body, c.next?.done?.pearl); drop(c); } empty(spare); all = []; jobs.length = 0; };
  return {
    get clouds() { return all; },
    get waiting() { return jobs.length; },
    end,
    draw(g: CanvasRenderingContext2D, s: SkyState, { W, H, dt, still, clear, line, weather }: Lent, here: number) {
      if (size !== W) { end(); size = W; happen(W, H); } // (a new window, as for the other clouds)
      const fast = import.meta.env.DEV && pearls.hurry, till = performance.now() + (fast ? 40 : 2.5); // (a little of the drawing in each frame)
      while (jobs.length && performance.now() < till) { const { job } = jobs[0], one = job.draw.next(); if (one.done) { job.done = one.value; jobs.shift(); if (!fast) break; } }
      const L = lightAt(s.hour), want = THROUGH[weather] ?? 1;
      through = through < 0 || fast ? want : through + (want - through) * Math.min(1, dt / 12000);
      for (const c of all) {
        if (!c.art) { if (!c.next?.done) continue; const x = c.x; become(c); c.x = x; c.seen = fast ? 1 : 0; }
        c.seen = Math.min(1, c.seen + dt / 1800);
        if (!still) {
          c.x += (c.speed * dt) / 1000;
          if (c.x > W * 0.6 && !c.next) order(c, W, H);
          if (c.x > W + 2 && c.next?.done) { const gap = c.next.gap; become(c); c.x = -c.w - 2 - gap; }
        }
        const a = L.a * here * STRONG * through * c.base * ramp(c.seen, 0, 1);
        if (a < 0.004 || c.x > W || c.x + c.w < 0) continue;
        light(c, s, W);
        let pic = c.shown!, q: CanvasRenderingContext2D | null = null;
        // it makes room for the smile and its words, as every cloud does, and for the line in the corner
        for (const t of [clear, line]) {
          if (!(t.a > 0.005 && t.rx > 0 && Math.abs(t.x - c.x - c.w / 2) < t.rx + c.w / 2 && Math.abs(t.y - c.y - c.h / 2) < t.ry + c.h / 2)) continue;
          const k = c.shown!.width / c.w;
          if (!q) {
            if (spare.width !== pic.width || spare.height !== pic.height) { spare.width = pic.width; spare.height = pic.height; }
            q = spare.getContext('2d')!;
            q.setTransform(1, 0, 0, 1, 0, 0);
            q.globalCompositeOperation = 'copy';
            q.drawImage(pic, 0, 0);
            q.globalCompositeOperation = 'destination-out';
            pic = spare;
          }
          q.setTransform((k * t.rx) / t.ry, 0, 0, k, (t.x - c.x) * k, (t.y - c.y) * k);
          const gr = q.createRadialGradient(0, 0, 0, 0, 0, t.ry);
          for (let i = 0; i <= 8; i++) gr.addColorStop(i / 8, `rgba(0,0,0,${(t.a * (1 - ramp(i / 8, t === clear ? 0.3 : 0.1, 1))).toFixed(3)})`);
          q.fillStyle = gr;
          q.fillRect(-t.ry, -t.ry, t.ry * 2, t.ry * 2);
        }
        g.globalAlpha = Math.min(1, a);
        g.drawImage(pic, c.x, c.y, c.w, c.h);
      }
      g.globalAlpha = 1;
    },
  };
}

// ───────── the day ─────────
/** is this day (a day number, daily.ts) a 1 January? */
const isFirstDay = (day: number) => { const d = new Date(day * 86400000); return d.getUTCMonth() === 0 && d.getUTCDate() === 1; };
const MELT = 90000; // ms: where it's light as the day turns in Thailand (abroad), they come and go as slowly as the palettes
const REST = 120000; // ms of night before their pictures are let go

/** local preview only: hold them there or away on any day (dev-nacre.ts), which ones, and no waiting for the drawing */
export const pearls = { held: null as boolean | null, seed: 0, hurry: false, get now() { return up; }, state: { day: 0, due: false, here: 0 }, again() { up?.end(); up = null; } };
let up: ReturnType<typeof createPearl> | null = null;

export function createFirstLight() {
  let day = NaN, due = false, here = 0, rest = 0, mine = 0, broken = false;
  /** @param away no frames for a while (the page was in the background): be right at once */
  return (g: CanvasRenderingContext2D, s: SkyState, lent: Lent, away: boolean) => {
    if (broken) return;
    const d = import.meta.env.DEV ? pretendDay() ?? thaiDay(skyTime.now()) : thaiDay(), first = Number.isNaN(day);
    if (d !== day) { day = d; due = isFirstDay(d); }
    const want = (import.meta.env.DEV ? pearls.held ?? due : due) ? 1 : 0;
    if (import.meta.env.DEV) pearls.state = { day: d, due, here };
    if (!want && !here) { if (up) { up.end(); up = null; } return; } // every other day of the year
    here = first || away || (import.meta.env.DEV && pearls.held !== null) ? want : clamp(here + (want ? 1 : -1) * (lent.dt / MELT));
    if (!lightAt(s.hour).a) { // night: the usual sky
      here = want; // (nobody sees it turn)
      rest += lent.dt;
      if (up && rest > REST) { up.end(); up = null; }
      return;
    }
    rest = 0;
    const { line } = lent;
    line.a = lent.still || away || (import.meta.env.DEV && pearls.hurry) ? line.target : line.a + (line.target - line.a) * Math.min(1, lent.dt / 1200);
    mine ||= (Date.now() % 1e9) + 1; // (the same ones for as long as the page is open)
    up ??= createPearl((import.meta.env.DEV && pearls.seed) || mine);
    // (it's here one day a year: should anything ever go wrong with it, the sky goes on without it)
    try {
      up.draw(g, s, lent, ramp(here, 0, 1));
    } catch (e) {
      if (import.meta.env.DEV) throw e;
      broken = true;
      g.globalAlpha = 1;
    }
  };
}
