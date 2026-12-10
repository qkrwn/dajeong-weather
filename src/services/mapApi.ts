import type { LatLng, ParkSpot, PlaceSuggestion, WalkRoute } from '../types/weather';
import { haversineMeters } from '../utils/solar';

async function fetchJsonWithTimeout<T>(
  url: string,
  timeoutMs: number,
  init?: RequestInit,
): Promise<T> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...init, signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as T;
  } finally {
    window.clearTimeout(timer);
  }
}

// Curated Korean landmark fallbacks when Nominatim is unavailable or slow
const FALLBACK_LANDMARKS: PlaceSuggestion[] = [
  { id: 'lm-seoul-cityhall', name: '서울특별시청 (중구 태평로)', shortName: '서울시청', lat: 37.5665, lon: 126.978 },
  { id: 'lm-gwanghwamun', name: '광화문광장 (서울 종로구)', shortName: '광화문광장', lat: 37.5724, lon: 126.9769 },
  { id: 'lm-cheonggye', name: '청계광장 (서울 중구)', shortName: '청계광장', lat: 37.569, lon: 126.9776 },
  { id: 'lm-deoksugung', name: '덕수궁 돌담길 (서울 중구)', shortName: '덕수궁 돌담길', lat: 37.5658, lon: 126.9749 },
  { id: 'lm-namsan', name: '남산공원 백범광장 (서울 중구)', shortName: '남산공원', lat: 37.5559, lon: 126.9784 },
  { id: 'lm-yeouido', name: '여의도 한강공원 (서울 영등포구)', shortName: '여의도공원', lat: 37.5284, lon: 126.9328 },
  { id: 'lm-seoulforest', name: '서울숲 공원 (서울 성동구)', shortName: '서울숲', lat: 37.5444, lon: 127.0374 },
  { id: 'lm-busan-citizen', name: '부산시민공원 (부산 부산진구)', shortName: '부산시민공원', lat: 35.1682, lon: 129.0575 },
  { id: 'lm-haeundae', name: '해운대 해수욕장 산책로 (부산 해운대구)', shortName: '해운대', lat: 35.1587, lon: 129.1604 },
  { id: 'lm-jeju-sara', name: '사라봉공원 (제주시 건입동)', shortName: '사라봉공원', lat: 33.5162, lon: 126.5488 },
];

interface NominatimRow {
  place_id: number;
  display_name: string;
  lat: string;
  lon: string;
  name?: string;
}

export async function searchPlaces(query: string): Promise<PlaceSuggestion[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];

  try {
    const url =
      `https://nominatim.openstreetmap.org/search?format=json&countrycodes=kr&limit=5` +
      `&accept-language=ko&q=${encodeURIComponent(trimmed)}`;
    const rows = await fetchJsonWithTimeout<NominatimRow[]>(url, 6500);
    if (Array.isArray(rows) && rows.length > 0) {
      return rows.map((r) => {
        const parts = r.display_name.split(',').map((s) => s.trim());
        const shortName = r.name || parts[0] || trimmed;
        return {
          id: String(r.place_id),
          name: parts.slice(0, 3).join(' · '),
          shortName,
          lat: Number(r.lat),
          lon: Number(r.lon),
        };
      });
    }
  } catch {
    // Fall through to local landmark matching
  }

  const lower = trimmed.toLowerCase();
  return FALLBACK_LANDMARKS.filter(
    (item) =>
      item.name.toLowerCase().includes(lower) ||
      item.shortName.toLowerCase().includes(lower),
  );
}

