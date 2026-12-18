import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { CITIES } from '@/lib/cities';
import type { CityId } from '@/lib/cities';
import type { CityForecasts } from '@/hooks/useWeather';
import { scoreLabel } from '@/lib/format';
import { fetchRiverPolylines, snapToPolylines, autoCorrectToWater } from '@/lib/water';

interface Props {
  city: CityId;
  onCityChange: (c: CityId) => void;
  forecasts: CityForecasts;
}

const BASE_LAYERS: Record<string, { url: string; attr: string }> = {
  'الشوارع': {
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    attr: '&copy; OpenStreetMap contributors',
  },
  'الأقمار': {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attr: 'Esri',
  },
  'التضاريس': {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Shaded_Relief/MapServer/tile/{z}/{y}/{x}',
    attr: 'Esri',
  },
};

const OVERLAY_LAYERS: Record<string, { url: string; attr: string }> = {};

function markerIcon(score: number) {
  // excellent => green fish, good => yellow, weak => red; body stays gold
  const stroke =
    score >= 75 ? '#00e676' : score >= 55 ? '#fbbf24' : score >= 35 ? '#fb923c' : '#f87171';
  return L.divIcon({
    className: '',
    html: `
      <div style="position:relative;display:flex;flex-direction:column;align-items:center">
        <div class="sayyad-ping" style="position:absolute;top:6px;width:16px;height:16px;border-radius:9999px;background:${stroke};opacity:.45"></div>
        <svg viewBox="0 0 64 64" style="width:34px;height:22px;filter:drop-shadow(0 2px 3px rgba(0,0,0,.5))">
          <g transform="translate(32,32)">
            <path d="M -21 0 C -13 -12, 3 -16, 13 -9 C 17 -7, 20 -3, 21 0 C 20 3, 17 7, 13 9 C 3 16, -13 12, -21 0 Z" fill="#D4AF37" stroke="${stroke}" stroke-width="3"/>
            <path d="M -21 0 L -30 -9 C -28 -3, -28 3, -30 9 Z" fill="#D4AF37" stroke="${stroke}" stroke-width="3"/>
            <circle cx="15" cy="-2" r="2.5" fill="#0B1E3A"/>
          </g>
        </svg>
        <div style="margin-top:1px;background:rgba(13,34,41,.92);border:1px solid ${stroke};color:#e8f1f2;font-size:9px;font-weight:900;padding:0 5px;border-radius:6px;font-family:Cairo,sans-serif" dir="ltr">${score}%</div>
      </div>`,
    iconSize: [40, 42],
    iconAnchor: [20, 21],
  });
}

function blueFishIcon() {
  // plain blue fish for Nile markers
  return L.divIcon({
    className: '',
    html: `
      <div style="position:relative;display:flex;flex-direction:column;align-items:center">
        <div class="sayyad-ping" style="position:absolute;top:6px;width:16px;height:16px;border-radius:9999px;background:#38bdf8;opacity:.45"></div>
        <svg viewBox="0 0 64 64" style="width:34px;height:22px;filter:drop-shadow(0 2px 3px rgba(0,0,0,.5))">
          <g transform="translate(32,32)">
            <path d="M -21 0 C -13 -12, 3 -16, 13 -9 C 17 -7, 20 -3, 21 0 C 20 3, 17 7, 13 9 C 3 16, -13 12, -21 0 Z" fill="#38bdf8" stroke="#0c4a6e" stroke-width="2.5"/>
            <path d="M -21 0 L -30 -9 C -28 -3, -28 3, -30 9 Z" fill="#38bdf8" stroke="#0c4a6e" stroke-width="2.5"/>
            <circle cx="15" cy="-2" r="2.5" fill="#0B1E3A"/>
          </g>
        </svg>
      </div>`,
    iconSize: [40, 30],
    iconAnchor: [20, 15],
  });
}

