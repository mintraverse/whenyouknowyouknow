/**
 * Weather & Temperature (Mintra, 2026-12-21/22): two cities on the same sky, small lines under the time dial,
 * in the place of `↺ now`, shown only when the time is tapped (page.ts). The data is MET Norway's hourly forecast for the middle of Chiang Mai and Bangkok,
 * fetched by GitHub Actions (scripts/fetch-weather.mjs) into the site's own weather.json: the visitor's browser
 * only reads that file. No visitor location, no third party, no tracking.
 *
 * Icons are drawn here (no emoji, no icon library), Lock-Screen simple: solid warm-white silhouettes,
 * no colour, no glow but a very thin white halo (CSS). No animation on the icons.
 */

export type Sky = 'clear' | 'partly' | 'cloudy' | 'rain';
export type CityWeather = { code: string; name: string; sky: Sky; temp: number; night?: boolean };
/** public/weather.json, as written by scripts/fetch-weather.mjs */
export type Forecast = { fetched: string; cities: { code: string; name: string; hours: { t: string; temp: number; sym: string }[] }[] };

const HOUR = 3600000;

/** MET Norway's symbol_code (e.g. "partlycloudy_night", "lightrainshowers_day", "cloudy") → one of our skies.
 *  fair ("mostly clear") counts as clear, the way Apple Weather shows it (Mintra, 2026-12-22); fog as cloudy;
 *  anything wet (drizzle, showers,
 *  sleet, snow, thunder) as rain. The _day / _night ending picks the sun or the moon. */
export function skyOf(sym: string): { sky: Sky; night?: boolean } {
  const [base, part] = sym.split('_');
  const night = part === 'night' ? true : part === 'day' || part === 'polartwilight' ? false : undefined;
  const sky: Sky =
    base === 'clearsky' || base === 'fair' ? 'clear'
    : base === 'partlycloudy' ? 'partly'
    : base === 'cloudy' || base === 'fog' ? 'cloudy'
    : 'rain';
  return { sky, night };
}

/** the two cities for the hour `at` falls in (the hour starts on the hour in Bangkok, UTC+7), or null if the
 *  forecast doesn't have that hour for both of them */
export function citiesAt(f: Forecast, at: number): { cities: CityWeather[]; hour: number } | null {
  const hour = at - (at % HOUR);
  const cities: CityWeather[] = [];
  for (const c of f.cities ?? []) {
    const h = c.hours?.find((x) => Date.parse(x.t) === hour);
    if (!h || typeof h.temp !== 'number' || !h.sym) return null;
    cities.push({ code: c.code, name: c.name, temp: h.temp, ...skyOf(h.sym) });
  }
  return cities.length === 2 ? { cities, hour } : null;
}

/** "01:00", the hour in Bangkok */
export const bangkokHour = (hour: number) =>
  new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Bangkok', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(hour);

let uid = 0;

// a soft cloud, about 12 wide, its flat base on y = 12.6
const CLOUD = 'M5.1 12.6H11.7A2.55 2.55 0 0 0 12.05 7.53 3.75 3.75 0 0 0 4.85 6.85 2.9 2.9 0 0 0 5.1 12.6Z';
// the same cloud lifted a little, to leave room for the rain under it
const CLOUD_RAIN = 'M5.1 10.9H11.7A2.55 2.55 0 0 0 12.05 5.83 3.75 3.75 0 0 0 4.85 5.15 2.9 2.9 0 0 0 5.1 10.9Z';
// the same cloud, a little smaller and lower right, for "partly cloudy"
const CLOUD_SMALL = 'M6.6 13.4H12.2A2.2 2.2 0 0 0 12.5 9.04 3.2 3.2 0 0 0 6.36 8.46 2.48 2.48 0 0 0 6.6 13.4Z';

const rays = (cx: number, cy: number, r1: number, r2: number, angles: number[]) =>
  angles
    .map((a) => {
      const t = (a * Math.PI) / 180;
      const f = (n: number) => n.toFixed(2);
      return `<line x1="${f(cx + r1 * Math.sin(t))}" y1="${f(cy - r1 * Math.cos(t))}" x2="${f(cx + r2 * Math.sin(t))}" y2="${f(cy - r2 * Math.cos(t))}"/>`;
    })
    .join('');

