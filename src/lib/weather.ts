import type { City } from './cities';

export interface ForecastRow {
  time: number; // ms epoch
  temp: number;
  humidity: number;
  windSpeed: number; // km/h
  windGust: number; // km/h
  windDir: number;
  pressure: number; // hPa (MSL)
  precipitation: number;
  precipInches: number;precipProb?: number;
  cloud: number;
  evapotranspiration: number;
  waveHeight: number | null; // m
  wavePeriod: number | null; // s
  waveDirection: number | null; // deg
  currentVelocity: number | null; // km/h
  seaSurfaceTemp: number | null; // °C
  riverDischarge: number | null; // m3/s (model estimate)
  fishingScore: number; // 0-100
}

export interface DailySun {
  time: string[];
  sunrise: string[];
  sunset: string[];
}

export interface WeatherBundle {
  rows: ForecastRow[];
  fetchedAt: number;
  degraded: boolean; // true => "تقدير محلي احتياطي"
  sun: DailySun | null;
}

const MODEL_VARS =
  'temperature_2m,relative_humidity_2m,wind_speed_10m,wind_gusts_10m,wind_direction_10m,' +
  'surface_pressure,precipitation,precipitation_probability,cloud_cover,evapotranspiration';
const MODELS = 'ecmwf_ifs,gfs_global,icon_global';

async function fetchWithTimeout(url: string, ms = 8000): Promise<Response> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, { signal: ctrl.signal });
  } finally {
    clearTimeout(t);
  }
}

const num = (v: unknown): number => (typeof v === 'number' && isFinite(v) ? v : 0);

function scoreRow(r: Omit<ForecastRow, 'fishingScore'>, isMarine: boolean): number {
  let s = 100;
  const gust = r.windGust;
  if (isMarine) {
    if (gust > 30) s -= 45;
    else if (gust > 25) s -= 30;
    else if (gust > 20) s -= 15;
    const wh = r.waveHeight ?? 0;
    if (wh > 1.8) s -= 35;
    else if (wh > 1.2) s -= 20;
    else if (wh > 0.8) s -= 10;
    if (wh >= 0.3 && wh <= 1.0) s += 8;
  } else {
    if (gust > 35) s -= 35;
    else if (gust > 25) s -= 18;
    if (r.precipitation > 2) s -= 30;
    else if (r.precipitation > 0.3) s -= 12;
    if (r.riverDischarge != null) {
      if (r.riverDischarge > 4000) s -= 20;
      else if (r.riverDischarge > 1500) s += 6;
    }
  }
  if (r.windSpeed > 28) s -= 10;
  if (r.humidity < 20) s -= 6;
  if (r.temp > 42) s -= 15;
  else if (r.temp > 38) s -= 8;
  if (r.temp >= 22 && r.temp <= 34) s += 5;
  if (r.pressure < 1002) s -= 8;
  if (r.precipitation > 1 && !isMarine) s -= 5;
  return Math.max(2, Math.min(99, Math.round(s)));
}

interface ModelHourly {
  time: string[];
  temperature_2m?: number[];
  relative_humidity_2m?: number[];
  wind_speed_10m?: number[];
  wind_gusts_10m?: number[];
  wind_direction_10m?: number[];
  surface_pressure?: number[];
  precipitation?: number[];precipitation_probability?: number[];
  cloud_cover?: number[];
  evapotranspiration?: number[];
}

async function fetchModel(city: City, model: string): Promise<ModelHourly | null> {
  try {
    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${city.lat}&longitude=${city.lon}` +
      `&hourly=${MODEL_VARS}&models=${model}&forecast_days=5&timezone=auto`;
    const res = await fetchWithTimeout(url);
    if (!res.ok) return null;
    const j = await res.json();
    // multi-model response nests values under `<var>_<model>`
    const flat: ModelHourly = { time: j.hourly?.time ?? [] };
    const suffix = `_${model}`;
    for (const key of Object.keys(j.hourly ?? {})) {
      if (key === 'time') continue;
      (flat as unknown as Record<string, unknown>)[key.replace(suffix, '')] = j.hourly[key];
    }
    return flat;
  } catch {
    return null;
  }
}

async function fetchMarine(city: City): Promise<Record<string, (number | null)[]> | null> {
  try {
    const url =
      `https://marine-api.open-meteo.com/v1/marine?latitude=${city.lat}&longitude=${city.lon}` +
      `&hourly=wave_height,wave_period,wave_direction,sea_surface_temperature,ocean_current_velocity` +
      `&forecast_days=5&timezone=auto`;
    const res = await fetchWithTimeout(url);
    if (!res.ok) return null;
    const j = await res.json();
    return j.hourly ?? null;
  } catch {
    return null;
  }
}

