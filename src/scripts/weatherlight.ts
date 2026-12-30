/**
 * The day's light in the weather (Mintra + พี่เมฆ, 2026-12-30). "Rain should be felt through the light."
 *
 * The weather used to change only how many clouds there are. Here the light by day knows about it as well:
 *   B1  the sun's own glow: softer behind cloud, hardly there in the rain, and nothing amber left of it after a rainy sunset
 *   B2  the air (R3, chosen by Mintra + พี่เมฆ): no colour of its own at all: the day's palette, only softer, airier and more silvery
 *   B3  the shafts and the golden lining (quiet.ts): half as strong when it's cloudy, none in the rain
 *
 * Not a filter over the picture: each height of the sky, and the light on the clouds, gives up a share of the colour every day
 * has (OKLab) and keeps the rest of the day's palette. How light each is hardly moves, so nothing gets dark.
 * Clear, and no forecast at all, is the sky as it was, to the pixel. So is the night: by 19:00 of the painted sky, when the
 * Blue Hour is full, nothing of it is left, and in the morning it begins as the Blue Hour ends. 1 January and 31 May keep the
 * light they were made with.
 */
import { lab, rgb } from './palettes';
import type { CloudWeather, RGB, SkyState } from './sky';

/** how much of Cloudy's colour is used (Mintra + พี่เมฆ, 2026-12-30), so that a cloudy day and a rainy one read a little apart */
const CLOUDY_MUCH = 0.7;

type Part = 'top' | 'mid' | 's1' | 's2' | 'hor' | 'cTop' | 'cBot';
/**
 * R3: "Daily Palette determines the character of the sky. Weather determines the quality of its light." (Mintra, 2026-12-30)
 * No hue is named here. A share of the usual sky's own colour goes (for warm ones, less of it), and there is more light.
 * The top of a cloudy or a rainy sky stays as deep as on a clear day: the name and the camera are up there, in white.
 */
interface Own { soft: Record<Part, [share: number, light: number]>; warm: [share: number, light: number]; rim: number; shade: number; veil: number }
const OWN: Record<'partly' | 'cloudy' | 'rain', Own> = {
  partly: {
    soft: { top: [0.03, 0.004], mid: [0.03, 0], s1: [0.02, 0], s2: [0.02, 0], hor: [0.02, 0], cTop: [0, 0], cBot: [0, 0] },
    warm: [0.02, 0], rim: 0.95, shade: 0.01, veil: 0.01,
  },
  cloudy: {
    soft: { top: [0.2, 0], mid: [0.2, 0], s1: [0.16, -0.006], s2: [0.12, -0.005], hor: [0.08, 0], cTop: [0.2, -0.004], cBot: [0.2, -0.004] },
    warm: [0.12, 0.014], rim: 0.72, shade: 0.1, veil: 0.07,
  },
  rain: {
    soft: { top: [0.3, 0], mid: [0.3, -0.004], s1: [0.25, -0.012], s2: [0.2, -0.01], hor: [0.1, 0], cTop: [0.3, -0.008], cBot: [0.3, -0.016] },
    warm: [0.24, 0.03], rim: 0.4, shade: 0.12, veil: 0.12,
  },
};
/** B1: how much of the sun's glow gets through */
const SUN = { partly: 0.95, cloudy: 0.6, rain: 0.35 };
/** B3: how much of the shafts and the golden lining */
const SHAFTS = { partly: 1, cloudy: 0.5, rain: 0 };

const smooth = (t: number) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
const ramp = (h: number, a: number, b: number) => smooth((h - a) / (b - a));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** the day's share of it: 0 at night and in the full Blue Hour, 1 all day */
export const dayShare = (h: number) => ramp(h, 5.26, 6) * (1 - ramp(h, 18.5, 19));

type Weights = { partly: number; cloudy: number; rain: number };
const PARTS: Part[] = ['top', 'mid', 's1', 's2', 'hor', 'cTop', 'cBot'];

