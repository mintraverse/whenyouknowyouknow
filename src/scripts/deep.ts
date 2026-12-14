/**
 * The Quiet Hours · round A — the depth of the night sky.
 *
 * The later it gets, the further you can see: fine star dust, a band of Milky Way with dark lanes,
 * more detail around the existing nebula, one far-away galaxy and a few bright stars with thin spikes.
 * Everything is painted once per screen size (never re-rolled by the minute), then shown with
 * quietDepth(): 0 at 20:00 → 1 at midnight → 0 at 04:00, symmetric around midnight.
 *
 * The middle of the screen (where the words are), the tag, the time dial, the smile and the
 * signature are kept quieter, so the words are always seen first.
 */

const rand = (a: number, b: number) => a + Math.random() * (b - a);
/** a rough bell curve in [-1, 1] */
const bell = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;

/** how deep the sky is at minute m of the day (brief §03): 1 at midnight, 0 from 04:00 to 20:00 */
export function quietDepth(m: number): number {
  const d = Math.min(m, 1440 - m);
  const stops = [1, 0.75, 0.4, 0.15, 0];
  if (d >= 240) return 0;
  const i = Math.floor(d / 60);
  const t = d / 60 - i;
  return stops[i] + (stops[i + 1] - stops[i]) * t * t * (3 - 2 * t);
}

export interface DeepSky {
  still: HTMLCanvasElement; // Milky Way, nebula detail, galaxy, bright stars
  dustFar: HTMLCanvasElement;
  dustNear: HTMLCanvasElement;
  W: number;
  H: number;
}

function canvasFor(W: number, H: number, scale: number) {
  const c = document.createElement('canvas');
  c.width = Math.round(W * scale);
  c.height = Math.round(H * scale);
  const g = c.getContext('2d')!;
  g.scale(scale, scale);
  return { c, g };
}

/** dim the places that belong to the words and controls (brief §04: words first) */
function quietZones(g: CanvasRenderingContext2D, W: number, H: number, small: boolean) {
  g.save();
  g.globalCompositeOperation = 'destination-out';
  const ellipse = (cx: number, cy: number, rx: number, ry: number, a: number) => {
    g.save();
    g.translate(cx, cy);
    g.scale(rx, ry);
    const r = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    r.addColorStop(0, `rgba(0,0,0,${a})`);
    r.addColorStop(0.6, `rgba(0,0,0,${a * 0.75})`);
    r.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = r;
    g.beginPath();
    g.arc(0, 0, 1, 0, Math.PI * 2);
    g.fill();
    g.restore();
  };
  // the words (left-aligned on a phone)
  if (small) ellipse(W * 0.42, H * 0.42, W * 0.55, H * 0.2, 0.7);
  else ellipse(W * 0.5, H * 0.44, Math.min(W * 0.36, 460), H * 0.2, 0.7);
  ellipse(W * 0.5, H * 0.9, Math.min(W * 0.3, 260), H * 0.13, 0.6); // smile + signature
  ellipse(small ? W * 0.3 : 200, 30, small ? W * 0.4 : 260, 46, 0.55); // the tag
  ellipse(W - 40, H * 0.5, 70, H * 0.3, 0.5); // the time dial
  g.restore();
}

