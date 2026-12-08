import type { Map as LeafletMap } from 'leaflet';

export interface LatLng {
  lat: number;
  lon: number;
}
export type Polyline = LatLng[];

const OVERPASS = 'https://overpass-api.de/api/interpreter';

interface OverpassGeom {
  lat: number;
  lon: number;
}
interface OverpassEl {
  type: string;
  geometry?: OverpassGeom[];
}

/**
 * Fetch the real Nile channel geometry (centerline ways) around a point
 * from Overpass API. Returns polylines that run mid-water, or [] on failure.
 */
export async function fetchRiverPolylines(lat: number, lon: number): Promise<Polyline[]> {
  const q =
    `[out:json][timeout:15];(` +
    `way["waterway"="river"]["name"="النيل الأبيض"](around:25000,${lat},${lon});` +
    `way["waterway"="river"]["name"="النيل الأزرق"](around:25000,${lat},${lon});` +
    `way["waterway"="river"]["name"="النيل"](around:25000,${lat},${lon});` +
    `);out geom;`;
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 8000);
  try {
    const res = await fetch(`${OVERPASS}?data=${encodeURIComponent(q)}`, { signal: ctrl.signal });
    if (!res.ok) return [];
    const j = (await res.json()) as { elements?: OverpassEl[] };
    const out: Polyline[] = [];
    (j.elements ?? []).forEach((el) => {
      if (el.type === 'way' && el.geometry) {
        const pts = el.geometry.filter(
          (g) => typeof g?.lat === 'number' && typeof g?.lon === 'number'
        );
        if (pts.length >= 2) out.push(pts.map((g) => ({ lat: g.lat, lon: g.lon })));
      }
    });
    return out;
  } catch {
    return [];
  } finally {
    clearTimeout(t);
  }
}

function offset(p: LatLng, lat: number, lon: number): { x: number; y: number } {
  return {
    x: (lon - p.lon) * 111320 * Math.cos((p.lat * Math.PI) / 180),
    y: (lat - p.lat) * 110540,
  };
}

/** Snap a point to the nearest point on any river centerline (guaranteed mid-water). */
export function snapToPolylines(p: LatLng, lines: Polyline[]): LatLng {
  let best: LatLng | null = null;
  let bestD = Infinity;
  for (const line of lines) {
    for (let i = 0; i < line.length - 1; i++) {
      const a = line[i];
      const b = line[i + 1];
      const A = offset(p, a.lat, a.lon);
      const B = offset(p, b.lat, b.lon);
      const ABx = B.x - A.x;
      const ABy = B.y - A.y;
      const len2 = ABx * ABx + ABy * ABy;
      let t = 0;
      if (len2 > 0) t = Math.max(0, Math.min(1, -(A.x * ABx + A.y * ABy) / len2));
      const px = A.x + t * ABx;
      const py = A.y + t * ABy;
      const d = px * px + py * py;
      if (d < bestD) {
        bestD = d;
        best = {
          lat: p.lat + py / 110540,
          lon: p.lon + px / (111320 * Math.cos((p.lat * Math.PI) / 180)),
        };
      }
    }
  }
  return best ?? p;
}

/**
 * Draw the currently visible map tiles onto an offscreen canvas so pixel
 * colors can be sampled. Returns null if tiles are missing or CORS-tainted.
 */
function drawTiles(map: LeafletMap): CanvasRenderingContext2D | null {
  try {
    const cont = map.getContainer();
    const canvas = document.createElement('canvas');
    canvas.width = cont.clientWidth;
    canvas.height = cont.clientHeight;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    const cRect = cont.getBoundingClientRect();
    cont.querySelectorAll<HTMLImageElement>('.leaflet-tile').forEach((img) => {
      if (!img.complete || img.naturalWidth === 0) return;
      const r = img.getBoundingClientRect();
      ctx.drawImage(img, r.left - cRect.left, r.top - cRect.top, r.width, r.height);
    });
    return ctx;
  } catch {
    return null;
  }
}

/** Water-blue detection: works for OSM light blue (#aad3df) and dark satellite water. */
function isBlue(ctx: CanvasRenderingContext2D, x: number, y: number): boolean | null {
  try {
    const d = ctx.getImageData(x, y, 1, 1).data;
    const r = d[0];
    const g = d[1];
    const b = d[2];
    return b > 110 && b > r + 15 && g > r;
  } catch {
    return null; // canvas tainted (tiles without CORS): cannot verify
  }
}

/**
 * Automatic blue-water check: if the pixel under the marker is not blue,
 * walk a spiral of 0.002° steps (up to 20 rings, 8 directions each) until
 * the pixel is blue. Returns the corrected position, the original if it is
 * already on water, or null when the map pixels cannot be read.
 */
export function autoCorrectToWater(map: LeafletMap, lat: number, lon: number): LatLng | null {
  const ctx = drawTiles(map);
  if (!ctx) return null;
  const at = (la: number, lo: number): boolean | null => {
    const pt = map.latLngToContainerPoint([la, lo]);
    return isBlue(ctx, Math.round(pt.x), Math.round(pt.y));
  };
  if (at(lat, lon) === true) return { lat, lon };
  const step = 0.002;
  for (let i = 1; i <= 20; i++) {
    const d = step * i;
    const dirs: [number, number][] = [
      [d, 0],
      [-d, 0],
      [0, d],
      [0, -d],
      [d, d],
      [-d, -d],
      [d, -d],
      [-d, d],
    ];
    for (const [dlat, dlon] of dirs) {
      const la = lat + dlat;
      const lo = lon + dlon;
      if (at(la, lo) === true) return { lat: la, lon: lo };
    }
  }
  return null;
}