function leaned(c: RGB, usual: RGB, part: Part, owns: [Own, number][]): RGB {
  const [L, a, b] = lab(c), [, ua, ub] = lab(usual);
  // how warm it is: along peach and gold, by how colourful it is there
  const warm = part === 'cTop' ? 0 : ramp(a * 0.5 + b * 0.866, 0.012, 0.07);
  let l = L, x = a, y = b;
  for (const [O, w] of owns) {
    // taken only from the colour every day has (the usual sky's): what makes this palette its own is left whole. Less of it
    // where the sky is darker, where little colour would be grey
    const share = lerp(O.soft[part][0], O.warm[0], warm) * lerp(0.4, 1, ramp(L, 0.36, 0.62)) * w;
    x -= ua * share; y -= ub * share;
    l += lerp(O.soft[part][1], O.warm[1], warm) * w;
  }
  return rgb([Math.min(1, l), x, y]);
}

export function createWeatherLight() {
  const now: Weights = { partly: 0, cloudy: 0, rain: 0 }, from: Weights = { ...now };
  let want: CloudWeather | null | undefined, t = 1, long = 1, on = 1;

  /** ms: how long a change of weather takes. quick: nobody saw the sky before this frame */
  function step(dt: number, weather: CloudWeather | null, ms: number, quick: boolean, rest: boolean) {
    if (weather !== want) { want = weather; Object.assign(from, now); t = 0; long = Math.max(1, ms); }
    t = quick ? 1 : Math.min(1, t + dt / long);
    const k = smooth(t);
    for (const w of ['partly', 'cloudy', 'rain'] as const) now[w] = lerp(from[w], +(want === w), k);
    const near = (v: number, to: number) => (quick ? to : Math.abs(to - v) < 0.0005 ? to : v + (to - v) * Math.min(1, dt / 4000));
    on = near(on, +!rest);
  }

  const some = <T>(all: [T, number][]) => all.filter(([, w]) => w > 0.0002);
  const its = (d: number) => some<Own>([[OWN.partly, now.partly * d], [OWN.cloudy, now.cloudy * d * CLOUDY_MUCH], [OWN.rain, now.rain * d]]);
  /** B2: the sky in this weather */
  function air(s: SkyState, usualAt: (h: number) => SkyState): SkyState {
    const d = dayShare(s.hour) * on;
    if (d * (now.partly + now.cloudy + now.rain) < 0.0005) return s;
    const owns = its(d);
    const out = { ...s }, usual = usualAt(s.hour);
    for (const p of PARTS) out[p] = leaned(s[p], usual[p], p, owns);
    const bright = ramp(s.cA, 0.7, 0.9);
    for (const [A, w] of owns) { out.rim -= s.rim * (1 - A.rim) * w; out.shade += A.shade * w * bright; }
    return out;
  }
  /** …and the light that comes from everywhere: wide and even, low by the horizon, under the words rather than behind them */
  function veil(ctx: CanvasRenderingContext2D, s: SkyState, W: number, H: number, x: number) {
    const d = dayShare(s.hour) * on * ramp(s.cA, 0.55, 0.88);
    for (const [{ veil: a }, w] of its(1)) {
      const k = a * w * d;
      if (k < 0.002) continue;
      const c = s.hor.map((v) => Math.round(lerp(v, 255, 0.5)));
      const cx = lerp(W / 2, x, 0.45), cy = H * 0.98, rx = Math.max(W * 0.85, H * 0.6), ry = H * 0.6;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(rx, ry);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      for (let i = 0; i <= 8; i++) g.addColorStop(i / 8, `rgba(${c.join(',')},${(k * (1 - smooth(i / 8))).toFixed(4)})`);
      ctx.fillStyle = g;
      ctx.fillRect(-cx / rx, -cy / ry, W / rx, H / ry);
      ctx.restore();
    }
  }
  /** B1: how much of the sun's own glow is there at this hour. Behind cloud it comes back as the sun gets low and shines in
   *  under them, so the light after the sunset (afterglow.ts) is as approved; in the rain it's gone by then */
  function sun(h: number) {
    const low = ramp(h, 17.2, 18.6), k = on;
    const less = now.partly * (1 - SUN.partly) * (1 - low) + now.cloudy * (1 - SUN.cloudy) * (1 - low) + now.rain * (1 - SUN.rain * (1 - ramp(h, 18, 18.75)));
    return 1 - less * k;
  }
  /** B3: how much of the shafts and the golden lining */
  const shafts = () => 1 - on * (now.partly * (1 - SHAFTS.partly) + now.cloudy * (1 - SHAFTS.cloudy) + now.rain * (1 - SHAFTS.rain));
  return { step, air, veil, sun, shafts, get now() { return { ...now, on }; } };
}
