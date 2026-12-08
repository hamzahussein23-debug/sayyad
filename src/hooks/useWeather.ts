import { useEffect, useState, useCallback, useRef } from 'react';
import { CITIES } from '../lib/cities';
import type { City } from '../lib/cities';
import { fetchForecast, type WeatherBundle } from '../lib/weather';

export type CityForecasts = Record<string, WeatherBundle | null>;

const REFRESH_MS = 5 * 60 * 1000;

export function useWeather() {
  const [data, setData] = useState<CityForecasts>(() =>
    Object.fromEntries(CITIES.map((c: City) => [c.id, null]))
  );
  const [loading, setLoading] = useState(true);
  const [lastError, setLastError] = useState<string | null>(null);
  const [lastUpdate, setLastUpdate] = useState<number | null>(null);
  const [degraded, setDegraded] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const load = useCallback(async () => {
    const results = await Promise.all(
      CITIES.map(async (c: City) => {
        try {
          const b = await fetchForecast(c);
          return [c.id, b] as const;
        } catch {
          return [c.id, null] as const;
        }
      })
    );
    const next: CityForecasts = {};
    let ok = false;
    let anyDegraded = false;
    for (const [id, bundle] of results) {
      next[id] = bundle;
      if (bundle) {
        ok = true;
        if (bundle.degraded) anyDegraded = true;
      }
    }
    setData(next);
    setLoading(false);
    setDegraded(anyDegraded);
    setLastError(ok ? null : 'تعذر جلب بيانات الطقس حالياً — تقدير محلي احتياطي');
    if (ok) setLastUpdate(Date.now());
  }, []);

  useEffect(() => {
    load();
    timer.current = setInterval(load, REFRESH_MS);
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, [load]);

  return { data, loading, lastError, lastUpdate, degraded, reload: load };
}
