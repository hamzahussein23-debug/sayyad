import { CITIES } from '@/lib/cities';
import type { CityId } from '@/lib/cities';
import { Fish, Sun, Sunset, Moon } from 'lucide-react';

interface Props {
  city: CityId;
}

interface FishEntry {
  name: string;
  depth: string;
  time: 'صباح' | 'عصر' | 'ليل';
  baits: [string, string, string]; // [الأفضل, بديل, طوارئ]
}

const RIVER_GUIDE: FishEntry[] = [
  {
    name: 'البلطي',
    depth: '1–4م',
    time: 'صباح',
    baits: ['الريم الأخضر', 'الصارقيل - دود الأرض', 'العجينة بالخبز'],
  },
  {
    name: 'البياض',
    depth: '1–4م',
    time: 'صباح',
    baits: ['السمك الصغير الحي', 'الصارقيل الكبير', 'قطع السمك الطازج'],
  },
  {
    name: 'القرموط',
    depth: '2–6م',
    time: 'ليل',
    baits: ['كبدة الدجاج', 'الصارقيل الكبير + أمعاء الدجاج', 'قطع السمك المتخمر الزفر'],
  },
  {
    name: 'قشر البياض',
    depth: '1–3م',
    time: 'صباح',
    baits: ['السمك الحي', 'الصارقيل الكبير', 'السردين المقطع'],
  },
  {
    name: 'البني / الدبس',
    depth: '1–3م',
    time: 'عصر',
    baits: ['العجينة', 'القمح المنقوع - الغلة', 'الصارقيل'],
  },
  {
    name: 'الشل / الكبروس',
    depth: '2–5م',
    time: 'ليل',
    baits: ['الصارقيل', 'العجينة', 'قطع السمك الصغير'],
  },
];

const MARINE_GUIDE: FishEntry[] = [
  {
    name: 'الناجل',
    depth: '5–25م',
    time: 'صباح',
    baits: ['السردين الحي', 'الحبار الطازج - الكاليماري', 'السمك الحي الصغير - العيدة'],
  },
  {
    name: 'الشعور',
    depth: '10–40م',
    time: 'عصر',
    baits: ['الجمبري - الروبيان الطازج', 'السردين الحي', 'الحبار المقطع'],
  },
  {
    name: 'الكنعد',
    depth: '20–60م',
    time: 'صباح',
    baits: ['السمك الحي - سردين أو ماكريل حي', 'السبيط الحي', 'قطع السردين الطازج'],
  },
  {
    name: 'الهامور / الوقار',
    depth: '30–80م',
    time: 'ليل',
    baits: ['الحبار المقطع', 'السردين الحي', 'السمك الحي الصغير'],
  },
  {
    name: 'المرجان',
    depth: '10–40م',
    time: 'عصر',
    baits: ['الجمبري الطازج', 'السردين المقطع', 'الحبار المقطع'],
  },
  {
    name: 'البهار / البونجز',
    depth: '5–20م',
    time: 'صباح',
    baits: ['السردين الحي', 'الحبار', 'الجمبري'],
  },
];

const TIME_ICON = { صباح: Sun, عصر: Sunset, ليل: Moon } as const;
const BAITS_LABEL = ['الأفضل', 'بديل', 'طوارئ'];
const BAITS_CLS = ['text-[#00e676]', 'text-[#fbbf24]', 'text-[#f87171]'];

export default function FishView({ city }: Props) {
  const active = CITIES.find((c) => c.id === city)!;
  const guide = active.isMarine ? MARINE_GUIDE : RIVER_GUIDE;

  return (
    <div className="h-full flex flex-col overflow-y-auto px-3 pt-3 pb-4 space-y-3">
      <h2 className="font-black text-lg">دليل الأسماك — {active.water}</h2>

      <div className="grid grid-cols-1 gap-3">
        {guide.map((f) => {
          const TimeIcon = TIME_ICON[f.time];
          return (
            <div
              key={f.name}
              className="bg-[#152d36] border border-[#1d3a45] rounded-2xl p-4 flex gap-3"
            >
              <div className="w-12 h-12 rounded-full bg-[#0a2d4d] flex items-center justify-center shrink-0">
                <Fish size={24} className="text-[#D4AF37]" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold">{f.name}</span>
                  <span className="flex items-center gap-1 text-[10px] font-bold text-[#9fc3c9]">
                    <TimeIcon size={11} /> {f.time}
                  </span>
                </div>
                <div className="text-[10px] text-[#9fc3c9] mt-0.5">العمق: {f.depth}</div>
                <div className="mt-2 space-y-1">
                  {f.baits.map((b, i) => (
                    <div key={i} className="text-[11px] flex items-center gap-1.5">
                      <span className={`${BAITS_CLS[i]} font-bold`}>
                        {i + 1}) {BAITS_LABEL[i]}:
                      </span>
                      <span className="text-[#e8f1f2]">{b}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <p className="text-[10px] text-[#5f8a92] text-center leading-relaxed">
        لو الطعم الأول ما متوفر - جرب الثاني - ولو الثاني ما متوفر - جرب الثالث - وما تطلع بطعم واحد
        بس
      </p>
      <p className="text-[10px] text-[#5f8a92] text-center">
        دليل إرشادي لأبرز الأنواع في {active.water} قرب {active.name}
      </p>
    </div>
  );
}
