// Location → hardiness zone, frost dates and place name.
// Uses free, keyless services that allow browser requests:
//   phzmapi.org            USDA hardiness zone by ZIP code (US)
//   api.bigdatacloud.net   reverse geocoding (coordinates → city, state, ZIP)
//   archive-api.open-meteo.com  30 years of daily low temperatures, for frost dates
//                          and, outside the US, the hardiness zone itself.

const CLIMATE_START = "1991-01-01";
const CLIMATE_END = "2020-12-31"; // same 30-year window the 2023 USDA map uses

export function getBrowserPosition() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error("This browser can't share its location. Enter a ZIP code instead."));
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lon: p.coords.longitude }),
      (err) => reject(new Error(err.code === 1
        ? "Location permission was declined. You can enter a ZIP code instead."
        : "Couldn't get your location. Try again or enter a ZIP code.")),
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 3600_000 },
    );
  });
}

async function getJSON(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${new URL(url).host} answered ${r.status}`);
  return r.json();
}

async function reverseGeocode(lat, lon) {
  try {
    const d = await getJSON(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=en`);
    const code = d.principalSubdivisionCode || "";
    return {
      city: d.city || d.locality || "",
      state: d.principalSubdivision || "",
      stateCode: code.includes("-") ? code.split("-")[1] : "",
      zip: d.postcode || "",
      country: d.countryCode || "",
      countryName: d.countryName || "",
    };
  } catch {
    return { city: "", state: "", stateCode: "", zip: "", country: "", countryName: "" };
  }
}

// Postal place name for a US ZIP (e.g. 94619 → Oakland, CA), from api.zippopotam.us.
async function placeForZip(zip) {
  try {
    const d = await getJSON(`https://api.zippopotam.us/us/${encodeURIComponent(zip.slice(0, 5))}`);
    const pl = d?.places?.[0];
    if (!pl) return null;
    return { city: pl["place name"], state: pl.state, stateCode: pl["state abbreviation"], lat: +pl.latitude, lon: +pl.longitude };
  } catch { return null; }
}

// For profiles saved before city names came from the ZIP code.
export async function refreshPlaceName(p) {
  if (!p?.zip || (p.country && p.country !== "US") || p.nameFromZip) return null;
  const zp = await placeForZip(p.zip);
  return zp ? { ...p, city: zp.city, state: zp.state, stateCode: zp.stateCode, nameFromZip: true } : null;
}

async function usdaZoneForZip(zip) {
  const d = await getJSON(`https://phzmapi.org/${encodeURIComponent(zip)}.json`);
  if (!d || !d.zone) throw new Error("No zone found for that ZIP code.");
  return {
    zone: d.zone,
    range: d.temperature_range ? `${d.temperature_range} °F` : "",
    lat: d.coordinates?.lat, lon: d.coordinates?.lon,
  };
}

// USDA zones: zone 1a starts at -60 °F, each half zone is 5 °F wide.
export function zoneFromExtremeMin(tempF) {
  const steps = Math.floor((tempF + 60) / 5);
  const n = Math.max(0, Math.min(25, steps));
  const zone = Math.floor(n / 2) + 1;
  const half = n % 2 === 0 ? "a" : "b";
  const lo = -60 + n * 5;
  return { zone: `${Math.min(zone, 13)}${half}`, range: `${lo} to ${lo + 5} °F` };
}

function dayOfYear(dateStr) {
  const d = new Date(dateStr + "T12:00:00Z");
  return Math.floor((d - Date.UTC(d.getUTCFullYear(), 0, 0)) / 86400000);
}

function median(xs) {
  const s = [...xs].sort((a, b) => a - b);
  if (!s.length) return null;
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2);
}

function doyLabel(doy) {
  if (doy == null) return null;
  const d = new Date(Date.UTC(2021, 0, doy));
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
}

// Average last spring frost / first fall frost (32 °F), the 50% dates.
export function climateFromDailyMins(times, mins, southern = false) {
  const byYear = new Map();
  times.forEach((t, i) => {
    const y = t.slice(0, 4);
    if (!byYear.has(y)) byYear.set(y, []);
    byYear.get(y).push([dayOfYear(t), mins[i]]);
  });
  const lastSpring = [], firstFall = [], extremes = [];
  let frostFreeYears = 0;
  for (const days of byYear.values()) {
    const valid = days.filter(([, v]) => v != null);
    if (valid.length < 300) continue;
    extremes.push(Math.min(...valid.map(([, v]) => v)));
    // In the southern hemisphere the cold season is mid-year; shift by half a year.
    const shifted = southern ? valid.map(([d, v]) => [((d + 182) % 365) || 365, v]) : valid;
    const spring = shifted.filter(([d, v]) => d <= 196 && v <= 32).map(([d]) => d);
    const fall = shifted.filter(([d, v]) => d > 196 && v <= 32).map(([d]) => d);
    if (!spring.length && !fall.length) frostFreeYears++;
    if (spring.length) lastSpring.push(Math.max(...spring));
    if (fall.length) firstFall.push(Math.min(...fall));
  }
  const unshift = (d) => (d == null || !southern ? d : ((d - 182 + 365) % 365) || 365);
  const ls = unshift(median(lastSpring));
  const ff = unshift(median(firstFall));
  const frostFree = frostFreeYears > byYear.size / 2;
  let season = null;
  if (!frostFree && ls != null && ff != null) season = southern ? (ff - ls + 365) % 365 : ff - ls;
  return {
    lastFrost: frostFree ? null : doyLabel(ls),
    firstFrost: frostFree ? null : doyLabel(ff),
    seasonDays: frostFree ? 365 : season,
    frostFree,
    avgExtremeMinF: extremes.length ? extremes.reduce((a, b) => a + b, 0) / extremes.length : null,
  };
}

