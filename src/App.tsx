import { useState, useMemo } from 'react';
import { Map as MapIcon, CalendarDays, Waves, Fish, RefreshCw } from 'lucide-react';
import { CITIES } from '@/lib/cities';
import type { CityId } from '@/lib/cities';
import { useWeather } from '@/hooks/useWeather';
import MapView from '@/components/MapView';
import ScheduleView from '@/components/ScheduleView';
import DepthsView from '@/components/DepthsView';
import FishView from '@/components/FishView';
import FishersChat from '@/components/FishersChat';

type Tab = 'map' | 'schedule' | 'depths' | 'fish';

const TABS: { id: Tab; label: string; icon: typeof MapIcon }[] = [
  { id: 'map', label: 'الخريطة', icon: MapIcon },
  { id: 'schedule', label: 'الجدول', icon: CalendarDays },
  { id: 'depths', label: 'الأعماق', icon: Waves },
  { id: 'fish', label: 'الأسماك', icon: Fish },
];

function FishLogo() {
  return (
    <div className="w-9 h-9 rounded-xl bg-[#0B1E3A] flex items-center justify-center border border-[#1d3a45]">
      <svg viewBox="0 0 64 64" className="w-6 h-6">
        <g transform="translate(32,32)">
          <path d="M -21 0 C -13 -12, 3 -16, 13 -9 C 17 -7, 20 -3, 21 0 C 20 3, 17 7, 13 9 C 3 16, -13 12, -21 0 Z" fill="#D4AF37"/>
          <path d="M -21 0 L -30 -9 C -28 -3, -28 3, -30 9 Z" fill="#D4AF37"/>
          <path d="M -10 -11 C -5 -16, 5 -16, 11 -10 C 5 -13, -4 -13, -10 -11 Z" fill="#B8952E"/>
          <path d="M -7 11 C -3 15, 4 15, 9 11 C 3 13, -2 13, -7 11 Z" fill="#B8952E"/>
          <circle cx="15" cy="-2" r="2" fill="#0B1E3A"/>
        </g>
      </svg>
    </div>
  );
}

export default function App() {
  const [tab, setTab] = useState<Tab>('map');
  const [city, setCity] = useState<CityId>('portsudan');
  const [selectedTime, setSelectedTime] = useState<number | null>(null);
  const { data: forecasts, loading, lastError, lastUpdate, degraded, reload } = useWeather();
  const [refreshing, setRefreshing] = useState(false);

  const activeCity = CITIES.find((c) => c.id === city)!;
  const bundle = forecasts[city];
  const current =
    selectedTime && bundle
      ? bundle.rows.find((r) => r.time === selectedTime) ?? bundle.rows[0]
      : bundle?.rows[0];

  const handleRefresh = async () => {
    setRefreshing(true);
    await reload();
    setRefreshing(false);
  };

  return (
    <div className="h-dvh flex flex-col" dir="rtl">
      {/* header */}
      <header className="shrink-0 bg-[#0d2229]/95 backdrop-blur border-b border-[#1d3a45] px-3 py-2.5 flex items-center gap-3 z-20">
        <FishLogo />
        <div className="flex-1 min-w-0">
          <h1 className="font-black text-lg leading-tight">صياد</h1>
          <p className="text-[10px] text-[#9fc3c9] truncate">
            {activeCity.name} — {activeCity.water}
            {lastUpdate && (
              <span dir="ltr" className="text-[#5f8a92]">
                {' '}
                · آخر تحديث {new Date(lastUpdate).toLocaleTimeString('ar-SD', {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
            )}
          </p>
        </div>
        <button
          onClick={handleRefresh}
          className="w-9 h-9 rounded-full bg-[#152d36] flex items-center justify-center hover:bg-[#1d3a45] transition-colors"
          aria-label="تحديث"
        >
          <RefreshCw size={15} className={`text-[#00e676] ${refreshing ? 'animate-spin' : ''}`} />
        </button>
      </header>

      {lastError && (
        <div className="px-3 py-1.5 bg-red-500/15 text-red-300 text-xs text-center">
          {lastError}
        </div>
      )}
      {degraded && !lastError && (
        <div className="px-3 py-1.5 bg-amber-500/15 text-amber-300 text-xs text-center">
          تقدير محلي احتياطي
        </div>
      )}

      {/* live now strip */}
      {current && (
        <div className="shrink-0 px-3 py-2 flex items-center gap-4 overflow-x-auto no-scrollbar bg-[#152d36]/60 border-b border-[#1d3a45]/50 text-xs">
          <span className="shrink-0">
            <span className="text-[#00e676] font-black" dir="ltr">
              {Math.round(current.temp)}°م
            </span>{' '}
            <span className="text-[#9fc3c9]">الحرارة</span>
          </span>
          <span className="shrink-0">
            <span className="font-black" dir="ltr">
              {Math.round(current.windSpeed)}
            </span>{' '}
            <span className="text-[#9fc3c9]">كم/س رياح</span>
          </span>
          <span className="shrink-0">
            <span className="font-black" dir="ltr">
              {Math.round(current.windGust)}
            </span>{' '}
            <span className="text-[#9fc3c9]">كم/س هبات</span>
          </span>
          {current.waveHeight != null && (
            <span className="shrink-0">
              <span className="font-black" dir="ltr">
                {current.waveHeight.toFixed(1)}م
              </span>{' '}
              <span className="text-[#9fc3c9]">الموج</span>
            </span>
          )}
          <span className="shrink-0">
            <span className="font-black text-[#00e676]" dir="ltr">
              {current.fishingScore}%
            </span>{' '}
            <span className="text-[#9fc3c9]">نسبة الصيد</span>
          </span>
        </div>
      )}

      {/* main */}
      <main className="flex-1 min-h-0 relative">
        {loading && !bundle && (
          <div className="absolute inset-0 flex items-center justify-center text-[#9fc3c9] text-sm z-10">
            جارٍ قراءة الأحوال...
          </div>
        )}
        <div className={`h-full ${loading && !bundle ? 'opacity-40' : ''}`}>
          {tab === 'map' && (
            <div className="h-full flex flex-col">
              <div className="flex-1 min-h-0">
                <MapView city={city} onCityChange={setCity} forecasts={forecasts} />
              </div>
              <FishersChat city={city} />
            </div>
          )}
          {tab === 'schedule' && (
            <ScheduleView
              city={city}
              onCityChange={setCity}
              forecasts={forecasts}
              selectedTime={selectedTime}
              onSelectTime={setSelectedTime}
            />
          )}
          {tab === 'depths' && <DepthsView city={city} forecasts={forecasts} />}
          {tab === 'fish' && <FishView city={city} />}
        </div>
      </main>

      {/* bottom nav */}
      <nav className="shrink-0 bg-[#0d2229] border-t border-[#1d3a45] px-2 py-1.5 flex z-20">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`flex-1 flex flex-col items-center gap-0.5 py-1.5 rounded-xl transition-colors ${
              tab === id ? 'text-[#00e676]' : 'text-[#5f8a92] hover:text-[#9fc3c9]'
            }`}
          >
            <Icon size={20} strokeWidth={tab === id ? 2.4 : 1.8} />
            <span className="text-[10px] font-bold">{label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
