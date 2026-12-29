/**
 * A Little Sky to Keep: the colour of what is printed on the film.
 *
 * One Vintage Amber for the whole roll and for everything on it: the name, the numbers, the arrow, the bars. What changes is
 * how it is seen: lifted a little on a dark sky, burnt deeper on a light one, always by the same rule and only as far as it
 * takes to be read; and the sky that reached the edge of the film shows in it too, place by place. All of it is worked out
 * once, from the picture that was taken: never from the hour, a palette's name, chance, or the sky still moving behind.
 */
type RGB = [number, number, number];

export const lin = (x: number) => (x /= 255) <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
const back = (x: number) => Math.round(255 * Math.min(1, Math.max(0, x <= 0.0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - 0.055)));
export const lum = (c: number[]) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
export const css = (c: number[]) => `rgb(${back(c[0])} ${back(c[1])} ${back(c[2])})`;
export const contrast = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
const mix = (a: number[], b: number[], t: number) => a.map((x, i) => x + (b[i] - x) * t) as RGB;
const of = (r: number, g: number, b: number): RGB => [lin(r), lin(g), lin(b)];

const AMBER = of(244, 166, 88), PALE = of(255, 226, 190), DEEP = of(122, 46, 4), BURNT = of(82, 26, 0);
/** the same amber, as light as this */
const amber = (l: number): RGB => {
  const own = lum(AMBER), to = l > own ? PALE : DEEP, end = lum(to);
  return mix(AMBER, to, Math.min(1, Math.max(0, (l - own) / (end - own))));
};
/** over this ground, does it have to be darker than the sky to be read? */
export const darker = (ground: number[]) => ground.reduce((a, b) => a + b, 0) / ground.length > 0.27;

/** the amber for one place, and how much of it. `ground`: the sky there (linear); `down`: darker than it, or lighter; `on`: a
 *  dark ink that runs on into a darker sky goes on deepening there, instead of stopping at the deepest amber */
export function inkAt(ground: number[], down: boolean, on: boolean): { c: RGB; a: number } {
  const g = lum(ground);
  const l = down ? Math.min(lum(AMBER), (g + 0.05) / 3.5 - 0.05) : Math.max(lum(AMBER), Math.min(0.68, 3 * (g + 0.05) - 0.05));
  const c = on && down && l < lum(DEEP) ? mix(DEEP, BURNT, Math.min(1, (lum(DEEP) - l) / (lum(DEEP) - lum(BURNT)))) : amber(l);
  // both were light once, on the same film: on a dark sky they add up; where the sky was light already it colours the amber,
  // and there was less left for the little lamp to do
  if (!down) return { c: c.map((x, i) => x + 0.42 * ground[i] * (1 - x)) as RGB, a: 1 };
  return { c: mix(c, ground.map((x) => (x / g) * lum(c)), 0.15), a: 1 - 0.14 * Math.min(1, g / 0.7) };
}
/** the light that got in lies over what is printed as well: a little warmer, a little paler, some of it swallowed */
export const inLight = (ink: { c: RGB; a: number }, much: number, hue: number[], warms: number, fades: number) =>
  ({ c: mix(ink.c, of(hue[0], hue[1], hue[2]), Math.min(0.7, warms * much)), a: ink.a * (1 - fades * Math.min(1, much * 1.25)) });
