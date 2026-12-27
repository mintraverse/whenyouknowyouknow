/**
 * The six skies: Original and five others, one a day (daily.ts chooses). Picked by Mintra and พี่เมฆ, 2026-12-24.
 *
 * A palette is not a new sky. It leans the five bands of the usual gradient (top, mid, two seam bands, horizon)
 * towards other hues, key hour by key hour, before the usual blending from hour to hour. Two rules keep it our sky:
 *   - each band keeps its own lightness (OKLab): only the hue and how colourful it is move, so no hour gets
 *     darker or paler, and the words read as they do on Original (two evenings have a touch more light:
 *     the top of Aqua Dream, and Golden Hour above the horizon, mostly where no words are);
 *   - every key from 19:12 to 04:30 is left alone, so the night is exactly the usual one.
 * Clouds, sun, rainbow, moon and stars are never touched.
 */
import type { PaletteId } from './daily';
import type { Band, Recolour, RGB } from './sky';

type Bands = Record<Band, string>;
interface Palette { id: PaletteId; morning: Bands; day: Bands; sunset: Bands; touch?: Record<number, Touches> }
/** a last touch at one key hour, band by band: to = another hue, soft = how much of the band's colourfulness stays, lift = a little more light */
interface Touch { to?: string; soft?: number; lift?: number }
type Touches = Partial<Record<Band, Touch>>;
const bands = (top: string, mid: string, s1: string, s2: string, hor: string): Bands => ({ top, mid, s1, s2, hor });

/** Aqua Dream's evening: airy up high, not a deep teal; the peach below stays */
const AIRY: Touches = { top: { soft: 0.93, lift: 0.024 }, mid: { soft: 0.95, lift: 0.012 } };
/** Golden Hour's sunset: rose melting into pale champagne. The light climbs a little higher than usual, where no words
 *  are; low down, behind the white words, it stays about as light as the usual sunset */
const CHAMPAGNE: Touches = {
  mid: { lift: 0.01 }, s1: { to: '#F6B6A5', lift: 0.065 }, s2: { to: '#FFC6A2', lift: 0.013 }, hor: { to: '#FFD993', lift: 0.018 },
};
/** …and its twilight: gold turns brown as it gets darker, so it leans back towards rose */
const ROSE_GOLD: Touches = {
  mid: { lift: 0.01 }, s1: { to: '#EEA4A2', lift: 0.045 }, s2: { to: '#FCAE8C', lift: 0.014 }, hor: { to: '#FFBC74', lift: 0.01 },
};

/** where each hour's bands lean to (hue and colourfulness only: how light these are doesn't matter) */
const PALETTES: Palette[] = [
  {
    id: 'peach',
    morning: bands('#5C82BE', '#B9C3DC', '#EBCFCB', '#F8C9B4', '#FBC3A6'),
    day: bands('#3C72B8', '#80B0DE', '#B4CEEA', '#CCD6EC', '#DEDCEA'),
    sunset: bands('#3A5590', '#9088B4', '#D9A0A8', '#F29C8C', '#F98F70'),
  },
  {
    id: 'lavender',
    morning: bands('#6C7CC6', '#B4B6E4', '#CDC0EA', '#DCC6EA', '#E6CBE4'),
    day: bands('#4C6CBE', '#8AA6E0', '#AEBEEC', '#C2CCF2', '#CCD2F4'),
    sunset: bands('#40508E', '#7C78BC', '#A08CD0', '#C096CC', '#D69CC4'),
  },
  {
    id: 'aqua',
    morning: bands('#3A8CC0', '#8CCBDD', '#B0E0E0', '#C8E9DE', '#EDE4CE'),
    day: bands('#1F78B4', '#58B4D8', '#8CD0DE', '#A6DEE4', '#B2E4E6'),
    sunset: bands('#1F6494', '#5AA0C8', '#9CB2DC', '#ECB4AC', '#FAB28C'),
    touch: { 17.2: AIRY, 18: AIRY, 18.6: AIRY, 18.83: AIRY },
  },
  {
    id: 'candy',
    morning: bands('#5488CC', '#AFC4EA', '#E0C6E2', '#F2C4D4', '#F6C6CE'),
    day: bands('#2C78C8', '#68B4EC', '#9CCCF2', '#C0D6F2', '#D6DCF2'),
    sunset: bands('#3A5CA6', '#7E92D0', '#D09CD0', '#EE9CB4', '#F8A09C'),
  },
  {
    id: 'golden',
    morning: bands('#4C80B4', '#A6C2DA', '#E6D8D4', '#F2DCB0', '#F6D898'),
    day: bands('#3472B0', '#7CB2D8', '#B0D2E4', '#C8DCE4', '#D8E0E2'),
    sunset: bands('#3A5C98', '#8490C4', '#D8ACB4', '#F6C6A0', '#FAD48E'),
    touch: { 15.5: { s2: { lift: 0.035 }, hor: { lift: 0.035 } }, 17.2: CHAMPAGNE, 18: CHAMPAGNE, 18.6: ROSE_GOLD, 18.83: ROSE_GOLD },
  },
];

