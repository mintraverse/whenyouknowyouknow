/**
 * A Little Sky to Keep: the picture just taken, as a piece of our own 35 mm film.
 *
 * Only something to look at: the file never hears of it. The sky runs out to the edge and the holes go through the picture
 * itself, so what is seen in them is the real sky behind, still moving. The light that sometimes gets in along the edge is in
 * burn.ts; the colour of what is printed, in ink.ts; what the bars say, in edge.ts; which picture of the roll it is, in roll.ts.
 *
 * Real 35 mm film (KS-1870, in mm): 5.5 of film on each side of the picture; holes 2.8 deep, 2.0 along, corners 0.5, one every
 * 4.75, 2.0 from the edge; the makers' small print lives in that outer 2.0: the film's name on one side; on the other a number
 * every half picture (four holes), 18 · 18A, each followed by a strip of bars about 2.7 holes long, whose inner half beats
 * time and whose outer half says something. Ours keeps those relations, a little lighter.
 */
import { dice, paintBurn, type Span, type Tone } from './burn';
import { edgeCode } from './edge';
import { contrast, css, darker, inkAt, inLight, lin, lum } from './ink';
import type { Frame } from './roll';

const NS = 'http://www.w3.org/2000/svg';
/** how deep the edge is, of the picture's short side: the first that suits the screen; and never less or more than this (px) */
const EDGE = { k: [0.165, 0.15, 0.135], least: 30, most: 104 };
const MM = { edge: 5.49, out: 2.01, deep: 2.794, along: 1.981, r: 0.51, pitch: 4.75, end: 1 };
const f = (x: number) => x.toFixed(2);
const box = (x: number, y: number, a: number, b: number, r: number) => r
  ? `M${f(x + r)} ${f(y)}h${f(a - 2 * r)}a${f(r)} ${f(r)} 0 0 1 ${f(r)} ${f(r)}v${f(b - 2 * r)}a${f(r)} ${f(r)} 0 0 1 ${f(-r)} ${f(r)}h${f(2 * r - a)}a${f(r)} ${f(r)} 0 0 1 ${f(-r)} ${f(-r)}v${f(2 * r - b)}a${f(r)} ${f(r)} 0 0 1 ${f(r)} ${f(-r)}z`
  : `M${f(x)} ${f(y)}h${f(a)}v${f(b)}h${f(-a)}z`;
const railOf = (short: number, k: number) => Math.min(EDGE.most, Math.max(EDGE.least, short * k));

/** the edge for this screen: the first that leaves a picture framed by it its size, or else the last */
function edgeFor(v: HTMLElement, ar: number) {
  const across = ar >= 1, cs = getComputedStyle(v), n = (p: string) => parseFloat(cs.getPropertyValue(p)) || 0;
  const W = v.clientWidth, H = v.clientHeight, low = W > H && H <= 480;
  const sides = n('padding-left') + n('padding-right'), ends = n('padding-top') + n('padding-bottom') - (low ? 10 : 24); // the safe areas
  const under = low ? 54 : 84, asIs = Math.min(0.78 * W - sides, (H - ends - under - (low ? 28 : 40)) * ar, 0.78 * H * ar);
  const roomW = W - sides - 2 * Math.max(15, 0.035 * W), roomH = H - ends - under - (low ? 26 : 28);
  let k = 0;
  for (k of EDGE.k) {
    let w = asIs;
    for (let i = 0; i < 12; i++) {
      const rail = Math.round(railOf(Math.min(w, w / ar), k)), end = Math.max(3, Math.round((rail * MM.end) / MM.edge));
      w = Math.min(asIs, roomW - 2 * (across ? end : rail), (roomH - 2 * (across ? rail : end)) * ar);
    }
    if (w > asIs * 0.97) break;
  }
  return k;
}

/** something printed on the edge: from–to along the strip, its side, and how it's drawn */
interface Piece { side: 0 | 1; span: Span; art: string; size: number; bars: boolean }
const EM = 0.73; // (a mono letter, 0.6 em, and the 0.13 between them. Safari and Chrome measure a spaced text differently)
const NAME = 'A LITTLE SKY · 35MM';

/** the bars (edge.ts): by the holes the clock, out at the edge what they say. Where a step of it falls between two beats it
 *  ties them together, as on real film */
function code(x: number, y: number, long: number, deep: number, no: number, half: 0 | 1, L: number) {
  const m = long / 31, beat = 0.52 * deep, { clock, data } = edgeCode(no, half); let d = '';
  for (const [t, y0, tall] of [[clock, y, beat], [data, y + beat, deep - beat]] as [string, number, number][])
    for (const run of t.matchAll(/1+/g)) {
      // (light spreads less than the slit it came through: each bar a little slimmer than its step)
      const a = Math.max(0, x + (run.index + 0.09) * m), b = Math.min(L, x + (run.index + run[0].length - 0.09) * m);
      if (b - a > 0.3) d += box(a, y0, b - a, tall, 0);
    }
  return d;
}