export function makeDeepSky(W: number, H: number, dpr: number, nebulaLeft: boolean): DeepSky {
  const scale = Math.min(dpr, 1.5);
  const small = W < 560;
  const diag = Math.hypot(W, H);
  const { c: still, g } = canvasFor(W, H, scale);

  // ── the Milky Way: a wide, uneven band from lower-left to upper-left-ish top, away from the middle
  // A.1: moved ~8% of the height lower so it surrounds the page instead of crowding above the words
  const ax = -0.06 * W, ay = 0.88 * H;
  const bx = 0.8 * W, by = -0.02 * H;
  const len = Math.hypot(bx - ax, by - ay);
  const ux = (bx - ax) / len, uy = (by - ay) / len; // along the band
  const nx = -uy, ny = ux; // across it
  const bw = Math.max(115, diag * 0.166); // band half-width (A.1: ~28% wider)
  // uneven density along the band: a few slow waves with random phases
  const ph = [rand(0, 6), rand(0, 6), rand(0, 6)];
  const density = (t: number) =>
    Math.max(0, Math.sin(Math.PI * Math.min(1, t * 0.85 + 0.12))) ** 0.8 * // fuller towards the lower-left end
    (1.15 - 0.35 * t) *
    (0.55 + 0.25 * Math.sin(t * 7 + ph[0]) + 0.15 * Math.sin(t * 13 + ph[1]) + 0.1 * Math.sin(t * 23 + ph[2]));
  const at = (t: number, across: number) => [ax + ux * len * t + nx * across, ay + uy * len * t + ny * across];

  g.globalCompositeOperation = 'lighter';
  // soft glow
  for (let i = 0; i < 90; i++) {
    const t = Math.random();
    const k = density(t);
    if (k <= 0.05) continue;
    const [x, y] = at(t, bell() * bw * 0.55);
    const r = bw * rand(0.35, 0.75);
    const warm = Math.random() < 0.15; // a breath of apricot in the core, never pink
    const col = warm ? '236,200,176' : Math.random() < 0.5 ? '214,214,240' : '196,204,236';
    const a = 0.022 * k;
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, `rgba(${col},${a})`);
    grad.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = grad;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }
  // star dust packed into the band
  const dust = Math.round((len * bw) / 55);
  for (let i = 0; i < dust; i++) {
    const t = Math.random();
    const k = density(t);
    if (Math.random() > k) continue;
    const [x, y] = at(t, bell() * bw * 0.75);
    const r = Math.random() < 0.9 ? rand(0.25, 0.55) : rand(0.55, 0.85);
    const tint = Math.random();
    const col = tint < 0.7 ? '235,236,250' : tint < 0.9 ? '205,218,255' : '250,226,206';
    g.fillStyle = `rgba(${col},${rand(0.18, 0.55)})`;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }
  // A.1: star dust spilling out of the band into the lower-left, so the bottom half isn't empty
  const spill = Math.round((W * H) / 900);
  for (let i = 0; i < spill; i++) {
    const x = Math.pow(Math.random(), 1.6) * W * 0.7;
    const y = H - Math.pow(Math.random(), 1.6) * H * 0.75;
    g.fillStyle = `rgba(232,236,252,${rand(0.12, 0.4).toFixed(3)})`;
    g.beginPath();
    g.arc(x, y, Math.random() < 0.9 ? rand(0.25, 0.5) : rand(0.5, 0.8), 0, Math.PI * 2);
    g.fill();
  }

  // dark lanes: dust that hides the light, in a few broken stretches
  g.globalCompositeOperation = 'destination-out';
  const laneOff = rand(-0.12, 0.12) * bw;
  for (let i = 0; i < 70; i++) {
    const t = rand(0.12, 0.88);
    if (Math.sin(t * 9 + ph[1]) < 0.1) continue; // broken, not one long stripe
    const [x, y] = at(t, laneOff + bell() * bw * 0.12);
    const r = bw * rand(0.08, 0.2);
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, 'rgba(0,0,0,0.45)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }

  // ── more detail on the edges of the existing nebula (it keeps its own base level in sky.ts)
  g.globalCompositeOperation = 'lighter';
  {
    const size = Math.max(W, H) * 0.6;
    const cx = nebulaLeft ? W * 0.16 : W * 0.8;
    const cy = H * 0.14;
    // the nebula's edges: lavender, blue, violet and (warmer since A.1) peach-pink at about a quarter of them
    const cols = ['150,132,232', '108,124,226', '132,110,214', '242,190,178'];
    for (let i = 0; i < 70; i++) {
      const ang = rand(0, Math.PI * 2);
      const rr = size * rand(0.12, 0.34); // the edges, not the middle
      const x = cx + Math.cos(ang) * rr * 1.25;
      const y = cy + Math.sin(ang) * rr * 0.7;
      const r = size * rand(0.025, 0.07);
      const warm = i % 4 === 3;
      const col = cols[warm ? 3 : Math.floor(Math.random() * 3)];
      const a = rand(0.025, 0.06) * (warm ? 0.72 : 1); // peach is lighter, so less of it: warmer, not brighter
      const grad = g.createRadialGradient(x, y, 0, x, y, r);
      grad.addColorStop(0, `rgba(${col},${a})`);
      grad.addColorStop(1, `rgba(${col},0)`);
      g.fillStyle = grad;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    }
  }

  // ── one far-away galaxy, in the emptier corner: a bright core and a hint of spiral
  {
    const gx = W * (small ? 0.78 : 0.84);
    const gy = H * 0.74;
    const R = Math.max(26, Math.min(55, diag * 0.0264)); // A.1: ~20% bigger
    g.save();
    g.translate(gx, gy);
    g.rotate(rand(-0.6, 0.6));
    g.scale(1, 0.42); // seen at a slant
    const core = g.createRadialGradient(0, 0, 0, 0, 0, R);
    core.addColorStop(0, 'rgba(248,240,226,0.42)'); // A.1: a slightly clearer core
    core.addColorStop(0.1, 'rgba(236,230,238,0.2)');
    core.addColorStop(0.45, 'rgba(196,200,236,0.05)');
    core.addColorStop(1, 'rgba(196,200,236,0)');
    g.fillStyle = core;
    g.beginPath();
    g.arc(0, 0, R, 0, Math.PI * 2);
    g.fill();
    // two faint arms
    for (let arm = 0; arm < 2; arm++) {
      for (let k = 0; k < 140; k++) {
        const th = (k / 140) * Math.PI * 2.2;
        const r = R * 0.12 * Math.exp(0.33 * th);
        if (r > R) break;
        const a = th + arm * Math.PI;
        const x = Math.cos(a) * r + bell() * R * 0.05;
        const y = Math.sin(a) * r + bell() * R * 0.05;
        g.fillStyle = `rgba(214,218,246,${(0.08 * (1 - r / R)).toFixed(3)})`;
        g.beginPath();
        g.arc(x, y, rand(0.4, 1.1), 0, Math.PI * 2);
        g.fill();
      }
    }
    g.restore();
  }

  // ── a few bright stars with thin spikes (few, so the tappable stars still stand apart)
  {
    const n = small ? 2 : 4;
    let placed = 0, tries = 0;
    while (placed < n && tries++ < 200) {
      const x = rand(0.04, 0.96) * W;
      const y = rand(0.05, 0.75) * H;
      // not over the words, the tag or the dial
      if (Math.abs(x - W * 0.5) < W * 0.3 && Math.abs(y - H * 0.44) < H * 0.18) continue;
      if (x < 360 && y < 70) continue;
      if (x > W - 110 && y > H * 0.2 && y < H * 0.8) continue;
      placed++;
      const L = rand(4, 7);
      const warm = Math.random() < 0.3;
      const col = warm ? '255,236,214' : '230,236,255';
      const dot = g.createRadialGradient(x, y, 0, x, y, 3);
      dot.addColorStop(0, `rgba(${col},0.7)`);
      dot.addColorStop(1, `rgba(${col},0)`);
      g.fillStyle = dot;
      g.beginPath();
      g.arc(x, y, 3, 0, Math.PI * 2);
      g.fill();
      g.lineWidth = 0.6;
      for (const [dx, dy] of [[1, 0], [0, 1]]) {
        const s = g.createLinearGradient(x - dx * L, y - dy * L, x + dx * L, y + dy * L);
        s.addColorStop(0, `rgba(${col},0)`);
        s.addColorStop(0.5, `rgba(${col},0.32)`);
        s.addColorStop(1, `rgba(${col},0)`);
        g.strokeStyle = s;
        g.beginPath();
        g.moveTo(x - dx * L, y - dy * L);
        g.lineTo(x + dx * L, y + dy * L);
        g.stroke();
      }
    }
  }
  g.globalCompositeOperation = 'source-over';
  // ── A.1: more colours in the night: lavender haze, a very faint mint-aqua, peach at some edges,
  //    and a thin peach haze lower-right (inward from the galaxy) to balance the top
  {
    const haze = (cx: number, cy: number, spread: number, n: number, cols: string[], aMin: number, aMax: number, rMin: number, rMax: number, stretch = 1.3) => {
      for (let i = 0; i < n; i++) {
        const x = cx + bell() * spread * stretch;
        const y = cy + bell() * spread * 0.7;
        const r = Math.max(W, H) * rand(rMin, rMax);
        const col = cols[Math.floor(Math.random() * cols.length)];
        const a = rand(aMin, aMax);
        const grad = g.createRadialGradient(x, y, 0, x, y, r);
        grad.addColorStop(0, `rgba(${col},${a})`);
        grad.addColorStop(0.5, `rgba(${col},${a * 0.4})`);
        grad.addColorStop(1, `rgba(${col},0)`);
        g.fillStyle = grad;
        g.beginPath();
        g.arc(x, y, r, 0, Math.PI * 2);
        g.fill();
      }
    };
    const LAV = '176,156,240', MINT = '150,222,214', PEACH = '250,198,166', BLUE = '120,140,230';
    const ncx = nebulaLeft ? W * 0.16 : W * 0.8;
    const ncy = H * 0.14;
    const S = Math.max(W, H);
    haze(ncx, ncy, S * 0.14, 10, [LAV, LAV, BLUE], 0.03, 0.06, 0.08, 0.16); // lavender haze in the nebula
    haze(ncx + (nebulaLeft ? 1 : -1) * S * 0.12, ncy + S * 0.05, S * 0.08, 5, [MINT], 0.018, 0.035, 0.06, 0.12); // a breath of mint
    haze(ncx + (nebulaLeft ? 1 : -1) * S * 0.2, ncy - S * 0.02, S * 0.06, 4, [PEACH], 0.02, 0.04, 0.05, 0.1); // peach at an edge
    // the peach haze lower-right, a little in from the galaxy
    // many faint, smaller puffs spread wide and stretched sideways, so it reads as haze, not a ball
    haze(W * (small ? 0.62 : 0.7), H * 0.68, S * 0.12, 22, [PEACH, PEACH, PEACH, LAV], 0.01, 0.024, 0.035, 0.08, 1.9);
  }

  quietZones(g, W, H, small);

  // ── star dust over the whole sky, two depths; these drift very slowly
  const dustLayer = (count: number, rMin: number, rMax: number, aMin: number, aMax: number) => {
    const { c, g: d } = canvasFor(W, H, scale);
    for (let i = 0; i < count; i++) {
      d.fillStyle = `rgba(232,236,252,${rand(aMin, aMax).toFixed(3)})`;
      d.beginPath();
      d.arc(Math.random() * W, Math.random() * H * 0.95, rand(rMin, rMax), 0, Math.PI * 2);
      d.fill();
    }
    quietZones(d, W, H, small);
    return c;
  };
  const area = (W * H) / (1440 * 900);
  const dustFar = dustLayer(Math.round(900 * area), 0.22, 0.42, 0.14, 0.34);
  const dustNear = dustLayer(Math.round(260 * area), 0.4, 0.7, 0.18, 0.4);

  return { still, dustFar, dustNear, W, H };
}

/** draw the deep sky at this depth; dust drifts sideways very slowly (not under reduced motion) */
export function drawDeep(ctx: CanvasRenderingContext2D, deep: DeepSky, depth: number, now: number, still: boolean, W: number, H: number) {
  if (depth <= 0.002) return;
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.globalAlpha = depth;
  ctx.drawImage(deep.still, 0, 0, W, H);
  // A.1: around midnight only, a second soft pass (+~18% at 00:00, ~+0.5% at 22:00 and 02:00)
  const boost = 0.18 * depth ** 4;
  if (boost > 0.003) {
    ctx.globalAlpha = boost;
    ctx.drawImage(deep.still, 0, 0, W, H);
  }
  const drift = (layer: HTMLCanvasElement, pxPerSec: number, a: number) => {
    ctx.globalAlpha = depth * a;
    const off = still ? 0 : ((now / 1000) * pxPerSec) % W;
    ctx.drawImage(layer, -off, 0, W, H);
    if (off > 0) ctx.drawImage(layer, W - off, 0, W, H);
  };
  drift(deep.dustFar, 0.06, 1); // ~1 px every 17 s
  drift(deep.dustNear, 0.14, 1); // a little nearer, a little quicker
  ctx.restore();
}