async function fetchFlood(
  city: City
): Promise<{ time: string[]; river_discharge: number[] } | null> {
  try {
  const floodLat = city.id === 'khartoum' ? 15.45 : city.id === 'kosti' ? 13.17 : city.lat;
    const floodLon = city.id === 'khartoum' ? 32.45 : city.id === 'kosti' ? 32.62 : city.lon;const url =
      `https://flood-api.open-meteo.com/v1/flood?latitude=${floodLat}&longitude=${floodLon}` +
      `&daily=river_discharge&past_days=1&forecast_days=5`;
    const res = await fetchWithTimeout(url);
    if (!res.ok) return null;
    const j = await res.json();
    return j.daily ?? null;
  } catch {
    return null;
  }
}

async function fetchSun(city: City): Promise<DailySun | null> {
  try {
    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${city.lat}&longitude=${city.lon}` +
      `&daily=sunrise,sunset&forecast_days=5&timezone=auto`;
    const res = await fetchWithTimeout(url);
    if (!res.ok) return null;
    const j = await res.json();
    return j.daily ?? null;
  } catch {
    return null;
  }
}

export async function fetchForecast(city: City): Promise<WeatherBundle> {
  // everything in parallel: 3 weather models + marine/flood + sunrise/sunset
  const settled = await Promise.all([
    fetchModel(city, 'ecmwf_ifs').catch(() => null),
    fetchModel(city, 'gfs_global').catch(() => null),
    fetchModel(city, 'icon_global').catch(() => null),
    (city.isMarine ? fetchMarine(city) : fetchFlood(city)).catch(() => null),
    fetchSun(city).catch(() => null),
  ]);

  const [m1, m2, m3, extra, sun] = settled as [
    ModelHourly | null,
    ModelHourly | null,
    ModelHourly | null,
    Record<string, (number | null)[]> | { time: string[]; river_discharge: number[] } | null,
    DailySun | null,
  ];

  const models = [m1?? m2?? m3].filter((m): m is ModelHourly => !!m && m.time.length > 0);
  if (models.length === 0) throw new Error('all models failed');
  const degraded = !m1;// models.length < 3;

  const baseTimes = models.reduce((a, b) => (b.time.length > a.time.length ? b : a)).time;
  const idxFor = (m: ModelHourly, t: string) => m.time.indexOf(t);

  const marine = city.isMarine ? (extra as Record<string, (number | null)[]> | null) : null;
  const flood = !city.isMarine
    ? (extra as { time: string[]; river_discharge: number[] } | null)
    : null;

  const rows: ForecastRow[] = baseTimes.map((t, i) => {
    const per = (key: keyof ModelHourly): number => {
      const vals = models
        .map((m) => {
          const j = idxFor(m, t);
          const arr = m[key] as number[] | undefined;
          return j >= 0 && arr ? arr[j] : undefined;
        })
        .filter((v): v is number => typeof v === 'number' && isFinite(v));
      return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
    };

    let river: number | null = null;
    if (flood?.time) {
      const dayStr = new Date(t).toISOString().slice(0, 10);
      const di = flood.time.indexOf(dayStr);
      if (di >= 0) river = num(flood.river_discharge[di]) || null;
    }

    const precip = per('precipitation');
    const base = {
      time: new Date(t).getTime(),
      temp: per('temperature_2m'),
      humidity: per('relative_humidity_2m'),
      windSpeed: per('wind_speed_10m'),
      windGust: per('wind_gusts_10m'),
      windDir: per('wind_direction_10m'),
      pressure: per('surface_pressure'),
      precipitation: precip,
      precipInches: precip / 25.4,
     precipProb: per('precipitation_probability'), cloud: per('cloud_cover'),
      evapotranspiration: per('evapotranspiration'),
      waveHeight: marine ? (num(marine.wave_height?.[i]) || null) : null,
      wavePeriod: marine ? (num(marine.wave_period?.[i]) || null) : null,
      waveDirection: marine ? (num(marine.wave_direction?.[i]) || null) : null,
      currentVelocity: marine ? (num(marine.ocean_current_velocity?.[i]) || null) : null,
      seaSurfaceTemp: marine ? (num(marine.sea_surface_temperature?.[i]) || null) : null,
      riverDischarge: river,
    };
    return { ...base, fishingScore: scoreRow(base, city.isMarine) };
  });

  return { rows, fetchedAt: Date.now(), degraded, sun };
}