/** what is printed on this film: `no` its number, `L` × `D` the strip lying down, `out` how deep its printed edge is, `p` from one
 *  hole to the next, `count` how many. It gives up the least important first when there's no room */
function print(no: number, L: number, D: number, out: number, p: number, count: number, across: boolean): Piece[] {
  const two = String(no).padStart(2, '0'), half = `${two}A`, list: Piece[] = [], small = out < 13.5;
  // (never smaller than can be read, as long as it fits between the edge and the holes)
  const size = Math.min(11, Math.max(out * 0.68, Math.min(9, out * 0.8))), big = Math.min(out * 0.92, size * 1.26);
  const long = (t: string, z: number) => (t.length * EM - 0.13) * z, mid = (side: 0 | 1) => (side ? D - out / 2 : out / 2);
  const add = (side: 0 | 1, from: number, to: number, art: string, z: number, bars = false) => {
    if (from < (bars ? -L : 0.2 * p) || to > L + (bars ? L : -0.2 * p)) return;
    if (list.some((o) => o.side === side && from < o.span[1] + 0.12 * p && to > o.span[0] - 0.12 * p)) return;
    list.push({ side, span: [Math.max(0, from), Math.min(L, to)], art, size: z, bars });
  };
  // its name
  const wide = long(NAME, size), x0 = across ? 1.5 * p - (MM.along / MM.pitch) * p / 2 : L - 1.5 * p - wide;
  add(0, x0, x0 + wide, `<text x="${f(x0)}" y="${f(mid(0) + size * 0.365)}" font-size="${f(size)}" xml:space="preserve">${NAME}</text>`, size);
  // a number at the end of its slot, its bars right after it, the next one four holes on
  const start = (count - 7.8) / 2, y = mid(1);
  const number = (k: number, t: string, z: number, arrow: boolean) => {
    const w = long(t, z), x = (start + 4 * k + 1.36) * p - w, far = arrow ? Math.min(1.15 * p, 2.1 * size) : 0;
    const shaft = arrow ? `<path d="M${f(x - far - size * 0.3)} ${f(y - 0.045 * size)}h${f(far - size * 0.45)}v${f(-0.21 * size)}l${f(size * 0.45)} ${f(0.255 * size)}l${f(-size * 0.45)} ${f(0.255 * size)}v${f(-0.21 * size)}h${f(-(far - size * 0.45))}z"/>` : '';
    add(1, x - (arrow ? far + size * 0.3 : 0), x + w, `<text x="${f(x)}" y="${f(y + z * 0.365)}" font-size="${f(z)}"${arrow ? '' : ' class="film__no"'}>${t}</text>${shaft}`, z);
  };
  const bars = (k: 0 | 1) => {
    const x = (start + 4 * k + 1.5) * p, wide = 2.34 * p, deep = out * 0.4;
    if (x < L - 0.6 * p && x + wide > 0.6 * p) add(1, x, x + wide, `<path d="${code(x, y - deep / 2, wide, deep, no, k, L)}"/>`, size, true);
  };
  number(0, two, big, false); number(1, half, size, !small);
  bars(0); if (!small) bars(1);
  return list;
}

/** how much of the ink the bars get: solid as they are, they weigh more than letters */
const BARS = 0.86 * 0.8;
const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;

