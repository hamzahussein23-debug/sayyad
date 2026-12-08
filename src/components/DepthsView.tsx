import { useMemo, useRef, useEffect, useState } from 'react';
import { CITIES } from '@/lib/cities';
import type { CityId } from '@/lib/cities';
import type { CityForecasts } from '@/hooks/useWeather';
import { hourLabel } from '@/lib/format';
import type { ForecastRow } from '@/lib/weather';
import { MoveRight } from 'lucide-react';

interface Props {
  city: CityId;
  forecasts: CityForecasts;
}

// depth color ramp: light cyan (shallow) -> dark blue (deep)
function depthColor(d: number): string {
  const stops: [number, string][] = [
    [0, '#7dd3fc'],
    [5, '#38bdf8'],
    [15, '#0369a1'],
    [30, '#0c4a6e'],
    [40, '#082f49'],
  ];
  for (let i = 0; i < stops.length - 1; i++) {
    const [d0, c0] = stops[i];
    const [d1, c1] = stops[i + 1];
    if (d <= d1) {
      const t = (d - d0) / (d1 - d0);
      return mix(c0, c1, t);
    }
  }
  return stops[stops.length - 1][1];
}

function mix(a: string, b: string, t: number): string {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  const p = pa.map((v, i) => Math.round(v + (pb[i] - v) * t));
  return `#${p.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

const MAX_DEPTH = 40;
const LEGEND = [
  { label: '0-5م', d: 2.5 },
  { label: '5-15م', d: 10 },
  { label: '15-30م', d: 22 },
  { label: '30م وفوق', d: 35 },
];

export default function DepthsView({ city, forecasts }: Props) {
  const active = CITIES.find((c) => c.id === city)!;
  const bundle = forecasts[city];
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [zoomed, setZoomed] = useState<{ name: string; depth: number } | null>(null);

  const next48 = useMemo(() => (bundle ? bundle.rows.slice(0, 48) : []), [bundle]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ left: 0 });
    setZoomed(null);
  }, [city]);

  const depthFor = (i: number, row: { fishingScore: number; seaSurfaceTemp: number | null }) => {
    const good = row.fishingScore / 100;
    return Math.max(2, Math.round(MAX_DEPTH * (1 - good) * (0.6 + 0.4 * Math.sin(i / 6))));
  };

  const sst = next48[0]?.seaSurfaceTemp;
  const cur = next48[0]?.currentVelocity;

  return (
    <div className="h-full flex flex-col">
      <div className="px-3 pt-3 flex items-start justify-between gap-2">
        <div>
          <h2 className="font-black text-lg">الأعماق — {active.name}</h2>
          <p className="text-xs text-[#9fc3c9]">تقدير عمق الأسماك خلال 48 ساعة</p>
        </div>
        {/* badges */}
        <div className="flex flex-col gap-1 items-end">
          <span className="text-[10px] font-bold bg-[#0c4a6e] text-[#7dd3fc] rounded-full px-2.5 py-0.5">
            العمق بالمتر
          </span>
          {sst != null && (
            <span className="text-[10px] font-bold bg-[#164e63] text-[#67e8f9] rounded-full px-2.5 py-0.5">
              حرارة الماء {Math.round(sst)}°
            </span>
          )}
          {cur != null && (
            <span className="text-[10px] font-bold bg-[#1e3a5f] text-[#93c5fd] rounded-full px-2.5 py-0.5">
              التيار {cur.toFixed(1)} كم/س
            </span>
          )}
        </div>
      </div>

      <div ref={scrollRef} dir="ltr" className="flex-1 overflow-x-auto overflow-y-hidden px-3 mt-2">
        <div dir="rtl" className="flex gap-0.5 h-full items-stretch py-2 relative">
          {next48.length === 0 && (
            <div className="text-sm text-[#9fc3c9] self-center">جارٍ التحميل...</div>
          )}
          {next48.map((r: ForecastRow, i: number) => {
            const depth = depthFor(i, r);
            const h = ((depth / MAX_DEPTH) * 100).toFixed(0);
            const isSel = zoomed?.name === `h${i}`;
            return (
              <button
                key={r.time}
                onClick={() => setZoomed({ name: `h${i}`, depth })}
                className="flex flex-col items-center min-w-[26px]"
              >
                <span className="text-[9px] text-[#9fc3c9] mb-1" dir="rtl">
                  {i % 6 === 0 ? hourLabel(r.time) : ''}
                </span>
                <div className="flex-1 w-full relative overflow-hidden rounded-t-md bg-[#082f49]">
                  {/* contour lines */}
                  <div className="absolute inset-0">
                    {[25, 50, 75].map((p) => (
                      <div
                        key={p}
                        className="absolute w-full border-t border-dashed border-cyan-300/15"
                        style={{ bottom: `${p}%` }}
                      />
                    ))}
                  </div>
                  <div
                    className="absolute bottom-0 w-full transition-all duration-500"
                    style={{
                      height: `${h}%`,
                      background: `linear-gradient(180deg, ${depthColor(depth)}, ${depthColor(depth)}66)`,
                    }}
                  />
                  {/* moving current arrow */}
                  {i % 6 === 3 && (
                    <MoveRight
                      size={10}
                      className="absolute text-white/60 animate-pulse"
                      style={{ bottom: `calc(${h}% - 12px)`, left: '50%' }}
                    />
                  )}
                </div>
                <span className="text-[8px] text-[#5f8a92] mt-1">{depth}م</span>
                {isSel && (
                  <span className="absolute top-1 right-1 bg-[#0d2229] border border-[#00e676] text-[#00e676] text-[9px] font-bold rounded px-1.5 py-0.5">
                    عمق {depth}م
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* color legend bar */}
      <div className="px-3 pb-2 flex items-center gap-2">
        {LEGEND.map((l) => (
          <span
            key={l.label}
            className="flex items-center gap-1 text-[9px] font-bold text-[#9fc3c9]"
          >
            <span
              className="w-4 h-2.5 rounded-sm"
              style={{ background: depthColor(l.d) }}
            />
            {l.label}
          </span>
        ))}
      </div>
      <div className="px-3 pb-2 text-[10px] text-[#5f8a92]">
        نموذج تقريبي لأغراض الإرشاد فقط — وليس قياساً فعلياً للأعماق
      </div>
    </div>
  );
}
