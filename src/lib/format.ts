import type { City } from './cities';

export function timeLabel(ms: number): string {
  return new Date(ms).toLocaleTimeString('ar-SD', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

export function dayLabel(ms: number): string {
  return new Date(ms).toLocaleDateString('ar-SD', { weekday: 'long', day: 'numeric', month: 'long' });
}

export function hourLabel(ms: number): string {
  return new Date(ms).toLocaleTimeString('ar-SD', { hour: '2-digit', hour12: true });
}

export function windDirAr(deg: number): string {
  const dirs = ['ش', 'ش ش ق', 'ش ق', 'ق ش ق', 'ق', 'ج ق', 'ج', 'ج ش ج', 'ش ج'];
  return dirs[Math.round(deg / 45) % 8];
}

export function scoreLabel(s: number): { text: string; cls: string } {
  if (s >= 75) return { text: 'ممتاز', cls: 'text-emerald-400' };
  if (s >= 55) return { text: 'جيد', cls: 'text-lime-400' };
  if (s >= 35) return { text: 'متوسط', cls: 'text-amber-400' };
  return { text: 'ضعيف', cls: 'text-red-400' };
}

export function beaufort(kmh: number): number {
  const t = [1, 5, 11, 19, 28, 38, 49, 61, 74, 88, 102, 117];
  let b = 12;
  for (let i = 0; i < t.length; i++) {
    if (kmh < t[i]) {
      b = i;
      break;
    }
  }
  return b;
}
