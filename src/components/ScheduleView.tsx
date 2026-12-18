import { useEffect, useMemo, useState } from 'react';
import { Sunrise, Sunset, ArrowDown, Cloud, CloudSun, Moon, Sun, Fish } from 'lucide-react';
import { CITIES } from '@/lib/cities';
import type { CityId } from '@/lib/cities';
import type { CityForecasts } from '@/hooks/useWeather';
import type { ForecastRow } from '@/lib/weather';

interface Props {
  city: CityId;
  onCityChange: (c: CityId) => void;
  forecasts: CityForecasts;
  selectedTime: number | null;
  onSelectTime: (t: number | null) => void;
}

const WKD = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const MON = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

const COL_W = 54;
const LABEL_W = 96;type TideExtreme = { time: string; height: number; type: 'high' | 'low' };

function isMarineCity(city: CityId): boolean {
  const c: any = CITIES as any;
  const entry = Array.isArray(c)
    ? c.find((x: any) => x?.id === city)
    : c?.[city];
  if (entry && typeof entry.marine === 'boolean') return entry.marine;
  const id = String(city).toLowerCase();
  return id.includes('port') || id.includes('sudan') || id.includes('bahr');
}

function TideRow({ city, rows, selIdx }: { city: CityId; rows: ForecastRow[]; selIdx: number }) {
  const [extremes, setExtremes] = useState<TideExtreme[] | null>(null);
  const [failed, setFailed] = useState(false);
  const marine = isMarineCity(city);

  useEffect(() => {
    if (!marine) return;
    let alive = true;
    setExtremes(null);
    setFailed(false);
    fetch('https://sayyad-tides.hamzahussein23.workers.dev/')
      .then((res) => {
        if (!res.ok) throw new Error('tide fetch failed');
        return res.json();
      })
      .then((data) => {
        if (!alive) return;
        if (!Array.isArray(data?.extremes)) throw new Error('no extremes');
        setExtremes(data.extremes);
      })
      .catch(() => {
        if (alive) setFailed(true);
      });
    return () => {
      alive = false;
    };
  }, [marine]);

  if (!marine) return null;

  const byHour = new Map<string, TideExtreme>();
  for (const e of extremes ?? []) byHour.set(e.time.slice(0, 13), e);

  return (
    <HRow
      label="المد م"
      rows={rows}
      selIdx={selIdx}
      render={(r: ForecastRow, i: number) => {
        if (failed) return i === 0 ? <span className="text-[10px]">تعذر</span> : null;
        if (!extremes) return i === 0 ? <span className="text-[10px]">...</span> : null;
        const e = (extremes ?? []).find((x) => Math.abs(new Date(x.time).getTime() - r.time) <= 5400000);
        
        
        if (!e) return null;
        return (
          <span className="text-[10px] font-bold whitespace-nowrap">
            {e.type === 'high' ? 'مد' : 'جزر'} {e.height.toFixed(2)} {hourLabel12(new Date(e.time).getHours())}
          </span>
        );
      }}
    />
  );
}

function hourOf(row: ForecastRow): number {
  return new Date(row.time).getHours();
}

function hourLabel12(h: number): string {
  const h12 = h % 12 || 12;
  return `${String(h12).padStart(2, '0')} ${h < 12 ? 'ص' : 'م'}`;
}

function dayShort(ms: number): string {
  const d = new Date(ms);
  return `${WKD[d.getDay()]} ${String(d.getDate()).padStart(2, '0')}`;
}

function dayTitle(ms: number): string {
  const d = new Date(ms);
  return `${WKD[d.getDay()]}، ${String(d.getDate()).padStart(2, '0')} ${MON[d.getMonth()]}`;
}

function WeatherIcon({ r }: { r: ForecastRow }) {
  const h = hourOf(r);
  const night = h >= 18 || h < 5;
  if (night) {
    return r.cloud > 50 ? (
      <Cloud size={15} className="text-[#9fc3c9] mx-auto" />
    ) : (
      <Moon size={15} className="text-[#e2e8f0] mx-auto" />
    );
  }
  if (r.cloud > 70) return <Cloud size={15} className="text-[#9fc3c9] mx-auto" />;
  if (r.cloud > 35) return <CloudSun size={15} className="text-[#fbbf24] mx-auto" />;
  return <Sun size={15} className="text-[#fbbf24] mx-auto" />;
}