// Curated green spaces per major Korean city for reliable fallback if Overpass times out
const CITY_FALLBACK_PARKS: {
  center: LatLng;
  spots: Omit<ParkSpot, 'distanceFromMidMeters'>[];
}[] = [
  {
    center: { lat: 37.5665, lon: 126.978 },
    spots: [
      { id: 'fp-seoul-1', name: '덕수궁 돌담길 녹지', typeLabel: '정원·산책길', lat: 37.5659, lon: 126.9746 },
      { id: 'fp-seoul-2', name: '청계천 수변 산책로', typeLabel: '하천 산책로', lat: 37.5691, lon: 126.9815 },
      { id: 'fp-seoul-3', name: '서울광장 잔디마당', typeLabel: '도시 공원', lat: 37.5656, lon: 126.978 },
      { id: 'fp-seoul-4', name: '정동근린공원', typeLabel: '숲 공원', lat: 37.5673, lon: 126.9704 },
      { id: 'fp-seoul-5', name: '경희궁 공원', typeLabel: '역사 공원', lat: 37.5712, lon: 126.9682 },
    ],
  },
  {
    center: { lat: 35.1796, lon: 129.0756 },
    spots: [
      { id: 'fp-busan-1', name: '부산시민공원 숲길', typeLabel: '도시 공원', lat: 35.1682, lon: 129.0575 },
      { id: 'fp-busan-2', name: '온천천 시민공원', typeLabel: '하천 산책로', lat: 35.1885, lon: 129.0868 },
      { id: 'fp-busan-3', name: '송상현광장 녹지', typeLabel: '정원·광장', lat: 35.1656, lon: 129.0644 },
      { id: 'fp-busan-4', name: '배산 성지 숲길', typeLabel: '숲 공원', lat: 35.1742, lon: 129.0931 },
    ],
  },
  {
    center: { lat: 37.4563, lon: 126.7052 },
    spots: [
      { id: 'fp-incheon-1', name: '인천중앙공원 그늘길', typeLabel: '도시 공원', lat: 37.4547, lon: 126.6989 },
      { id: 'fp-incheon-2', name: '구월근린공원', typeLabel: '근린 공원', lat: 37.4521, lon: 126.7118 },
      { id: 'fp-incheon-3', name: '석바위공원', typeLabel: '숲 공원', lat: 37.4589, lon: 126.6915 },
    ],
  },
  {
    center: { lat: 35.8714, lon: 128.6014 },
    spots: [
      { id: 'fp-daegu-1', name: '국채보상운동기념공원', typeLabel: '도시 공원', lat: 35.8686, lon: 128.6011 },
      { id: 'fp-daegu-2', name: '2·28기념중앙공원', typeLabel: '도시 공원', lat: 35.8698, lon: 128.5973 },
      { id: 'fp-daegu-3', name: '신천 수변 산책로', typeLabel: '하천 산책로', lat: 35.8692, lon: 128.6095 },
    ],
  },
  {
    center: { lat: 36.3504, lon: 127.3845 },
    spots: [
      { id: 'fp-daejeon-1', name: '보라매공원', typeLabel: '도시 공원', lat: 36.3531, lon: 127.3879 },
      { id: 'fp-daejeon-2', name: '샘머리공원', typeLabel: '숲 공원', lat: 36.3585, lon: 127.3886 },
      { id: 'fp-daejeon-3', name: '한밭수목원 산책길', typeLabel: '정원·수목원', lat: 36.3688, lon: 127.3881 },
    ],
  },
  {
    center: { lat: 35.1595, lon: 126.8526 },
    spots: [
      { id: 'fp-gwangju-1', name: '상무시민공원', typeLabel: '도시 공원', lat: 35.1565, lon: 126.8435 },
      { id: 'fp-gwangju-2', name: '5·18기념공원 숲길', typeLabel: '숲 공원', lat: 35.1558, lon: 126.8576 },
      { id: 'fp-gwangju-3', name: '광주천 산책로', typeLabel: '하천 산책로', lat: 35.1651, lon: 126.8588 },
    ],
  },
  {
    center: { lat: 37.7519, lon: 128.8761 },
    spots: [
      { id: 'fp-gangneung-1', name: '남대천 수변공원', typeLabel: '하천 산책로', lat: 37.7478, lon: 128.8861 },
      { id: 'fp-gangneung-2', name: '교동 솔올공원', typeLabel: '솔숲 공원', lat: 37.7641, lon: 128.8794 },
      { id: 'fp-gangneung-3', name: '월화거리 녹지길', typeLabel: '도심 산책로', lat: 37.7544, lon: 128.8975 },
    ],
  },
  {
    center: { lat: 33.4996, lon: 126.5312 },
    spots: [
      { id: 'fp-jeju-1', name: '신산공원 숲길', typeLabel: '도시 공원', lat: 33.5046, lon: 126.5326 },
      { id: 'fp-jeju-2', name: '제주시민복지타운 공원', typeLabel: '잔디 공원', lat: 33.4918, lon: 126.5262 },
      { id: 'fp-jeju-3', name: '산지천 수변 산책로', typeLabel: '하천 산책로', lat: 33.5122, lon: 126.5282 },
    ],
  },
];

function buildFallbackParks(center: LatLng): ParkSpot[] {
  for (const group of CITY_FALLBACK_PARKS) {
    if (haversineMeters(center, group.center) < 9000) {
      return group.spots
        .map((s) => ({
          ...s,
          distanceFromMidMeters: Math.round(haversineMeters(center, s)),
        }))
        .sort((a, b) => a.distanceFromMidMeters - b.distanceFromMidMeters)
        .slice(0, 5);
    }
  }

  // Generic gentle green-zone waypoints around any custom Korean coordinate
  const offsets = [
    { dLat: 0.0028, dLon: 0.0022, name: '주변 가로수 쉼터', typeLabel: '녹지 쉼터' },
    { dLat: -0.0024, dLon: 0.0026, name: '인근 작은 공원길', typeLabel: '근린 공원' },
    { dLat: 0.0019, dLon: -0.0031, name: '그늘진 산책 코너', typeLabel: '산책길' },
  ];
  return offsets.map((o, idx) => {
    const pt = { lat: center.lat + o.dLat, lon: center.lon + o.dLon };
    return {
      id: `fp-gen-${idx}`,
      name: o.name,
      typeLabel: o.typeLabel,
      lat: pt.lat,
      lon: pt.lon,
      distanceFromMidMeters: Math.round(haversineMeters(center, pt)),
    };
  });
}

