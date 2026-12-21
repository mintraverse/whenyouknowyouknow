// Weather for two cities on one sky (Phase 2, Mintra 2026-12-22): hourly forecasts for Chiang Mai and Bangkok
// from MET Norway's Locationforecast 2.0, written to public/weather.json for the page to read from its own site.
// The visitor's browser never talks to MET Norway: no visitor location, no third party, no tracking.
//
// Runs in GitHub Actions (every 6 hours, and on every deploy) right before `npm run build`. It follows
// MET Norway's terms (https://api.met.no/doc/TermsOfService):
//   - an identifying User-Agent with a way to reach us (the repo);
//   - coordinates with at most 4 decimals;
//   - never ask again before the `Expires` time of the last answer; then ask with If-Modified-Since
//     (identical to the last Last-Modified), so an unchanged forecast comes back as a short 304;
//   - outside the Nordic region, the same request no more often than every 3rd hour (the schedule: every 6 h);
// The last answer is remembered without committing anything: the script reads the weather.json that is live on
// the site now (WEATHER_PREV_URL), or the local public/weather.json when run on a laptop.
//
// It never fails the deploy: if MET Norway can't be reached, the last forecast is kept (if it still has hours
// ahead), and if there is nothing usable the file is simply left out, and the page hides the weather.
//
// Data: MET Norway, CC BY 4.0 (and NLOD 2.0). We keep only the hourly temperature and symbol, and the page
// rounds the temperature and draws its own icons, so the credit says "Based on data from MET Norway".

import { readFile, writeFile, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const OUT = fileURLToPath(new URL('../public/weather.json', import.meta.url));
const UA = 'whenyouknowyouknow/1.0 github.com/mintraverse/whenyouknowyouknow';
const API = 'https://api.met.no/weatherapi/locationforecast/2.0/compact';
const KEEP_HOURS = 60; // hourly steps ahead (MET gives ~2.5 days of hourly steps): a missed run or several is fine

// the middle of each city (fixed: never the visitor's location)
const CITIES = [
  { code: 'CNX', name: 'Chiang Mai', lat: 18.7883, lon: 98.9853 },
  { code: 'BKK', name: 'Bangkok', lat: 13.7563, lon: 100.5018 },
];

const now = Date.now();
const log = (...a) => console.log('[weather]', ...a);

async function previous() {
  try {
    return JSON.parse(await readFile(OUT, 'utf8'));
  } catch {}
  const url = process.env.WEATHER_PREV_URL;
  if (!url) return null;
  try {
    const r = await fetch(url, { headers: { 'cache-control': 'no-cache' } });
    if (r.ok) return await r.json();
    log('no previous file at', url, r.status);
  } catch (e) {
    log('previous file unreachable:', e.message);
  }
  return null;
}

/** keep what the page needs: from the start of this hour on, hourly, temperature + symbol */
function hoursFrom(json) {
  const from = now - (now % 3600000);
  const out = [];
  for (const step of json?.properties?.timeseries ?? []) {
    const t = Date.parse(step.time);
    const temp = step.data?.instant?.details?.air_temperature;
    const sym = step.data?.next_1_hours?.summary?.symbol_code;
    if (!(t >= from) || typeof temp !== 'number' || !sym) continue;
    out.push({ t: step.time, temp, sym });
    if (out.length >= KEEP_HOURS) break;
  }
  return out;
}

async function city(c, before) {
  const keep = before && { ...before, hours: before.hours.filter((h) => Date.parse(h.t) >= now - 3600000) };
  if (keep && keep.expires && Date.parse(keep.expires) > now) {
    log(c.code, 'still fresh until', keep.expires, '(not asking)');
    return keep;
  }
  const url = `${API}?lat=${c.lat.toFixed(4)}&lon=${c.lon.toFixed(4)}`;
  const headers = { 'User-Agent': UA, Accept: 'application/json' };
  if (keep?.lastModified) headers['If-Modified-Since'] = keep.lastModified;
  try {
    const r = await fetch(url, { headers });
    const expires = r.headers.get('expires') ? new Date(r.headers.get('expires')).toISOString() : null;
    if (r.status === 304 && keep) {
      log(c.code, '304 not modified; next ask after', expires);
      return { ...keep, expires };
    }
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const json = await r.json();
    const hours = hoursFrom(json);
    log(c.code, r.status, hours.length, 'hours, model run', json.properties?.meta?.updated_at, '; next ask after', expires);
    return {
      code: c.code,
      name: c.name,
      updated: json.properties?.meta?.updated_at ?? null,
      lastModified: r.headers.get('last-modified'),
      expires,
      hours,
    };
  } catch (e) {
    log(c.code, 'could not fetch:', e.message, keep ? '(keeping the last forecast)' : '(no forecast)');
    return keep && keep.hours.length ? keep : null;
  }
}

try {
  const prev = await previous();
  const cities = [];
  for (const c of CITIES) {
    const before = prev?.cities?.find((p) => p.code === c.code && Array.isArray(p.hours));
    const got = await city(c, before);
    if (got?.hours.length) cities.push(got);
  }
  if (cities.length === CITIES.length) {
    await writeFile(
      OUT,
      JSON.stringify({
        source: 'Based on data from MET Norway (api.met.no), Locationforecast 2.0',
        licence: 'CC BY 4.0, https://creativecommons.org/licenses/by/4.0/ (and NLOD 2.0)',
        changes: 'hourly temperature and symbol only; the page rounds temperatures and draws its own icons',
        fetched: new Date(now).toISOString(),
        cities,
      }) + '\n',
    );
    log('wrote', OUT);
  } else {
    // both or nothing: the two cities always show together
    await rm(OUT, { force: true });
    log('not enough data: weather.json left out, the page hides the weather');
  }
} catch (e) {
  log('unexpected:', e.message, '(the deploy goes on without weather)');
  await rm(OUT, { force: true }).catch(() => {});
}