/* One horizontal row: sticky unit label on the right, then one cell per hour */
function HRow({
  label,
  rows,
  selIdx,
  onSelect,
  bg,
  render,
}: {
  label: React.ReactNode;
  rows: ForecastRow[];
  selIdx: number;
  onSelect?: (r: ForecastRow) => void;
  bg?: string;
  render: (r: ForecastRow, i: number) => React.ReactNode;
}) {
  return (
    <div className="flex" style={{ height: 38 }}>
      <div
        className="sticky right-0 z-10 shrink-0 flex items-center justify-center text-[10px] font-bold text-[#9fc3c9] bg-[#0d2229] border-l border-[#1d3a45]"
        style={{ width: LABEL_W, height: 38 }}
      >
        {label}
      </div>
      {rows.map((r, i) => (
        <div
          key={r.time}
          onClick={onSelect ? () => onSelect(r) : undefined}
          className={`shrink-0 flex items-center justify-center ${
            i === selIdx ? 'bg-green-400/40' : ''
          } ${onSelect ? 'cursor-pointer' : ''}`}
          style={{ width: COL_W }}
        >
          {render(r, i)}
        </div>
      ))}
    </div>
  );
}

export default function ScheduleView({
  city,
  onCityChange,
  forecasts,
  selectedTime,
  onSelectTime,
}: Props) {
  const active = CITIES.find((c) => c.id === city)!;
  const bundle = forecasts[city];
  const [mode, setMode] = useState<'basic' | 'compare' | 'best'>('basic');
  const [dayIdx, setDayIdx] = useState(0);

  const days = useMemo(() => {
    if (!bundle) return [];
    const map = new Map<string, ForecastRow[]>();
    bundle.rows
      .filter((r) => hourOf(r) % 3 === 2)
      .forEach((r) => {
        const k = new Date(r.time).toDateString();
        if (!map.has(k)) map.set(k, []);
        map.get(k)!.push(r);
      });
    return Array.from(map.values());
  }, [bundle]);

  if (!bundle || days.length === 0) {
    return (
      <div className="flex items-center justify-center h-full text-[#9fc3c9] text-sm">
        جارٍ تحميل جدول الطقس...
      </div>
    );
  }

  // flatten all days into one continuous horizontal timeline
  const allCols = days.flat();
  const selIdx = selectedTime != null ? allCols.findIndex((r) => r.time === allCols.reduce((best, r, i) => Math.abs(r.time - Date.now()) < Math.abs(allCols[best].time - Date.now()) ? i : best, 0);
  const sun = bundle.sun;

  // day boundary indices within the flat array (for the day header segments)
  const dayStarts = days.map((d) => allCols.indexOf(d[0]));
  dayStarts.push(allCols.length);

  const goToDay = (i: number) => {
    setDayIdx(i);
    const first = days[i]?.[0];
    if (first) onSelectTime(first.time);
    // scroll horizontally to this day's first column
    const el = document.getElementById(`col-${dayStarts[i]}`);
    el?.scrollIntoView({ behavior: 'smooth', inline: 'start', block: 'nearest' });
  };

  return (
    <div className="h-full flex flex-col">
      <div className="px-3 pt-3 flex gap-2 overflow-x-auto no-scrollbar">
        {CITIES.map((c) => (
          <button
            key={c.id}
            onClick={() => onCityChange(c.id)}
            className={`shrink-0 rounded-full px-4 py-1.5 text-sm font-bold transition-all ${
              city === c.id ? 'bg-[#00e676] text-[#08202a]' : 'bg-[#152d36] text-[#9fc3c9]'
            }`}
          >
            {c.name}
          </button>
        ))}
      </div>

      {/* model mode buttons */}
      <div className="px-3 pt-2 flex items-center gap-2">
        <button
          onClick={() => setMode('basic')}
          className={`rounded-lg px-3.5 py-1 text-xs font-black transition-colors ${
            mode === 'basic' ? 'bg-[#00e676] text-[#08202a]' : 'bg-[#152d36] text-[#9fc3c9]'
          }`}
        >
          أساسي
        </button>
        <button
          onClick={() => setMode('compare')}
          className={`rounded-lg px-3.5 py-1 text-xs font-black transition-colors ${
            mode === 'compare' ? 'bg-[#00e676] text-[#08202a]' : 'bg-[#152d36] text-[#9fc3c9]'
          }`}
        >
          مقارنة
        </button>
        <button
          onClick={() => setMode('best')}
          className={`rounded-lg px-3.5 py-1 text-xs font-black transition-colors ${
            mode === 'best' ? 'bg-[#00e676] text-[#08202a]' : 'bg-[#152d36] text-[#9fc3c9]'
          }`}
        >
          أفضل نموذج
        </button>
      </div>

      {/* day buttons + 3h + progress */}
      <div className="px-3 pt-2 flex items-center gap-1.5">
        <span className="shrink-0 text-[10px] font-bold text-[#9fc3c9] border border-[#1d3a45] rounded-md px-2 py-0.5">
          3 ساعات
        </span>
        <div className="flex-1 flex gap-1.5">
          {days.map((d, i) => (
            <button
              key={i}
              onClick={() => goToDay(i)}
              className={`flex-1 rounded-md py-1 text-[10px] font-black transition-colors ${
                dayIdx === i ? 'bg-[#1d3a45] text-[#00e676]' : 'bg-[#152d36] text-[#9fc3c9]'
              }`}
              dir="ltr"
            >
              {dayShort(d[0].time)}
            </button>
          ))}
        </div>
      </div>
      <div className="px-3 pt-1">
        <div className="h-1 rounded-full bg-[#152d36] relative overflow-hidden">
          <div
            className="absolute top-0 h-full bg-[#00e676] rounded-full transition-all duration-300"
            style={{ width: `${100 / days.length}%`, right: `${(dayIdx * 100) / days.length}%` }}
          />
        </div>
      </div>

      {/* horizontal timeline table: single scroll container, everything in rows */}
      <div dir="rtl" className="flex-1 overflow-x-auto overflow-y-hidden mt-2 bg-[#0d2229]">
        <div style={{ width: LABEL_W + allCols.length * COL_W, minWidth: '100%' }}>
          {/* day title segments */}
          <div className="flex" style={{ height: 26 }}>
            <div
              className="sticky right-0 z-10 shrink-0 bg-[#0d2229]"
              style={{ width: LABEL_W }}
            />
            {days.map((d, i) => (
              <div
                key={i}
                className={`shrink-0 flex items-center justify-center text-[10px] font-black ${
                  dayIdx === i ? 'text-[#00e676]' : 'text-[#9fc3c9]'
                }`}
                style={{ width: d.length * COL_W }}
              >
                {dayTitle(d[0].time)}
              </div>
            ))}
          </div>

          {/* row 1: hours */}
          <HRow
            label="الساعة"
            rows={allCols}
            selIdx={selIdx}
            onSelect={(r) => onSelectTime(selectedTime === r.time ? null : r.time)}
            render={(r, i) => (
              <span
                id={`col-${i}`}
                className="text-[10px] font-black text-[#e8f1f2]"
              >
                {hourLabel12(hourOf(r))}
              </span>
            )}
          />

          {/* row 2: sun */}
          <HRow
            label={<Sun size={13} className="text-[#fbbf24] mx-auto" />}
            rows={allCols}
            selIdx={selIdx}
            render={(r, i) => {
              const h = hourOf(r);
              const di = dayStarts.findIndex((s, j) => i >= s && i < dayStarts[j + 1]);
              const sr = sun?.sunrise?.[di >= 0 ? di : 0];
              const ss = sun?.sunset?.[di >= 0 ? di : 0];
              const srH = sr ? parseInt(sr.slice(0, 2), 10) : -1;
              const ssH = ss ? parseInt(ss.slice(0, 2), 10) : -1;
              if (h === srH)
                return (
                  <span className="flex items-center gap-0.5 text-[9px] font-bold text-[#fbbf24]">
                    <Sunrise size={12} /> {sr?.slice(0, 5)}
                  </span>
                );
              if (h === ssH)
                return (
                  <span className="flex items-center gap-0.5 text-[9px] font-bold text-[#fb923c]">
                    <Sunset size={12} /> {ss?.slice(0, 5)}
                  </span>
                );
              return null;
            }}
          />


          {/* row 3: weather icons */}
          <HRow
            label="الطقس"
            rows={allCols}
            selIdx={selIdx}
            render={(r) => <WeatherIcon r={r} />}
          />

          {/* row 4: wind direction */}
          <HRow
            label="اتجاه الرياح"
            rows={allCols}
            selIdx={selIdx}
            render={(r) => (
              <ArrowDown
                size={13}
                className="text-[#9fc3c9] mx-auto"
                style={{ transform: `rotate(${r.windDir + 180}deg)` }}
              />
            )}
          />

          {/* row 5: wind km/h - dark green */}
          <HRow
            label="الرياح كم/س"
            bg="bg-[#166534]/40"
            rows={allCols}
            selIdx={selIdx}
            render={(r) => (
              <span className="text-[11px] font-black text-white">{Math.round(r.windSpeed)}</span>
            )}
          />

          {/* row 6: gusts km/h - light green */}
          <HRow
            label="الهبات كم/س"
            bg="bg-[#4ade80]/15"
            rows={allCols}
            selIdx={selIdx}
            render={(r) => (
              <span className="text-[11px] font-black text-[#bbf7d0]">{Math.round(r.windGust)}</span>
            )}
          />

          {/* row 7: rain % - thin line */}
          <HRow
            label="المطر %"
            rows={allCols}
            selIdx={selIdx}
            render={(r) => (
              <div className="flex flex-col items-center">
                <div className="w-6 h-px bg-[#5f8a92] mb-0.5" />
                <span className="text-[9px] font-bold text-[#9fc3c9]">{Math.round(r.cloud)}%</span>
              </div>
            )}
          />

          {/* row 8: rain inches */}
          <HRow
            label="المطر مم"
            rows={allCols}
            selIdx={selIdx}
            render={(r) => (
              <span className="text-[10px] font-bold text-[#9fc3c9]">
                {r.precipitation.toFixed(1)}
              </span>
            )}
          />

          {/* row 9: pressure with orange sparkline */}
          <HRow
            label="الضغط"
            rows={allCols}
            selIdx={selIdx}
            render={(r, i) => {
              const vals = allCols.map((x) => x.pressure);
              const min = Math.min(...vals);
              const max = Math.max(...vals);
              const span = Math.max(1, max - min);
              const H = 30;
              const y = 4 + ((max - r.pressure) / span) * (H - 8);
              return (
                <div className="relative w-full" style={{ height: 30 }}>
                  {/* connecting line via absolutely positioned dots row */}
                  <span
                    className="absolute w-1.5 h-1.5 rounded-full"
                    style={{
                      top: y,
                      left: '50%',
                      transform: 'translateX(-50%)',
                      background: i === selIdx ? '#f2b613' : '#fb923c',
                    }}
                  />
                  <span className="absolute bottom-0 w-full text-center text-[9px] font-bold text-[#e8f1f2]">
                    {Math.round(r.pressure)}
                  </span>
                </div>
              );
            }}
          />

          {/* row 10: temperature */}
          <HRow
            label="الحرارة °م"
            rows={allCols}
            selIdx={selIdx}
            render={(r) => (
              <span className="text-[11px] font-black text-[#e8f1f2]">{Math.round(r.temp)}°</span>
            )}
          />

          {/* row 11: fish activity */}
          <HRow
            label={
              <span className="flex flex-col items-center gap-0.5">
                <span className="text-[8px] leading-none">نشاط السمك</span>
                <Fish size={12} className="text-[#38bdf8]" />
              </span>
            }
            rows={allCols}
            selIdx={selIdx}
            render={(r) => (
              <span className="flex gap-0.5">
                <Fish size={13} className="text-[#38bdf8]" />
                {r.fishingScore >= 55 && <Fish size={13} className="text-[#38bdf8]" />}
              </span>
            )}
          /> 


          {/* row 12: water temp */}
          <HRow
            label="حرارة الموية °م"
            rows={allCols}
            selIdx={selIdx}
            render={(r) => (
              <span className="text-[10px] font-bold text-[#7dd3fc]">
                {r.seaSurfaceTemp != null ? `${Math.round(r.seaSurfaceTemp)}°` : '—'}
              </span>
            )}
          /> {/* tide row: Port Sudan only */}
<TideRow city={city} rows={allCols} selIdx={selIdx} />
        </div>
      </div>

      <div className="px-3 py-1.5 text-center text-[10px] text-[#5f8a92]">
        المصدر: النموذج الأوروبي + الأمريكي - مثل ويندي
        {!active.isMarine && ' · التدفق النهري تقدير نمذجي وليس قراءة عدّاد رسمي'}
      </div>
    </div>
  );
}
