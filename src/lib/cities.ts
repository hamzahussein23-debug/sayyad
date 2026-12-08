export type CityId = 'portsudan' | 'khartoum' | 'kosti';

export interface City {
  id: CityId;
  name: string;
  water: string;
  lat: number;
  lon: number;
  isMarine: boolean;
  fish: string[];
  spots: { name: string; lat: number; lon: number }[];
}

export const CITIES: City[] = [
  {
    id: 'portsudan',
    name: 'بورتسودان',
    water: 'البحر الأحمر',
    lat: 19.6125,
    lon: 37.232,
    isMarine: true,
    fish: ['الناجل', 'الشعور', 'الكنعد', 'الهامور', 'المرجان', 'البهار'],
    spots: [
      { name: 'مدخل الميناء', lat: 19.6125, lon: 37.245 },
      { name: 'شعب الرومي - سنجانب', lat: 19.685, lon: 37.35 },
      { name: 'خليج فلامنغو', lat: 19.56, lon: 37.25 },
    ],
  },
  {
    id: 'khartoum',
    name: 'الخرطوم',
    water: 'النيل',
    lat: 15.6115,
    lon: 32.511,
    isMarine: false,
    fish: ['البلطي', 'البياض', 'القرموط', 'قشر البياض', 'البني', 'الشل'],
    spots: [
      { name: 'المقرن - وسط الماء', lat: 15.618, lon: 32.522 },
      { name: 'النيل الأزرق - وسط الماء', lat: 15.615, lon: 32.535 },
      { name: 'النيل الأبيض - وسط الماء', lat: 15.605, lon: 32.505 },
    ],
  },
  {
    id: 'kosti',
    name: 'كوستي',
    water: 'النيل الأبيض',
    lat: 13.1685,
    lon: 32.6715,
    isMarine: false,
    fish: ['البلطي', 'البياض', 'القرموط', 'قشر البياض', 'البني', 'الشل'],
    spots: [
      { name: 'النيل الأبيض - وسط الماء ١', lat: 13.17, lon: 32.695 },
      { name: 'النيل الأبيض - وسط الماء ٢', lat: 13.18, lon: 32.7 },
      { name: 'النيل الأبيض - وسط الماء ٣', lat: 13.16, lon: 32.69 },
    ],
  },
];