/** gives the picture its film. The same film, whatever happens to the window meanwhile */
export function dress(v: HTMLElement, sky: HTMLElement, ar: number, film: Frame, tone: Tone | null) {
  undress(v, sky);
  const across = ar >= 1; // the holes run above and below; a tall picture has them left and right (it's the picture that counts, not the screen)
  // exactly where and as large as the photograph by itself
  const { width: w, height: h } = sky.getBoundingClientRect(), u = railOf(Math.min(w, h), edgeFor(v, ar)) / MM.edge;
  if (!(w > 40)) throw new Error('no room for film');
  const L = across ? w : h, D = across ? h : w, count = Math.max(4, Math.round(L / (MM.pitch * u))), pitch = L / count, out = MM.out * u;
  let holes = '';
  for (let i = 0; i < count; i++) for (const y of [out, D - (MM.out + MM.deep) * u]) holes += box((i + 0.5) * pitch - (MM.along * u) / 2, y, MM.along * u, MM.deep * u, MM.r * u);
  // drawn lying down. A tall picture is the same strip stood on its end: its name on the left, its numbers on the right, both
  // read from the bottom up
  const cutOut = (art: string) => (across ? art : `<g transform="translate(${f(w)} 0) rotate(90)">${art}</g>`);
  const stood = (art: string) => (across ? art : `<g transform="translate(0 ${f(h)}) rotate(-90)">${art}</g>`);
  const inPic = (x: number, y: number): [number, number] => (across ? [x / w, y / h] : [y / w, 1 - x / h]);

  const pic = sky.querySelector<HTMLElement>('.print__pic')!;
  const mask = `<svg xmlns="${NS}" width="${f(w)}" height="${f(h)}" viewBox="0 0 ${f(w)} ${f(h)}">${cutOut(`<path fill-rule="evenodd" d="${box(0, 0, L, D, 0)}${holes}"/>`)}</svg>`;
  // (a mask, not a clip: what is held or clicked in a hole is still the picture)
  const cut = `url("data:image/svg+xml,${encodeURIComponent(mask)}") 0 0 / ${f(w)}px ${f(h)}px no-repeat`;
  pic.style.setProperty('mask', cut); pic.style.setProperty('-webkit-mask', cut);

  const pieces = print(film.no, L, D, out, pitch, count, across);

  // the light that got in, on one edge of the film (never on the holes): 0 the top (or left), 1 the other
  const side = (film.seed >>> 9 & 1) as 0 | 1, zone = (MM.out + MM.deep) * u;
  let burn: ReturnType<typeof paintBurn> | null = null;
  if (film.burn) {
    const c = document.createElement('canvas'), first = side === 0;
    c.className = 'film__burn'; c.setAttribute('aria-hidden', 'true');
    burn = paintBurn(c, film.burn, film.level, film.seed, { L, zone, out, along: MM.along * u, count }, across, { s: !across, t: !first }, pieces.filter((q) => q.side === side).map((q) => q.span), tone, (s, t) => inPic(s, side ? D - t : t));
    c.style.cssText = across ? `left:0;width:${f(w)}px;height:${f(zone)}px;top:${first ? 0 : f(h - zone)}${first ? '' : 'px'}` : `top:0;height:${f(h)}px;width:${f(zone)}px;left:${first ? 0 : f(w - zone)}${first ? '' : 'px'}`;
    // cut by the same holes, but a layer of its own, never inside the picture's: there, a browser would scale the picture itself
    // a hair differently, and not one point of the sky may change
    const shift = cut.replace(' 0 0 / ', ` ${across || first ? 0 : f(zone - w)}${across || first ? '' : 'px'} ${!across || first ? 0 : f(zone - h)}${!across || first ? '' : 'px'} / `);
    c.style.setProperty('mask', shift); c.style.setProperty('-webkit-mask', shift);
    sky.append(c);
  }

  /** the sky under a place of the edge (linear) */
  const skyAt = (q: Piece, s: number) => {
    if (!tone) return [0.05, 0.12, 0.3];
    const [a, b] = inPic(s, q.side ? D - out / 2 : out / 2), n = tone.n, X = Math.min(n - 1, Math.max(0, a * n - 0.5)), Y = Math.min(n - 1, Math.max(0, b * n - 0.5)), i = Math.floor(X), j = Math.floor(Y), i2 = Math.min(n - 1, i + 1), j2 = Math.min(n - 1, j + 1), dx = X - i, dy = Y - j;
    return [0, 1, 2].map((k) => { const at = (x: number, y: number) => tone.rgb[(y * n + x) * 3 + k]; return lin((at(i, j) * (1 - dx) + at(i2, j) * dx) * (1 - dy) + (at(i, j2) * (1 - dx) + at(i2, j2) * dx) * dy); });
  };
  /** how light it is under something printed, with the light that got in, in a dozen places */
  const under = (q: Piece) => Array.from({ length: 12 }, (_, i) => {
    const s = q.span[0] + ((i + 0.5) / 12) * (q.span[1] - q.span[0]);
    if (burn && q.side === side) return burn.light(s);
    if (!tone) return 0.2;
    const [a, b] = inPic(s, q.side ? D - out / 2 : out / 2);
    return tone.at[Math.min(tone.n - 1, Math.floor(b * tone.n)) * tone.n + Math.min(tone.n - 1, Math.floor(a * tone.n))];
  });
  /** the one amber on a piece, from its first letter to its last */
  const steps = (q: Piece) => { const [a, b] = q.span, n = Math.max(6, Math.round((b - a) / (q.size * 0.8))); return Array.from({ length: n }, (_, k) => a + (k / (n - 1)) * (b - a)); };

  // darker than the sky, or lighter? One edge, one decision: where its pieces don't agree, all of them go the way in which the
  // hardest one to read is read best
  const alone = pieces.map((q) => darker(steps(q).map((s) => lum(skyAt(q, s)))));
  const mixed = pieces.map((q, i) => pieces.some((o, j) => o.side === q.side && alone[j] !== alone[i]));
  const goesDown = pieces.map((q, i) => {
    if (!mixed[i]) return alone[i];
    const mates = pieces.filter((o) => o.side === q.side);
    const [up, down] = [false, true].map((d) => Math.min(...mates.map((o) => mean(steps(o).map((s) => { const g = skyAt(o, s), k = inkAt(g, d, true), a = k.a * (o.bars ? 0.75 * BARS : 0.87); return contrast(lum(k.c) * a + lum(g) * (1 - a), lum(g)); })))));
    return down >= up;
  });

  // burnt into the film by a small lamp: a little more light here than there, and a breath of it round every letter
  const r = dice(film.seed ^ 0x35), id = `ink${(film.seed >>> 0).toString(36)}`;
  const inked = pieces.map((q, i) => {
    const [a, b] = q.span, y0 = q.side ? D - out : 0, at = steps(q), n = at.length;
    const much = at.map((s) => (burn && q.side === side ? burn.much(s) : 0));
    // (some of a name may drown in the light that got in, never all of it; a number, hardly)
    const number = q.side === 1 && !q.bars, fades = Math.min(number ? 0.12 : 0.55, 0.3 / Math.max(0.01, mean(much)));
    const inks = at.map((s, k) => inLight(inkAt(skyAt(q, s), goesDown[i], mixed[i]), much[k], burn?.hue ?? [255, 200, 140], number ? 0.26 : 0.55, fades));
    const lamp = Array.from({ length: Math.ceil(n / 2) + 2 }, () => r());
    const stops = inks.map((k, j) => `<stop offset="${f(j / (n - 1))}" stop-color="${css(k.c)}" stop-opacity="${f(k.a * ((q.bars ? 0.62 : 0.74) + 0.26 * (lamp[j >> 1] + (lamp[(j >> 1) + 1] - lamp[j >> 1]) * (j % 2 ? 0.5 : 0))))}"/>`).join('');
    return `<g class="film__piece" data-on="${goesDown[i] ? 'light' : 'dark'}" style="--light:${f(Math.min(1, mean(under(q))))}"><defs><linearGradient id="${id}${i}" gradientUnits="userSpaceOnUse" x1="${f(a)}" y1="0" x2="${f(b)}" y2="0">${stops}</linearGradient>`
      + `<filter id="${id}${i}b" filterUnits="userSpaceOnUse" x="${f(a - 8)}" y="${f(y0 - 6)}" width="${f(b - a + 16)}" height="${f(out + 12)}"><feGaussianBlur stdDeviation="${f(q.size * 0.11)}"/></filter></defs>`
      + `<g class="film__ink"${q.bars ? ` style="opacity:${f(BARS)}"` : ''}><g class="film__halo" style="fill:url(#${id}${i})" filter="url(#${id}${i}b)">${q.art}</g><g style="fill:url(#${id}${i})">${q.art}</g></g></g>`;
  }).join('');
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'film'); svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('width', f(w)); svg.setAttribute('height', f(h));
  svg.innerHTML = cutOut(`<path class="film__rim" d="${holes}"/>`) + stood(inked);
  svg.style.setProperty('--light', f(Math.min(1, tone ? edgeLight(tone, across, L, D, pitch, u) : 0.2)));
  sky.append(svg);
  v.dataset.punched = '';
}
export function undress(v: HTMLElement, sky: HTMLElement) {
  sky.querySelector('.film')?.remove();
  const pic = sky.querySelector<HTMLElement>('.print__pic');
  sky.querySelectorAll<HTMLCanvasElement>('.film__burn').forEach((c) => { c.remove(); c.width = c.height = 0; });
  pic?.style.removeProperty('mask'); pic?.style.removeProperty('-webkit-mask');
  delete v.dataset.punched;
}

/** how light the sky is along the first stretch of the edge (the top, or down the right side): what the holes' rims go by */
function edgeLight({ n, at }: Tone, across: boolean, L: number, D: number, pitch: number, u: number) {
  const out = MM.out * u, z = Math.max(5.6, Math.min(11, out * 0.68)), from = 1.5 * pitch - (MM.along * u) / 2, to = from + 24 * z * EM + 1.5 * z;
  let sum = 0, m = 0;
  for (let i = Math.floor((from / L) * n); i < Math.min(n, Math.ceil((to / L) * n)); i++) for (let j = 0; j < Math.max(1, Math.ceil((out / D) * n)); j++) { sum += across ? at[j * n + i] : at[i * n + (n - 1 - j)]; m++; }
  return m ? sum / m : 0.2;
}
