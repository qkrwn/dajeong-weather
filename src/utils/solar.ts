import type { LatLng } from '../types/weather';

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

export interface SunPosition {
  altitudeDeg: number;
  azimuthDeg: number;
}

export type ShadeMode =
  | 'left_shade'
  | 'right_shade'
  | 'overhead'
  | 'front_sun'
  | 'back_sun'
  | 'night'
  | 'cloudy'
  | 'rainy';

export interface WalkingShadeGuidance {
  mode: ShadeMode;
  headline: string;
  detail: string;
  shadeBadge: string;
  recommendedSide: 'left' | 'right' | 'either';
  relativeSunSide: 'left' | 'right' | 'front' | 'back' | 'overhead' | 'none';
  sunVisible: boolean;
}

function normalizeDeg(deg: number): number {
  const m = deg % 360;
  return m < 0 ? m + 360 : m;
}

/**
 * Pure TypeScript solar position calculator (NOAA/Meeus approximation).
 * Internal astronomical coordinates are kept strictly inside this module.
 */
export function getSunPosition(date: Date, lat: number, lon: number): SunPosition {
  const jd = date.getTime() / 86400000 + 2440587.5;
  const n = jd - 2451545.0;

  const meanLong = normalizeDeg(280.46 + 0.9856474 * n);
  const meanAnom = normalizeDeg(357.528 + 0.9856003 * n) * DEG2RAD;

  const eclipticLong =
    normalizeDeg(
      meanLong + 1.915 * Math.sin(meanAnom) + 0.02 * Math.sin(2 * meanAnom),
    ) * DEG2RAD;

  const obliquity = (23.439 - 0.0000004 * n) * DEG2RAD;

  const sinDec = Math.sin(obliquity) * Math.sin(eclipticLong);
  const dec = Math.asin(Math.max(-1, Math.min(1, sinDec)));

  const y = Math.cos(obliquity) * Math.sin(eclipticLong);
  const x = Math.cos(eclipticLong);
  const ra = Math.atan2(y, x);

  const gmst = normalizeDeg(280.46061837 + 360.98564736629 * n);
  const lst = normalizeDeg(gmst + lon) * DEG2RAD;

  let hourAngle = lst - ra;
  while (hourAngle > Math.PI) hourAngle -= 2 * Math.PI;
  while (hourAngle < -Math.PI) hourAngle += 2 * Math.PI;

  const latRad = lat * DEG2RAD;
  const sinAlt =
    Math.sin(latRad) * Math.sin(dec) +
    Math.cos(latRad) * Math.cos(dec) * Math.cos(hourAngle);
  const alt = Math.asin(Math.max(-1, Math.min(1, sinAlt)));

  const cosAlt = Math.max(1e-6, Math.cos(alt));
  const cosAz =
    (Math.sin(dec) - Math.sin(alt) * Math.sin(latRad)) /
    (cosAlt * Math.max(1e-6, Math.cos(latRad)));
  const clampedCosAz = Math.max(-1, Math.min(1, cosAz));
  let az = Math.acos(clampedCosAz) * RAD2DEG;
  if (Math.sin(hourAngle) > 0) {
    az = 360 - az;
  }

  return {
    altitudeDeg: alt * RAD2DEG,
    azimuthDeg: normalizeDeg(az),
  };
}

/**
 * Computes walking direction clockwise from true north (0..360).
 */
export function calculateBearing(from: LatLng, to: LatLng): number {
  const lat1 = from.lat * DEG2RAD;
  const lat2 = to.lat * DEG2RAD;
  const dLon = (to.lon - from.lon) * DEG2RAD;

  const y = Math.sin(dLon) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLon);

  return normalizeDeg(Math.atan2(y, x) * RAD2DEG);
}

/**
 * Distance in meters between two coordinates using Haversine formula.
 */
export function haversineMeters(a: LatLng, b: LatLng): number {
  const R = 6371000;
  const dLat = (b.lat - a.lat) * DEG2RAD;
  const dLon = (b.lon - a.lon) * DEG2RAD;
  const lat1 = a.lat * DEG2RAD;
  const lat2 = b.lat * DEG2RAD;

  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) * Math.sin(dLon / 2);

  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Parses KST ISO string like '2026-07-15T14:00' into an accurate Date object.
 */
export function parseKstDate(isoLike: string): Date {
  if (!isoLike) return new Date();
  if (isoLike.includes('+') || isoLike.endsWith('Z')) {
    const parsed = new Date(isoLike);
    return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
  }
  const normalized = isoLike.length === 16 ? `${isoLike}:00+09:00` : `${isoLike}+09:00`;
  const parsed = new Date(normalized);
  return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
}

/**
 * Translates internal solar geometry and weather conditions into everyday Korean shade advice.
 */