/** how far each key hour leans (0 = the usual sky … 1 = all the way), top → horizon. The sunset leans the most */
type Lean = [from: 'morning' | 'day' | 'sunset', k: Record<Band, number>];
const k = (top: number, mid: number, s1: number, s2: number, hor: number) => ({ top, mid, s1, s2, hor });
const LEAN: Record<number, Lean> = {
  5.6: ['morning', k(0.2, 0.35, 0.45, 0.45, 0.45)],
  6.4: ['morning', k(0.4, 0.65, 0.75, 0.75, 0.75)],
  7.58: ['morning', k(0.4, 0.6, 0.7, 0.75, 0.75)],
  8: ['morning', k(0.4, 0.6, 0.7, 0.7, 0.7)],
  9.5: ['day', k(0.5, 0.5, 0.5, 0.5, 0.5)],
  12: ['day', k(0.5, 0.5, 0.5, 0.5, 0.5)],
  15.5: ['sunset', k(0.25, 0.3, 0.35, 0.35, 0.35)],
  17.2: ['sunset', k(0.5, 0.65, 0.75, 0.75, 0.7)],
  18: ['sunset', k(0.55, 0.7, 0.8, 0.8, 0.75)],
  18.6: ['sunset', k(0.35, 0.5, 0.6, 0.6, 0.55)],
  18.83: ['sunset', k(0.25, 0.35, 0.4, 0.4, 0.4)],
};

// ───────── OKLab: move the hue, keep the lightness ─────────
type Lab = [number, number, number];
const toLin = (v: number) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const toByte = (c: number) => 255 * Math.min(1, Math.max(0, c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055));
/** how light it looks (the one contrast is measured with) */
export const luminance = ([r, g, b]: RGB) => 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
export function lab([r, g, b]: RGB): Lab {
  const [R, G, B] = [toLin(r), toLin(g), toLin(b)];
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}
export function rgb([L, a, b]: Lab): RGB {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    toByte(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    toByte(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    toByte(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  ];
}
const hex = (s: string): RGB => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];

/** what a palette does to one band at one key hour; null = Original, the sky as it always was */
export function recolour(id: PaletteId): Recolour | null {
  const p = PALETTES.find((q) => q.id === id);
  if (!p) return null;
  return (hour, band, c) => {
    const lean = LEAN[hour];
    if (!lean) return c;
    const { to = p[lean[0]][band], soft = 1, lift = 0 } = p.touch?.[hour]?.[band] ?? {};
    const [L, a, b] = lab(c), [, ta, tb] = lab(hex(to)), t = lean[1][band];
    return rgb([L + lift * t, (a + (ta - a) * t) * soft, (b + (tb - b) * t) * soft]);
  };
}