interface OverpassElement {
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: {
    name?: string;
    leisure?: string;
    natural?: string;
    waterway?: string;
  };
}

interface OverpassResponse {
  elements?: OverpassElement[];
}

export async function fetchNearbyParks(
  center: LatLng,
  radiusMeters = 1200,
): Promise<{ parks: ParkSpot[]; isFallback: boolean }> {
  const query = `[out:json][timeout:5];
(
  node["leisure"~"^(park|garden)$"]["name"](around:${radiusMeters},${center.lat},${center.lon});
  way["leisure"~"^(park|garden)$"]["name"](around:${radiusMeters},${center.lat},${center.lon});
  way["natural"="wood"]["name"](around:${radiusMeters},${center.lat},${center.lon});
  way["waterway"="river"]["name"](around:${radiusMeters},${center.lat},${center.lon});
);
out center 25;`;

  try {
    const data = await fetchJsonWithTimeout<OverpassResponse>(
      'https://overpass-api.de/api/interpreter',
      6000,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: `data=${encodeURIComponent(query)}`,
      },
    );

    const seen = new Set<string>();
    const parsed: ParkSpot[] = [];

    for (const el of data.elements ?? []) {
      const name = el.tags?.name?.trim();
      const lat = el.lat ?? el.center?.lat;
      const lon = el.lon ?? el.center?.lon;
      if (!name || typeof lat !== 'number' || typeof lon !== 'number') continue;
      if (seen.has(name)) continue;
      seen.add(name);

      const typeLabel =
        el.tags?.waterway === 'river'
          ? '하천 산책로'
          : el.tags?.natural === 'wood'
            ? '숲길'
            : el.tags?.leisure === 'garden'
              ? '정원'
              : '공원';

      parsed.push({
        id: `ov-${el.id}`,
        name,
        typeLabel,
        lat,
        lon,
        distanceFromMidMeters: Math.round(haversineMeters(center, { lat, lon })),
      });
    }

    parsed.sort((a, b) => a.distanceFromMidMeters - b.distanceFromMidMeters);
    if (parsed.length > 0) {
      return { parks: parsed.slice(0, 5), isFallback: false };
    }
  } catch {
    // Graceful fallback below
  }

  return { parks: buildFallbackParks(center), isFallback: true };
}

interface OsrmResponse {
  code?: string;
  routes?: {
    distance: number;
    duration: number;
    geometry: {
      coordinates: [number, number][];
    };
  }[];
}

function buildFallbackWalkRoute(points: LatLng[]): WalkRoute {
  let rawDist = 0;
  for (let i = 0; i < points.length - 1; i++) {
    rawDist += haversineMeters(points[i], points[i + 1]);
  }
  // Account slightly for urban street detour factor (1.18x) and 4.2 km/h pace (70 m/min)
  const distanceMeters = Math.max(50, Math.round(rawDist * 1.18));
  const durationMinutes = Math.max(1, Math.round((distanceMeters / 1000 / 4.2) * 60));

  return {
    coordinates: points.map((p) => [p.lat, p.lon] as [number, number]),
    distanceMeters,
    durationMinutes,
    isFallback: true,
  };
}

export async function fetchWalkingRoute(points: LatLng[]): Promise<WalkRoute> {
  if (points.length < 2) {
    return {
      coordinates: points.map((p) => [p.lat, p.lon]),
      distanceMeters: 0,
      durationMinutes: 0,
      isFallback: false,
    };
  }

  const coordStr = points.map((p) => `${p.lon.toFixed(6)},${p.lat.toFixed(6)}`).join(';');
  const url = `https://routing.openstreetmap.de/routed-foot/route/v1/foot/${coordStr}?overview=full&geometries=geojson`;

  try {
    const res = await fetchJsonWithTimeout<OsrmResponse>(url, 6000);
    const route = res.routes?.[0];
    if (res.code === 'Ok' && route && route.geometry?.coordinates?.length >= 2) {
      const coords: [number, number][] = route.geometry.coordinates.map(([lon, lat]) => [lat, lon]);
      const distanceMeters = Math.round(route.distance);
      // 4.2 km/h realistic relaxed walking speed blended with OSRM duration
      const durationMinutes = Math.max(
        1,
        Math.round((distanceMeters / 1000 / 4.2) * 60),
      );
      return {
        coordinates: coords,
        distanceMeters,
        durationMinutes,
        isFallback: false,
      };
    }
  } catch {
    // Graceful fallback below
  }

  return buildFallbackWalkRoute(points);
}