async function climateFor(lat, lon) {
  const url = `https://archive-api.open-meteo.com/v1/archive?latitude=${lat.toFixed(3)}&longitude=${lon.toFixed(3)}`
    + `&start_date=${CLIMATE_START}&end_date=${CLIMATE_END}&daily=temperature_2m_min&temperature_unit=fahrenheit&timezone=auto`;
  let lastErr;
  for (let attempt = 0; attempt < 2; attempt++) {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 30000);
    try {
      const r = await fetch(url, { signal: ctl.signal });
      if (!r.ok) throw new Error(`weather history service answered ${r.status}`);
      const d = await r.json();
      if (!d?.daily?.time?.length) throw new Error("weather history came back empty");
      return climateFromDailyMins(d.daily.time, d.daily.temperature_2m_min, lat < 0);
    } catch (e) {
      lastErr = e.name === "AbortError" ? new Error("weather history took too long to load") : e;
    } finally { clearTimeout(timer); }
  }
  throw lastErr;
}

// Fetches frost dates again for a saved location (used when the first try failed).
export async function refreshClimate(p) {
  const c = await climateFor(p.lat, p.lon);
  return { ...p, lastFrost: c.lastFrost, firstFrost: c.firstFrost, seasonDays: c.seasonDays, frostFree: c.frostFree, climateError: "" };
}

// Builds the profile the rest of the app uses. Pieces that fail are left blank
// rather than failing the whole lookup.
export async function buildProfile({ lat, lon, zip }) {
  let zoneInfo = null;
  let zp = null;
  if (zip) {
    [zoneInfo, zp] = await Promise.all([usdaZoneForZip(zip), placeForZip(zip)]); // bad ZIPs throw a readable error
    lat = zoneInfo.lat ?? zp?.lat; lon = zoneInfo.lon ?? zp?.lon;
    if (lat == null) throw new Error("Couldn't place that ZIP code on the map.");
  }
  const [place, climate] = await Promise.all([
    reverseGeocode(lat, lon),
    climateFor(lat, lon).catch((e) => ({ error: e.message || "couldn't load" })),
  ]);
  // The ZIP code's postal name is the most reliable city name in the US.
  if (!zp && place.country === "US" && place.zip) zp = await placeForZip(place.zip);
  if (zp) Object.assign(place, { city: zp.city, state: zp.state, stateCode: zp.stateCode });
  const climateError = climate?.error || "";
  if (!zoneInfo && place.country === "US" && place.zip) {
    zoneInfo = await usdaZoneForZip(place.zip.slice(0, 5)).catch(() => null);
  }
  let zoneSource = "USDA 2023 map";
  if (!zoneInfo && !climateError && climate?.avgExtremeMinF != null) {
    zoneInfo = zoneFromExtremeMin(climate.avgExtremeMinF);
    zoneSource = "estimated from 30 years of weather data";
  }
  if (!zoneInfo) throw new Error("Couldn't work out a hardiness zone for this location.");
  return {
    lat: +(+lat).toFixed(3), lon: +(+lon).toFixed(3),
    zip: zip || place.zip || "",
    city: place.city, state: place.state, stateCode: place.stateCode,
    country: place.country || (zip ? "US" : ""), countryName: place.countryName,
    zone: zoneInfo.zone, zoneRange: zoneInfo.range, zoneSource,
    lastFrost: climate?.lastFrost ?? null,
    firstFrost: climate?.firstFrost ?? null,
    seasonDays: climate?.seasonDays ?? null,
    frostFree: climate?.frostFree ?? false,
    climateError,
    nameFromZip: !!zp,
    updated: new Date().toISOString(),
  };
}

export function placeLabel(p) {
  if (!p) return "";
  const where = [p.city, p.stateCode || p.state].filter(Boolean).join(", ");
  return where || (p.zip ? `ZIP ${p.zip}` : `${p.lat}, ${p.lon}`);
}

// One paragraph handed to Claude in every request.
export function profileForPrompt(p) {
  if (!p) return "The gardener has not shared a location.";
  const lines = [
    `Location: ${[p.city, p.state, p.countryName || p.country].filter(Boolean).join(", ") || "unknown"} (lat ${p.lat}, lon ${p.lon}${p.zip ? `, ZIP ${p.zip}` : ""}).`,
    `Hardiness zone: ${p.zone} (${p.zoneRange}; ${p.zoneSource}).`,
  ];
  if (p.frostFree) lines.push("Frost is rare here (most years have no 32 °F night).");
  else if (p.lastFrost) lines.push(`Average last spring frost ${p.lastFrost}, first fall frost ${p.firstFrost}, about ${p.seasonDays} frost-free days.`);
  return lines.join(" ");
}