export function analyzeWalkingShade(params: {
  from: LatLng;
  to: LatLng;
  date: Date;
  weatherCode: number;
  shortwaveRadiation: number;
  precipitation: number;
  precipitationProbability?: number;
}): WalkingShadeGuidance {
  const {
    from,
    to,
    date,
    weatherCode,
    shortwaveRadiation,
    precipitation,
    precipitationProbability = 0,
  } = params;

  const isRainyWeather =
    precipitation > 0.2 ||
    (weatherCode >= 51 && weatherCode <= 99) ||
    precipitationProbability >= 75;

  if (isRainyWeather) {
    return {
      mode: 'rainy',
      headline: '비·눈 소식이 있어 그늘보다 우산과 미끄럼 주의가 먼저예요',
      detail:
        '햇볕 걱정 없이 걸을 수 있지만 노면이 젖어 있을 수 있어요. 우산을 챙기고 물웅덩이를 피해 안전한 보도로 이동하세요.',
      shadeBadge: '우산 챙기기',
      recommendedSide: 'either',
      relativeSunSide: 'none',
      sunVisible: false,
    };
  }

  const mid: LatLng = {
    lat: (from.lat + to.lat) / 2,
    lon: (from.lon + to.lon) / 2,
  };
  const sun = getSunPosition(date, mid.lat, mid.lon);

  if (sun.altitudeDeg <= 4) {
    return {
      mode: 'night',
      headline: '지금은 해가 져서 눈부심 없이 편하게 걸을 수 있어요',
      detail:
        '따가운 햇볕이 없는 시간대예요. 가로등이 밝고 보도가 넓은 길이나 공원 산책로를 따라 여유롭게 걸어보세요.',
      shadeBadge: '눈부심 없는 시간',
      recommendedSide: 'either',
      relativeSunSide: 'none',
      sunVisible: false,
    };
  }

  const isOvercast =
    weatherCode === 3 ||
    weatherCode === 45 ||
    weatherCode === 48 ||
    shortwaveRadiation < 90;

  if (isOvercast) {
    return {
      mode: 'cloudy',
      headline: '구름이 햇빛을 부드럽게 가려줘 어느 쪽 인도로 걸어도 편안해요',
      detail:
        '강한 직사광선이 없는 흐린 하늘이에요. 건물 그늘을 찾지 않아도 괜찮으니 나무가 많은 녹지길로 산책해 보세요.',
      shadeBadge: '구름 그늘 쾌적',
      recommendedSide: 'either',
      relativeSunSide: 'none',
      sunVisible: false,
    };
  }

  if (sun.altitudeDeg >= 64) {
    return {
      mode: 'overhead',
      headline: '지금은 해가 머리 위라 건물 그늘이 짧아요 · 양산이나 모자를 챙기세요',
      detail:
        '한낮의 햇볕이 거의 수직으로 내리쬐고 있어요. 나무 그늘이 이어진 공원길로 우회하거나 양산·모자로 햇볕을 가려주세요.',
      shadeBadge: '양산·모자 추천',
      recommendedSide: 'either',
      relativeSunSide: 'overhead',
      sunVisible: true,
    };
  }

  const walkBearing = calculateBearing(from, to);
  // Relative angle in (-180, 180]: positive means sun is to the walker's right.
  const relative = ((sun.azimuthDeg - walkBearing + 540) % 360) - 180;

  if (Math.abs(relative) <= 25) {
    return {
      mode: 'front_sun',
      headline: '진행 방향 정면에서 햇빛이 비쳐요 · 선글라스나 모자가 좋아요',
      detail:
        '앞쪽에서 햇빛이 들어와 눈이 부실 수 있어요. 가로수가 풍성한 쪽 보도를 선택하고 중간중간 공원 그늘을 거쳐가면 훨씬 쾌적해요.',
      shadeBadge: '정면 햇빛 주의',
      recommendedSide: 'either',
      relativeSunSide: 'front',
      sunVisible: true,
    };
  }

  if (Math.abs(relative) >= 155) {
    return {
      mode: 'back_sun',
      headline: '등 뒤에서 해가 비쳐 눈부심 없이 걷기 좋아요',
      detail:
        '얼굴에 직접 햇빛이 닿지 않아 시야가 편안해요. 목덜미가 뜨거울 수 있으니 챙 있는 모자나 나무 그늘길을 함께 활용해 보세요.',
      shadeBadge: '눈부심 적음',
      recommendedSide: 'either',
      relativeSunSide: 'back',
      sunVisible: true,
    };
  }

  if (relative > 0) {
    // Sun is on the walker's RIGHT -> buildings on the RIGHT block the sun and cast shade onto the RIGHT sidewalk.
    return {
      mode: 'right_shade',
      headline: '진행 방향 오른쪽 인도에 건물 그늘이 져요',
      detail:
        '햇빛이 오른쪽 건물 너머에서 비치고 있어 오른쪽 보도 쪽이 훨씬 시원해요. 왼쪽 인도는 햇볕이 그대로 드니 오른쪽으로 걸어보세요.',
      shadeBadge: '오른쪽 보도 그늘',
      recommendedSide: 'right',
      relativeSunSide: 'right',
      sunVisible: true,
    };
  }

  // Sun is on the walker's LEFT -> buildings on the LEFT cast shade onto the LEFT sidewalk.
  return {
    mode: 'left_shade',
    headline: '진행 방향 왼쪽 인도에 건물 그늘이 져요',
    detail:
      '햇빛이 왼쪽 건물 너머에서 비치고 있어 왼쪽 보도 쪽이 훨씬 시원해요. 오른쪽 인도는 햇볕이 강하게 드니 왼쪽으로 걸어보세요.',
    shadeBadge: '왼쪽 보도 그늘',
    recommendedSide: 'left',
    relativeSunSide: 'left',
    sunVisible: true,
  };
}