export default function MapView({ city, onCityChange, forecasts }: Props) {
  const mapRef = useRef<L.Map | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const markersRef = useRef<L.Marker[]>([]);
  const baseRef = useRef<Record<string, L.TileLayer>>({});
  const [base, setBase] = useState<keyof typeof BASE_LAYERS>('الشوارع');
  const [showOcean, setShowOcean] = useState(false);
  const overlayRef = useRef<L.TileLayer | null>(null);
  const activeCityRef = useRef<CityId>(city);
const [mode, setMode] = useState<'net' | 'rod'>('net');
const [spots, setSpots] = useState<any[]>(() => {
  try { return JSON.parse(localStorage.getItem('sayyad-my-spots') || '[]'); }
  catch { return []; }
});
const [tapped, setTapped] = useState<any>(null);
const myLayerRef = useRef<L.LayerGroup | null>(null);
const clickReadyRef = useRef(false);

async function tapInfo(lat: number, lng: number) {
  setTapped({ lat, lng, depth: '...' });
  try {
    const r = await fetch(`https://api.opentopodata.org/v1/gebco2020?locations=${lat},${lng}`);
    const d = await r.json();
    const e = d?.results?.[0]?.elevation;
    setTapped({ lat, lng, depth: typeof e === 'number' ? e : null });
  } catch { setTapped({ lat, lng, depth: null }); }
}

useEffect(() => {
  localStorage.setItem('sayyad-my-spots', JSON.stringify(spots));
}, [spots]);

useEffect(() => {
  const t = setInterval(() => {
    const map = mapRef.current;
    if (!map) return;
    if (!myLayerRef.current) myLayerRef.current = L.layerGroup().addTo(map);
    myLayerRef.current.clearLayers();
    spots.forEach((s: any) => {
      L.marker([s.lat, s.lng], {
        icon: L.divIcon({
          className: '',
          html: `<div style="font-size:22px">${s.type === 'net' ? '🕸️' : '🎣'}</div>`,
          iconSize: [26, 26], iconAnchor: [13, 13],
        }),
      }).addTo(myLayerRef.current!)
        .bindPopup(`${s.name} - ${s.type === 'net' ? 'شبك' : 'سنارة'}<br><button data-del="${s.id}" style="color:#d32f2f;font-weight:bold">حذف النقطة</button>`);
    });
    clearInterval(t);
  }, 300);
  return () => clearInterval(t);
}, [spots]);
useEffect(() => {
  const h = (e: any) => {
    const id = e.target?.dataset?.del;
    if (!id) return;
    if (confirm('حذف النقطة؟')) {
      setSpots((s: any[]) => s.filter((x: any) => String(x.id) !== id));
    }
  };
  document.addEventListener('click', h);
  return () => document.removeEventListener('click', h);
}, []);
useEffect(() => {
  const t = setInterval(() => {
    const map = mapRef.current;
    if (!map || clickReadyRef.current) return;
    clickReadyRef.current = true;
    map.on('click', (e: any) => tapInfo(e.latlng.lat, e.latlng.lng));
    clearInterval(t);
  }, 300);
  return () => clearInterval(t);
}, []);

function locateMe() {
  const map = mapRef.current;
  if (!map || !navigator.geolocation) return;
  navigator.geolocation.getCurrentPosition((p) => {
    const { latitude, longitude } = p.coords;
    map.flyTo([latitude, longitude], 13);
    L.circleMarker([latitude, longitude], { radius: 8, color: '#00e676' })
      .addTo(map).bindPopup('موقعي').openPopup();
    tapInfo(latitude, longitude);
  });
}

function saveSpot() {
  if (!tapped) return;
  const name = prompt('اسم النقطة', mode === 'net' ? 'نقطة شبك' : 'نقطة سنارة');
  if (!name) return;
  setSpots((s: any[]) => [...s, { id: Date.now(), name, type: mode, lat: tapped.lat, lng: tapped.lng }]);
}
  // init map once
  useEffect(() => {
    if (mapRef.current || !containerRef.current) return;
    const map = L.map(containerRef.current, {
      center: [19.6125, 37.232],
      zoom: 7,
      zoomControl: false,
    });
    L.control.zoom({ position: 'topleft' }).addTo(map);
    L.control.scale({ position: 'bottomleft', imperial: false }).addTo(map);
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
      baseRef.current = {};
      markersRef.current = [];
    };
  }, []);

  // switch base layer
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    Object.entries(BASE_LAYERS).forEach(([name, cfg]) => {
      if (name === base) {
        if (!baseRef.current[name]) {
          baseRef.current[name] = L.tileLayer(cfg.url, {
            attribution: cfg.attr,
            maxZoom: 18,
          }).addTo(map);
        }
        baseRef.current[name].addTo(map);
      } else if (baseRef.current[name]) {
        map.removeLayer(baseRef.current[name]);
      }
    });
  }, [base]);

  // ocean overlay toggle
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (showOcean && !overlayRef.current) {
      overlayRef.current = L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/Ocean/World_Ocean_Base/MapServer/tile/{z}/{y}/{x}',
        { attribution: 'Esri Ocean', opacity: 0.9 }
      );
    }
    if (overlayRef.current) {
      if (showOcean) overlayRef.current.addTo(map);
      else map.removeLayer(overlayRef.current);
    }
  }, [showOcean]);

  // city change: fly + markers
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const c = CITIES.find((x) => x.id === city) as (typeof CITIES)[number];
    activeCityRef.current = city;
    map.flyTo([c.lat, c.lon], c.isMarine ? 9 : 10, { duration: 1.1 });

    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    const bundle = forecasts[city];
    const saved: Record<string, [number, number]> = JSON.parse(
      localStorage.getItem(`sayyad-markers-${city}`) ?? '{}'
    );

    const attach = (spotIdx: number, lat: number, lon: number) => {
     return;  const spot = c.spots[spotIdx];
      const row = bundle?.rows[spotIdx * 8];
      const score = row?.fishingScore ?? 50;
      const isNile = !c.isMarine;
      const marker = L.marker([lat, lon], {
        icon: isNile ? blueFishIcon() : markerIcon(score),
        draggable: isNile,
      }).addTo(map);
      marker.bindPopup(
        `<div style="font-family:Cairo,sans-serif;direction:rtl;text-align:right">
          <div style="font-weight:800;color:#0d2229">${spot.name}</div>
          ${
            isNile
              ? `<div style="font-size:12px">نيل - ${c.name}</div><div style="font-size:10px;color:#166534">اسحب السمكة لضبطها على الماء</div>`
              : `<div style="font-size:12px">نسبة الصيد: <b>${score}%</b> (${scoreLabel(score).text})</div>
                 ${row ? `<div style="font-size:11px">حرارة: ${Math.round(row.temp)}° · رياح: ${Math.round(row.windSpeed)} كم/س</div>` : ''}`
          }
        </div>`
      );
      if (isNile) {
        marker.on('dragend', () => {
          const p = marker.getLatLng();
          const store = JSON.parse(localStorage.getItem(`sayyad-markers-${city}`) ?? '{}');
          store[String(spotIdx)] = [p.lat, p.lng];
          localStorage.setItem(`sayyad-markers-${city}`, JSON.stringify(store));
        });
      }
      markersRef.current.push(marker);
    };

    c.spots.forEach((spot, i) => {
      const s = saved[String(i)];
      attach(i, s ? s[0] : spot.lat, s ? s[1] : spot.lon);
    });

    // programmatic water snap for Nile cities: Overpass centerline first,
    // then pixel-color fallback — runs automatically after tiles load
    if (!c.isMarine) {
      let cancelled = false;
      const apply = () => {
        if (cancelled) return;
        fetchRiverPolylines(c.lat, c.lon).then((lines) => {
          if (cancelled) return;
          c.spots.forEach((spot, i) => {
            if (saved[String(i)]) return; // user-dragged position wins
            const marker = markersRef.current[i];
            if (!marker) return;
            let target: { lat: number; lon: number } = { lat: spot.lat, lon: spot.lon };
            if (lines.length > 0) {
              target = snapToPolylines(target, lines);
            } else {
              const fixed = autoCorrectToWater(map, spot.lat, spot.lon);
              if (fixed) target = fixed;
            }
            marker.setLatLng([target.lat, target.lon]);
          });
        });
      };
      // run after tiles have had a moment to render so pixel sampling works
      const timer = setTimeout(apply, 1200);
      return () => {
        cancelled = true;
        clearTimeout(timer);
      };
    }
  }, [city, forecasts]);

  return (
    <div className="h-full flex flex-col">
      <div className="px-3 pt-3 flex items-center gap-2">
        <div className="flex gap-2 overflow-x-auto no-scrollbar flex-1">
          {CITIES.map((c) => (
            <button
              key={c.id}
              onClick={() => onCityChange(c.id)}
              className={`shrink-0 rounded-full px-4 py-1.5 text-sm font-bold transition-all duration-200 ${
                city === c.id
                  ? 'bg-[#00e676] text-[#08202a]'
                  : 'bg-[#152d36] text-[#9fc3c9] hover:bg-[#1d3a45]'
              }`}
            >
              {c.name}
            </button>
          ))}
        </div>
      </div>
      <div className="flex-1 relative m-3 rounded-2xl overflow-hidden border border-[#1d3a45]">
        <div ref={containerRef} className="absolute inset-0" />

        {/* layer switcher */}
        <div className="absolute top-3 right-3 z-[500] flex flex-col gap-1.5">
          {Object.keys(BASE_LAYERS).map((name) => (
            <button
              key={name}
              onClick={() => setBase(name as keyof typeof BASE_LAYERS)}
              className={`text-xs font-bold px-3 py-1.5 rounded-lg backdrop-blur transition-colors ${
                base === name
                  ? 'bg-[#00e676] text-[#08202a]'
                  : 'bg-[#0d2229]/85 text-[#cfe6e9] border border-[#1d3a45] hover:bg-[#152d36]'
              }`}
            >
              {name}
            </button>
          ))}
          <button
            onClick={() => setShowOcean((s) => !s)}
            className={`text-xs font-bold px-3 py-1.5 rounded-lg backdrop-blur transition-colors ${
              showOcean
                ? 'bg-sky-500 text-white'
                : 'bg-[#0d2229]/85 text-[#cfe6e9] border border-[#1d3a45] hover:bg-[#152d36]'
            }`}
          >
            المحيطات
          </button>
        </div>
<div className="absolute bottom-8 inset-x-0 justify-center z-[1000] flex gap-1">
  <button onClick={() => setMode('net')}
    className={`text-xs font-bold px-3 py-1.5 rounded-full ${mode === 'net' ? 'bg-[#00e676] text-[#08201a]' : 'bg-[#0d2229]/85 text-white'}`}>
    🕸️ شبك
  </button>
  <button onClick={() => setMode('rod')}
    className={`text-xs font-bold px-3 py-1.5 rounded-full ${mode === 'rod' ? 'bg-[#00e676] text-[#08201a]' : 'bg-[#0d2229]/85 text-white'}`}>
    🎣 سنارة
  </button>
  <button onClick={locateMe}
    className="text-xs font-bold px-3 py-1.5 rounded-full bg-[#0d2229]/85 text-white">
    📍 موقعي
  </button>
</div>

{tapped && (() => {
  const c: any = CITIES.find((x: any) => x.id === city);
  const R = 6371, rad = Math.PI / 180;
  const dLat = (tapped.lat - c.lat) * rad, dLng = (tapped.lng - c.lon) * rad;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(c.lat * rad) * Math.cos(tapped.lat * rad) * Math.sin(dLng / 2) ** 2;
  const dist = 2 * R * Math.asin(Math.sqrt(a));
  const y = Math.sin(dLng) * Math.cos(tapped.lat * rad);
  const x = Math.cos(c.lat * rad) * Math.sin(tapped.lat * rad) - Math.sin(c.lat * rad) * Math.cos(tapped.lat * rad) * Math.cos(dLng);
  const bearing = Math.round((Math.atan2(y, x) / rad + 360) % 360);
  return (
    <div className="absolute bottom-14 inset-x-3 z-[1000] bg-[#0d2229]/95 text-white rounded-xl p-3 text-sm">
      <div className="flex justify-between">
        <b>{mode === 'net' ? '🕸️ نقطة شبك' : '🎣 نقطة سنارة'}</b>
        <button onClick={() => setTapped(null)}>✕</button>
      </div>
      <div>الإحداثيات: {tapped.lat.toFixed(5)} , {tapped.lng.toFixed(5)}</div>
      <div>البعد من {c.name}: {dist.toFixed(1)} كم، الاتجاه {bearing}°</div>
      <div>
        {tapped.depth === '...' ? 'العمق: ...'
          : tapped.depth === null ? 'العمق: تعذر جلبه'
          : tapped.depth < 0 ? `عمق الموية: ${Math.abs(Math.round(tapped.depth))} م`
          : `ارتفاع الأرض: ${Math.round(tapped.depth)} م`}
      </div>
      <button onClick={saveSpot}
        className="mt-2 w-full bg-[#00e676] text-[#08201a] font-bold rounded-full py-1.5">
        حفظ كنقطتي
      </button>
    </div>
  );
})()}
        {/* legend */}
        <div className="hidden absolute bottom-3 right-3 z-[500] bg-[#0d2229]/90 backdrop-blur border border-[#1d3a45] rounded-xl px-3 py-2 text-[10px] font-bold text-[#cfe6e9] flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-[#00e676]" /> ممتاز
          <span className="w-2 h-2 rounded-full bg-lime-400" /> جيد
          <span className="w-2 h-2 rounded-full bg-amber-400" /> متوسط
          <span className="w-2 h-2 rounded-full bg-red-400" /> ضعيف
        </div>
      </div>
    </div>
  );
}