// a crescent: a full disc with a bite taken out of its upper right
const crescent = (cx: number, cy: number, r: number) => {
  const f = (n: number) => n.toFixed(2);
  // outer arc from top-ish around the left to bottom-ish, inner arc back
  const a1 = { x: cx + r * 0.42, y: cy - r * 0.91 };
  const a2 = { x: cx + r * 0.91, y: cy + r * 0.42 };
  return `M${f(a1.x)} ${f(a1.y)}A${f(r)} ${f(r)} 0 1 0 ${f(a2.x)} ${f(a2.y)}A${f(r * 0.78)} ${f(r * 0.78)} 0 0 1 ${f(a1.x)} ${f(a1.y)}Z`;
};

// a small four-point star (soft curved sides), solid, like the sparkles elsewhere on the page
const star4 = (cx: number, cy: number, r: number) => {
  const f = (n: number) => n.toFixed(2);
  const k = r * 0.22;
  return `M${f(cx)} ${f(cy - r)}Q${f(cx + k)} ${f(cy - k)} ${f(cx + r)} ${f(cy)}Q${f(cx + k)} ${f(cy + k)} ${f(cx)} ${f(cy + r)}Q${f(cx - k)} ${f(cy + k)} ${f(cx - r)} ${f(cy)}Q${f(cx - k)} ${f(cy - k)} ${f(cx)} ${f(cy - r)}Z`;
};

/** the icon for a sky, by day or by night (clear and partly cloudy change; cloudy and rain don't).
 *  Monochrome, Lock-Screen style (Mintra, 2026-12-21): solid warm-white silhouettes that read at 15 px. */
export function weatherIcon(sky: Sky, night: boolean): string {
  const id = `wx${++uid}`;
  let body = '';
  if (sky === 'clear' && !night) {
    body = `<circle cx="8" cy="8" r="3.3"/><g class="wx__rays">${rays(8, 8, 5.2, 6.7, [0, 45, 90, 135, 180, 225, 270, 315])}</g>`;
  } else if (sky === 'clear') {
    // a clear night: the crescent, a little to the left, and two small four-point stars at its upper right
    body = `<path d="${crescent(7, 8.6, 4.8)}"/><path d="${star4(12.4, 3.4, 1.9)}"/><path d="${star4(14.1, 7.6, 1.2)}"/>`;
  } else if (sky === 'partly') {
    // the sun (or moon) behind a solid cloud, a thin gap of sky cut around the cloud so both shapes read
    const behind = night
      ? `<path d="${crescent(6.4, 6.2, 4.1)}"/>`
      : `<circle cx="6.6" cy="6.3" r="2.8"/><g class="wx__rays">${rays(6.6, 6.3, 4.4, 5.6, [270, 315, 0, 45, 225])}</g>`;
    body =
      `<defs><mask id="${id}" maskUnits="userSpaceOnUse" x="-2" y="-2" width="20" height="20">` +
      `<rect x="-2" y="-2" width="20" height="20" fill="#fff"/><path d="${CLOUD_SMALL}" fill="#000" stroke="#000" stroke-width="2.4"/></mask></defs>` +
      `<g mask="url(#${id})">${behind}</g><path d="${CLOUD_SMALL}"/>`;
  } else if (sky === 'cloudy') {
    body = `<path d="${CLOUD}"/>`;
  } else {
    body =
      `<path d="${CLOUD_RAIN}"/>` +
      `<g class="wx__rain"><line x1="6" y1="13.1" x2="5.4" y2="14.9"/><line x1="8.6" y1="13.1" x2="8" y2="14.9"/><line x1="11.2" y1="13.1" x2="10.6" y2="14.9"/></g>`;
  }
  return `<svg class="wx__icon" viewBox="0 0 16 16" aria-hidden="true" focusable="false">${body}</svg>`;
}

const SAY: Record<Sky, string> = { clear: 'clear', partly: 'partly cloudy', cloudy: 'cloudy', rain: 'rain' };

/** fill the weather block: one row per city, columns lined up (CSS grid on the block) */
export function paintWeather(el: HTMLElement, cities: CityWeather[], night: boolean) {
  el.innerHTML = cities
    .map(
      (c) =>
        `<span class="wx__code" aria-hidden="true">${c.code}</span>` +
        weatherIcon(c.sky, c.night ?? night) +
        `<span class="wx__temp" aria-hidden="true">${Math.round(c.temp)}°</span>`,
    )
    .join('');
  // one sentence for screen readers
  const said = cities.map((c) => `${c.name}, ${SAY[c.sky]}, ${Math.round(c.temp)} degrees`).join('; ');
  el.setAttribute('aria-label', said);
}
