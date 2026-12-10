import type {
  AirGrade,
  DryDirection,
  DryLocation,
  ExerciseIntensity,
  HomeStructure,
  HourlyWeatherPoint,
  LaundryType,
  StatusTone,
  TempSensitivity,
  WeatherDataset,
  WeatherIconKind,
} from '../types/weather';

// ============================================================================
// 1. AirKorea Grade Conversion (Internal units never shown in UI)
// ============================================================================

export function ozoneUgToPpm(ozoneUgM3: number): number {
  if (!Number.isFinite(ozoneUgM3) || ozoneUgM3 < 0) return 0;
  return ozoneUgM3 / 1963;
}

export function getPm25Grade(pm25: number): AirGrade {
  if (pm25 <= 15) return 'good';
  if (pm25 <= 35) return 'moderate';
  if (pm25 <= 75) return 'bad';
  return 'very_bad';
}

export function getPm10Grade(pm10: number): AirGrade {
  if (pm10 <= 30) return 'good';
  if (pm10 <= 80) return 'moderate';
  if (pm10 <= 150) return 'bad';
  return 'very_bad';
}

export function getOzoneGrade(ozonePpm: number): AirGrade {
  if (ozonePpm <= 0.03) return 'good';
  if (ozonePpm <= 0.09) return 'moderate';
  if (ozonePpm <= 0.15) return 'bad';
  return 'very_bad';
}

export interface GradeMeta {
  label: string;
  tone: StatusTone;
  badgeBg: string;
  badgeText: string;
  badgeBorder: string;
  dotColor: string;
}

export const AIR_GRADE_META: Record<AirGrade, GradeMeta> = {
  good: {
    label: '좋음',
    tone: 'good',
    badgeBg: 'bg-emerald-50',
    badgeText: 'text-emerald-800',
    badgeBorder: 'border-emerald-200',
    dotColor: '#10B981',
  },
  moderate: {
    label: '보통',
    tone: 'moderate',
    badgeBg: 'bg-sky-50',
    badgeText: 'text-sky-800',
    badgeBorder: 'border-sky-200',
    dotColor: '#0EA5E9',
  },
  bad: {
    label: '나쁨',
    tone: 'caution',
    badgeBg: 'bg-amber-50',
    badgeText: 'text-amber-900',
    badgeBorder: 'border-amber-300',
    dotColor: '#F59E0B',
  },
  very_bad: {
    label: '매우나쁨',
    tone: 'bad',
    badgeBg: 'bg-rose-50',
    badgeText: 'text-rose-800',
    badgeBorder: 'border-rose-300',
    dotColor: '#F43F5E',
  },
};

export function getWorstAirGrade(pm25: number, pm10: number, ozonePpm: number): AirGrade {
  const order: AirGrade[] = ['good', 'moderate', 'bad', 'very_bad'];
  const grades = [getPm25Grade(pm25), getPm10Grade(pm10), getOzoneGrade(ozonePpm)];
  let worstIdx = 0;
  for (const g of grades) {
    const idx = order.indexOf(g);
    if (idx > worstIdx) worstIdx = idx;
  }
  return order[worstIdx] ?? 'good';
}

// ============================================================================
// 2. Seasonal Feels-Like Temperature (Wind Chill / Heat Index / Apparent)
// ============================================================================

export function computeSeasonalFeelsLike(
  tempC: number,
  humidityPct: number,
  windSpeedKmh: number,
  apiApparentC: number,
): number {
  const t = Number.isFinite(tempC) ? tempC : 20;
  const rh = Math.max(0, Math.min(100, Number.isFinite(humidityPct) ? humidityPct : 50));
  const v = Math.max(0, Number.isFinite(windSpeedKmh) ? windSpeedKmh : 0);

  // Winter Wind Chill: <= 10°C and wind >= 4.8 km/h
  if (t <= 10 && v >= 4.8) {
    const vPow = Math.pow(v, 0.16);
    const wc = 13.12 + 0.6215 * t - 11.37 * vPow + 0.3965 * t * vPow;
    return Math.round(wc * 10) / 10;
  }

  // Summer Heat Index: >= 26°C and RH >= 40%
  if (t >= 26 && rh >= 40) {
    const tf = (t * 9) / 5 + 32;
    let hiF =
      -42.379 +
      2.04901523 * tf +
      10.14333127 * rh -
      0.22475541 * tf * rh -
      0.00683783 * tf * tf -
      0.05481717 * rh * rh +
      0.00122874 * tf * tf * rh +
      0.00085282 * tf * rh * rh -
      0.00000199 * tf * tf * rh * rh;

    if (rh < 13 && tf >= 80 && tf <= 112) {
      hiF -= ((13 - rh) / 4) * Math.sqrt((17 - Math.abs(tf - 95)) / 17);
    } else if (rh > 85 && tf >= 80 && tf <= 87) {
      hiF += ((rh - 85) / 10) * ((87 - tf) / 5);
    }

    const hiC = ((hiF - 32) * 5) / 9;
    return Math.round(Math.max(t, hiC) * 10) / 10;
  }

  const fallback = Number.isFinite(apiApparentC) ? apiApparentC : t;
  return Math.round(fallback * 10) / 10;
}

// ============================================================================
// 3. Weather Code & Friendly Formatting
// ============================================================================

export interface WeatherCodeInfo {
  label: string;
  shortLabel: string;
  icon: WeatherIconKind;
  isRainy: boolean;
  isSnowy: boolean;
  isClear: boolean;
}

export function getWeatherInfo(code: number, isDay = true): WeatherCodeInfo {
  if (code === 0) {
    return {
      label: isDay ? '맑은 하늘' : '맑은 밤하늘',
      shortLabel: '맑음',
      icon: isDay ? 'sun' : 'moon',
      isRainy: false,
      isSnowy: false,
      isClear: true,
    };
  }
  if (code === 1 || code === 2) {
    return {
      label: '구름 조금',
      shortLabel: '구름조금',
      icon: 'partly_cloudy',
      isRainy: false,
      isSnowy: false,
      isClear: true,
    };
  }
  if (code === 3) {
    return {
      label: '흐린 하늘',
      shortLabel: '흐림',
      icon: 'cloudy',
      isRainy: false,
      isSnowy: false,
      isClear: false,
    };
  }
  if (code === 45 || code === 48) {
    return {
      label: '안개 낀 날씨',
      shortLabel: '안개',
      icon: 'fog',
      isRainy: false,
      isSnowy: false,
      isClear: false,
    };
  }
  if (code >= 51 && code <= 57) {
    return {
      label: '이슬비',
      shortLabel: '이슬비',
      icon: 'drizzle',
      isRainy: true,
      isSnowy: false,
      isClear: false,
    };
  }
  if ((code >= 61 && code <= 65) || (code >= 80 && code <= 82)) {
    const heavy = code === 65 || code === 82;
    return {
      label: heavy ? '세찬 비' : '비 내림',
      shortLabel: heavy ? '강한 비' : '비',
      icon: heavy ? 'heavy_rain' : 'rain',
      isRainy: true,
      isSnowy: false,
      isClear: false,
    };
  }
  if (code === 66 || code === 67) {
    return {
      label: '진눈깨비',
      shortLabel: '진눈깨비',
      icon: 'rain',
      isRainy: true,
      isSnowy: true,
      isClear: false,
    };
  }
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) {
    return {
      label: '눈 내림',
      shortLabel: '눈',
      icon: 'snow',
      isRainy: true,
      isSnowy: true,
      isClear: false,
    };
  }
  if (code >= 95) {
    return {
      label: '천둥·소나기',
      shortLabel: '소나기',
      icon: 'thunder',
      isRainy: true,
      isSnowy: false,
      isClear: false,
    };
  }
  return {
    label: '구름 조금',
    shortLabel: '구름조금',
    icon: 'partly_cloudy',
    isRainy: false,
    isSnowy: false,
    isClear: true,
  };
}

export function formatKoreanHour(hour: number): string {
  const h = ((hour % 24) + 24) % 24;
  if (h === 0) return '자정';
  if (h === 12) return '낮 12시';
  if (h < 12) return `오전 ${h}시`;
  return `오후 ${h - 12}시`;
}

export function formatKoreanTimeFromMinutes(baseHour: number, baseMin: number, addMinutes: number): string {
  const total = baseHour * 60 + baseMin + Math.round(addMinutes);
  const dayShift = Math.floor(total / 1440);
  const rem = ((total % 1440) + 1440) % 1440;
  const h = Math.floor(rem / 60);
  const m = rem % 60;
  const prefix = dayShift >= 1 ? '내일 ' : '';
  const period = h < 12 ? '오전' : '오후';
  const displayH = h % 12 === 0 ? 12 : h % 12;
  const minText = m === 0 ? '' : ` ${m}분`;
  return `${prefix}${period} ${displayH}시${minText}`;
}

export function formatDayOffsetLabel(dayOffset: number): string {
  if (dayOffset <= 0) return '오늘';
  if (dayOffset === 1) return '내일';
  return '모레';
}

export function formatWindFriendly(windSpeedKmh: number): { label: string; detail: string } {
  const ms = Math.round((windSpeedKmh / 3.6) * 10) / 10;
  if (windSpeedKmh < 5) return { label: '잔잔함', detail: `초속 ${ms}m` };
  if (windSpeedKmh < 14) return { label: '산들바람', detail: `초속 ${ms}m` };
  if (windSpeedKmh < 24) return { label: '시원한 바람', detail: `초속 ${ms}m` };
  if (windSpeedKmh < 36) return { label: '다소 강함', detail: `초속 ${ms}m` };
  return { label: '강한 바람', detail: `초속 ${ms}m` };
}

export function getUvFriendly(uv: number): {
  label: string;
  tone: StatusTone;
  tip: string;
} {
  if (uv < 3) {
    return { label: '낮음', tone: 'good', tip: '햇볕 부담이 거의 없어요.' };
  }
  if (uv < 6) {
    return { label: '보통', tone: 'moderate', tip: '오래 밖에 있다면 가벼운 선크림이 좋아요.' };
  }
  if (uv < 8) {
    return { label: '높음', tone: 'caution', tip: '선크림과 모자나 양산을 챙겨주세요.' };
  }
  return { label: '매우 높음', tone: 'bad', tip: '한낮 직사광선을 피하고 꼼꼼히 가려주세요.' };
}

// ============================================================================
// 4. Feature 1: Ventilation Golden Time Analyzer
// ============================================================================

export interface VentilationHourScore {
  point: HourlyWeatherPoint;
  score: number;
  tone: StatusTone;
  label: string;
  recommendedMinutes: number;
  reason: string;
}

export interface VentilationAnalysis {
  nowScore: number;
  nowMinutes: number;
  statusTone: StatusTone;
  statusTitle: string;
  statusSubtitle: string;
  bestWindowLabel: string;
  bestWindowMinutes: number;
  bestWindowScore: number;
  bestWindowHour: number;
  hourlyScores: VentilationHourScore[];
  shortSummary: string;
}

function scoreSingleVentilationHour(
  p: HourlyWeatherPoint,
  structure: HomeStructure,
): VentilationHourScore {
  const weather = getWeatherInfo(p.weatherCode);
  let score = 100;
  let mainReason = '공기가 맑고 바람도 적당해 환기하기 아주 좋아요.';

  const isRainRisk =
    p.precipitation > 0.2 || p.precipitationProbability >= 70 || weather.isRainy;
  const isHotHumid = p.temperature >= 26 && p.humidity >= 80;

  if (p.pm25 > 75) {
    score -= 76;
    mainReason = '초미세먼지가 매우 나빠 창문을 닫아두는 게 안전해요.';
  } else if (p.pm25 > 50) {
    score -= 58;
    mainReason = '초미세먼지가 높아 환기를 미루는 것이 좋아요.';
  } else if (p.pm25 > 35) {
    score -= 34;
    mainReason = '초미세먼지가 다소 나빠 꼭 필요할 때만 짧게 환기하세요.';
  } else if (p.pm25 > 15) {
    score -= 10;
  }

  if (p.pm10 > 150) {
    score -= 48;
    if (score < 45) mainReason = '미세먼지가 매우 심해 창문을 닫고 공기청정기를 켜세요.';
  } else if (p.pm10 > 80) {
    score -= 26;
    if (p.pm25 <= 35) mainReason = '미세먼지가 약간 있어 짧게 환기하는 편이 좋아요.';
  } else if (p.pm10 > 30) {
    score -= 5;
  }

  if (isRainRisk) {
    score -= 55;
    mainReason = '비나 눈이 내릴 수 있어 창문을 열어두기 어려워요.';
  } else if (p.precipitationProbability >= 45) {
    score -= 18;
    if (score >= 55) mainReason = '소나기 가능성이 있으니 하늘을 살펴보며 환기하세요.';
  }

  if (isHotHumid) {
    score -= 46;
    mainReason = '바깥이 덥고 습해 창문을 열면 실내가 눅눅해질 수 있어요.';
  } else if (p.temperature >= 33) {
    score -= 24;
    if (score < 70) mainReason = '바깥 열기가 강해 해가 진 뒤 선선할 때 환기하는 게 좋아요.';
  } else if (p.temperature <= -8) {
    score -= 16;
    if (score >= 60) mainReason = '공기는 맑지만 매서운 추위라 짧고 굵게 환기하세요.';
  }

  if (p.windSpeed >= 4 && p.windSpeed <= 20) {
    score += 5;
  } else if (p.windSpeed < 2) {
    score -= 8;
    if (score >= 70) mainReason = '공기는 괜찮지만 바람이 잔잔해 조금 더 여유 있게 열어두세요.';
  } else if (p.windSpeed > 32) {
    score -= 15;
    if (score >= 55) mainReason = '바람이 꽤 세니 창문을 살짝만 열어 빠르게 환기하세요.';
  }

  score = Math.max(0, Math.min(100, Math.round(score)));

  // Recommended duration (5 ~ 30 min): indoor 22°C buoyancy + outdoor wind + structure
  const tempDiff = Math.abs(22 - p.temperature);
  const baseMin = structure === 'cross' ? 14 : 23;
  const buoyancyFactor = tempDiff >= 18 ? 0.65 : tempDiff >= 10 ? 0.8 : tempDiff >= 5 ? 0.95 : 1.15;
  const windFactor = p.windSpeed >= 18 ? 0.72 : p.windSpeed >= 10 ? 0.88 : p.windSpeed < 3 ? 1.2 : 1.0;

  let recMin = Math.round(baseMin * buoyancyFactor * windFactor);

  if (p.pm25 > 35 || p.pm10 > 80) {
    recMin = Math.min(recMin, structure === 'cross' ? 5 : 8);
  } else if (p.temperature <= -3 || p.temperature >= 33) {
    recMin = Math.min(recMin, structure === 'cross' ? 6 : 10);
  } else if (p.pm25 <= 15 && p.pm10 <= 30 && p.windSpeed < 8) {
    recMin = Math.max(recMin, structure === 'cross' ? 18 : 25);
  }

  recMin = Math.max(5, Math.min(30, recMin));

  let tone: StatusTone = 'good';
  let label = '쾌적';
  if (score >= 75) {
    tone = 'good';
    label = '아주 좋음';
  } else if (score >= 55) {
    tone = 'moderate';
    label = '무난함';
  } else if (score >= 35) {
    tone = 'caution';
    label = '짧게만';
  } else {
    tone = 'bad';
    label = '닫아두기';
  }

  return {
    point: p,
    score,
    tone,
    label,
    recommendedMinutes: recMin,
    reason: mainReason,
  };
}

export function analyzeVentilation(
  dataset: WeatherDataset,
  structure: HomeStructure,
): VentilationAnalysis {
  const slice = dataset.hourly.slice(0, 24);
  const hourlyScores = slice.map((p) => scoreSingleVentilationHour(p, structure));

  const fallbackNow: VentilationHourScore = {
    point: dataset.hourly[0] ?? {
      time: dataset.current.time,
      hour: 12,
      dayOffset: 0,
      temperature: dataset.current.temperature,
      humidity: dataset.current.humidity,
      dewPoint: dataset.current.temperature - 5,
      apparentTemperature: dataset.current.apparentTemperature,
      feelsLike: dataset.current.feelsLike,
      precipitationProbability: dataset.current.precipitationProbability,
      precipitation: dataset.current.precipitation,
      weatherCode: dataset.current.weatherCode,
      windSpeed: dataset.current.windSpeed,
      shortwaveRadiation: dataset.current.shortwaveRadiation,
      uvIndex: dataset.current.uvIndex,
      pm10: dataset.current.pm10,
      pm25: dataset.current.pm25,
      ozoneUg: dataset.current.ozoneUg,
      ozonePpm: dataset.current.ozonePpm,
    },
    score: 75,
    tone: 'good',
    label: '아주 좋음',
    recommendedMinutes: structure === 'cross' ? 15 : 20,
    reason: '지금 창문을 열어 상쾌한 공기를 들여오기 좋아요.',
  };

  const nowEntry = hourlyScores[0] ?? fallbackNow;

  // Find best window in next 24h (preferring non-midnight hours slightly when scores tie)
  let bestIdx = 0;
  let bestWeighted = -1;
  for (let i = 0; i < hourlyScores.length; i++) {
    const entry = hourlyScores[i];
    const h = entry.point.hour;
    const awakeBonus = h >= 7 && h <= 22 ? 4 : 0;
    const weighted = entry.score + awakeBonus;
    if (weighted > bestWeighted) {
      bestWeighted = weighted;
      bestIdx = i;
    }
  }

  const bestEntry = hourlyScores[bestIdx] ?? nowEntry;
  const endHour = (bestEntry.point.hour + 1) % 24;
  const dayPrefix = bestEntry.point.dayOffset >= 1 ? '내일 ' : '';
  const bestWindowLabel = `${dayPrefix}${formatKoreanHour(bestEntry.point.hour)} ~ ${formatKoreanHour(endHour)}, 약 ${bestEntry.recommendedMinutes}분간`;

  // Look ahead within next 4 hours to see if waiting is much better
  const upcomingBetter = hourlyScores
    .slice(1, 5)
    .find((h) => h.score >= nowEntry.score + 16 && h.score >= 70);

  let statusTitle = '지금 바로 열기';
  let statusTone: StatusTone = nowEntry.tone;
  let statusSubtitle = nowEntry.reason;

  if (nowEntry.score >= 75) {
    statusTitle = '지금 바로 열기';
    statusTone = 'good';
    statusSubtitle = `지금 ${nowEntry.recommendedMinutes}분 정도 창문을 열어 환기하기 딱 좋아요.`;
  } else if (nowEntry.score >= 55) {
    if (upcomingBetter) {
      statusTitle = '잠시 뒤 추천';
      statusTone = 'moderate';
      statusSubtitle = `${formatKoreanHour(upcomingBetter.point.hour)}쯤 공기가 더 상쾌해져요. 지금 여신다면 ${nowEntry.recommendedMinutes}분 정도가 적당해요.`;
    } else {
      statusTitle = '지금 열어도 괜찮아요';
      statusTone = 'moderate';
      statusSubtitle = `${nowEntry.reason} 약 ${nowEntry.recommendedMinutes}분 환기를 추천해요.`;
    }
  } else if (nowEntry.score >= 35) {
    statusTitle = '오늘은 짧게만';
    statusTone = 'caution';
    statusSubtitle = `${nowEntry.reason} 꼭 필요하면 ${nowEntry.recommendedMinutes}분 이내로 짧게만 열어주세요.`;
  } else {
    statusTitle = '닫아두세요';
    statusTone = 'bad';
    statusSubtitle = nowEntry.reason;
  }

  const shortSummary =
    nowEntry.score >= 75
      ? `지금 바로 ${nowEntry.recommendedMinutes}분 환기하기 좋아요`
      : bestEntry.score >= 65
        ? `${dayPrefix}${formatKoreanHour(bestEntry.point.hour)}에 ${bestEntry.recommendedMinutes}분 환기 추천`
        : nowEntry.score >= 35
          ? `공기가 아쉬워 ${nowEntry.recommendedMinutes}분만 짧게 환기해요`
          : '오늘은 창문을 닫아두고 실내 공기 관리를 추천해요';

  return {
    nowScore: nowEntry.score,
    nowMinutes: nowEntry.recommendedMinutes,
    statusTone,
    statusTitle,
    statusSubtitle,
    bestWindowLabel,
    bestWindowMinutes: bestEntry.recommendedMinutes,
    bestWindowScore: bestEntry.score,
    bestWindowHour: bestEntry.point.hour,
    hourlyScores,
    shortSummary,
  };
}

// ============================================================================
// 5. Feature 3: Laundry Drying & Fluffiness Predictor (Internal Magnus-Tetens)
// ============================================================================

export interface LaundryHourRate {
  point: HourlyWeatherPoint;
  ratePctPerHour: number;
  speedScore: number; // 0..100 for smooth SVG curve
  rainRisk: boolean;
}

export interface LaundryAnalysis {
  fluffScore: number;
  tone: StatusTone;
  verdict: string;
  estimatedMinutes: number | null;
  durationText: string;
  finishTimeText: string;
  collectHourIndex: number;
  rainWarning: string | null;
  bestStartLabel: string;
  directionTip: string;
  hourlyRates: LaundryHourRate[];
  shortSummary: string;
}

function directionSunWeight(hour: number, direction: DryDirection): number {
  if (direction === 'south') {
    if (hour >= 10 && hour <= 16) return 1.15;
    if (hour >= 8 && hour <= 18) return 0.75;
    return 0.25;
  }
  if (direction === 'east') {
    if (hour >= 7 && hour <= 12) return 1.15;
    if (hour >= 13 && hour <= 15) return 0.5;
    return 0.2;
  }
  if (direction === 'west') {
    if (hour >= 13 && hour <= 18) return 1.15;
    if (hour >= 10 && hour <= 12) return 0.5;
    return 0.2;
  }
  // north: mostly indirect light
  return 0.28;
}

function computeHourlyDryRate(
  p: HourlyWeatherPoint,
  location: DryLocation,
  direction: DryDirection,
  type: LaundryType,
): LaundryHourRate {
  const weather = getWeatherInfo(p.weatherCode);
  const rainRisk =
    p.precipitation > 0.2 || p.precipitationProbability >= 50 || weather.isRainy;

  // Adjust effective microclimate by drying location
  let effT = p.temperature;
  let effRh = p.humidity;
  let effWind = p.windSpeed;
  let effRad = p.shortwaveRadiation * directionSunWeight(p.hour, direction);
  let effDew = p.dewPoint;

  if (location === 'veranda') {
    effT = Math.max(8, p.temperature + (p.temperature < 15 ? 4 : 1.5));
    effRh = Math.max(25, Math.min(88, p.humidity * 0.85 + 6));
    effWind = Math.max(2.5, p.windSpeed * 0.42);
    effRad = p.shortwaveRadiation * directionSunWeight(p.hour, direction) * 0.82;
    effDew = effT - ((100 - effRh) / 5);
  } else if (location === 'indoor') {
    effT = Math.max(19, Math.min(25, 22 + (p.temperature - 22) * 0.12));
    effRh = Math.max(35, Math.min(76, 48 + (p.humidity - 55) * 0.42));
    effWind = 2.0;
    effRad = p.shortwaveRadiation * directionSunWeight(p.hour, direction) * 0.22;
    effDew = effT - ((100 - effRh) / 5);
  }

  // Magnus-Tetens saturation vapor pressure (kPa) — strictly internal!
  const es = 0.6108 * Math.exp((17.27 * effT) / (effT + 237.3));
  const ea = es * (effRh / 100);
  const vaporDeficit = Math.max(0.05, es - ea);

  // Dew point condensation margin — strictly internal!
  const dewMargin = Math.max(0, effT - effDew);
  const condensationPenalty = dewMargin < 2 ? 0.35 : dewMargin < 4 ? 0.68 : 1.0;

  // Combine moisture dryness + breeze + sunshine into % dried per hour for normal laundry
  const windBoost = 0.72 + Math.min(1.45, Math.sqrt(Math.max(0, effWind)) * 0.28);
  const sunBoost = 1 + Math.min(0.85, (effRad / 650) * 0.85);
  const coldSlowdown = effT < 0 ? 0.45 : effT < 5 ? 0.72 : 1.0;

  let basePctPerHour =
    (8.5 + vaporDeficit * 16.5) * windBoost * sunBoost * condensationPenalty * coldSlowdown;

  if (location === 'outdoor' && (p.precipitation > 0.2 || weather.isRainy || p.precipitationProbability >= 70)) {
    basePctPerHour *= 0.12;
  } else if (location === 'outdoor' && p.precipitationProbability >= 50) {
    basePctPerHour *= 0.55;
  }

  const thicknessMultiplier =
    type === 'thin' ? 1.48 : type === 'thick' ? 0.56 : 1.0;

  const ratePctPerHour = Math.max(2, Math.min(65, basePctPerHour * thicknessMultiplier));
  const speedScore = Math.max(5, Math.min(100, Math.round((ratePctPerHour / 38) * 100)));

  return {
    point: p,
    ratePctPerHour,
    speedScore,
    rainRisk,
  };
}

export function analyzeLaundry(
  dataset: WeatherDataset,
  location: DryLocation,
  direction: DryDirection,
  type: LaundryType,
): LaundryAnalysis {
  const slice = dataset.hourly.slice(0, 24);
  const hourlyRates = slice.map((p) => computeHourlyDryRate(p, location, direction, type));

  // Simulate hanging laundry right now
  let accumulated = 0;
  let totalMinutes: number | null = null;
  let collectHourIndex = Math.min(6, Math.max(0, hourlyRates.length - 1));

  for (let i = 0; i < hourlyRates.length; i++) {
    const rate = hourlyRates[i].ratePctPerHour;
    if (accumulated + rate >= 100) {
      const remaining = 100 - accumulated;
      const fracMinutes = (remaining / Math.max(1, rate)) * 60;
      totalMinutes = Math.round(i * 60 + fracMinutes);
      collectHourIndex = i;
      accumulated = 100;
      break;
    }
    accumulated += rate;
  }

  // Parse current clock hour & minute from dataset.current.time
  const timeMatch = dataset.current.time.match(/T(\d{2}):(\d{2})/);
  const startHour = timeMatch ? Number(timeMatch[1]) : 12;
  const startMin = timeMatch ? Number(timeMatch[2]) : 0;

  let durationText = '12시간 이상 소요 예상';
  let finishTimeText = '제습기나 선풍기를 함께 쓰면 훨씬 빨라져요';

  if (totalMinutes !== null) {
    const clampedMin = Math.max(45, totalMinutes);
    const hrs = Math.floor(clampedMin / 60);
    const mins = Math.round((clampedMin % 60) / 10) * 10;
    const adjHrs = mins === 60 ? hrs + 1 : hrs;
    const adjMins = mins === 60 ? 0 : mins;
    durationText =
      adjMins > 0 ? `약 ${adjHrs}시간 ${adjMins}분 소요` : `약 ${adjHrs}시간 소요`;
    finishTimeText = formatKoreanTimeFromMinutes(startHour, startMin, clampedMin);
  }

  // Rain warning during drying window (or next 10h)
  const checkSpan = Math.min(
    hourlyRates.length,
    Math.max(6, collectHourIndex + 2),
  );
  const firstRainHour = hourlyRates
    .slice(0, checkSpan)
    .find(
      (h) =>
        h.point.precipitationProbability >= 50 ||
        h.point.precipitation > 0.2 ||
        getWeatherInfo(h.point.weatherCode).isRainy,
    );

  let rainWarning: string | null = null;
  if (firstRainHour) {
    const rainTimeLabel = formatKoreanHour(firstRainHour.point.hour);
    rainWarning =
      location === 'outdoor'
        ? `${rainTimeLabel}쯤 비 소식이 있어요! 오늘은 실내나 베란다에 너세요.`
        : `${rainTimeLabel}쯤 비가 올 수 있어요. 창문을 닫고 베란다·실내에서 말리면 안전해요.`;
  }

  // Compute fluffiness score (0~100)
  const next5Avg =
    hourlyRates.slice(0, 5).reduce((acc, cur) => acc + cur.speedScore, 0) /
    Math.max(1, Math.min(5, hourlyRates.length));

  let fluffScore = Math.round(next5Avg);
  if (location === 'outdoor' && firstRainHour) {
    fluffScore = Math.min(fluffScore, 32);
  }
  if (dataset.current.pm25 > 55 && location === 'outdoor') {
    fluffScore = Math.min(fluffScore, 42);
  }
  fluffScore = Math.max(10, Math.min(100, fluffScore));

  let tone: StatusTone = 'good';
  let verdict = '햇살과 바람이 도와줘 빨래가 뽀송하게 말라요!';
  if (location === 'outdoor' && firstRainHour) {
    tone = 'bad';
    verdict = '비 소식이 있어 야외 건조는 피해 주세요.';
  } else if (location === 'outdoor' && dataset.current.pm25 > 55) {
    tone = 'caution';
    verdict = '미세먼지가 심해 실내나 창문 닫은 베란다 건조가 좋아요.';
  } else if (fluffScore >= 75) {
    tone = 'good';
    verdict = '오늘 빨래 날로 딱이에요! 금세 보송보송해져요.';
  } else if (fluffScore >= 52) {
    tone = 'moderate';
    verdict = '무난하게 마르는 편이에요. 간격을 넓게 널어보세요.';
  } else if (fluffScore >= 35) {
    tone = 'caution';
    verdict = '건조 속도가 느린 날이에요. 선풍기 바람을 살짝 더해 주세요.';
  } else {
    tone = 'bad';
    verdict = '습기가 많아 눅눅해지기 쉬워요. 제습기나 건조기를 추천해요.';
  }

  // Best start time today (looking for highest 3-hour drying block)
  let bestStartIdx = 0;
  let bestBlockSum = -1;
  for (let i = 0; i < Math.min(18, hourlyRates.length); i++) {
    const windowSlice = hourlyRates.slice(i, i + 3);
    const sum = windowSlice.reduce((a, b) => a + b.ratePctPerHour, 0);
    if (sum > bestBlockSum) {
      bestBlockSum = sum;
      bestStartIdx = i;
    }
  }
  const bestStartPoint = hourlyRates[bestStartIdx]?.point;
  const bestStartLabel = bestStartPoint
    ? `${bestStartPoint.dayOffset >= 1 ? '내일 ' : ''}${formatKoreanHour(bestStartPoint.hour)}쯤 널기 시작하면 가장 빨라요`
    : '오전 10시~낮 12시 사이에 널면 가장 잘 말라요';

  const directionTipMap: Record<DryDirection, string> = {
    south: '남향은 낮 동안 햇볕이 길게 들어 두꺼운 빨래도 고르게 잘 말라요.',
    east: '동향은 오전 햇살이 강해요. 아침 일찍 널어두면 점심 전에 뽀송해져요.',
    west: '서향은 오후 햇살이 좋아요. 점심 무렵에 널고 해 질 녘 전에 걷으세요.',
    north: '북향은 직사광선이 적어요. 옷 사이 간격을 넓히고 선풍기를 틀면 훨씬 빨라요.',
  };

  const shortSummary =
    rainWarning && location === 'outdoor'
      ? '비 소식 주의 · 실내나 베란다 건조 추천'
      : totalMinutes !== null
        ? `지금 널면 ${finishTimeText}쯤 뽀송하게 말라요`
        : '습도가 높아 실내 제습·선풍기 건조를 추천해요';

  return {
    fluffScore,
    tone,
    verdict,
    estimatedMinutes: totalMinutes,
    durationText,
    finishTimeText,
    collectHourIndex,
    rainWarning,
    bestStartLabel,
    directionTip: directionTipMap[direction],
    hourlyRates,
    shortSummary,
  };
}

// ============================================================================
// 6. Feature 4: Respiratory Safe Exercise Timing Guide
// ============================================================================

export type ExerciseGrade = 'excellent' | 'okay' | 'caution' | 'indoor';

export interface ExerciseHourEval {
  point: HourlyWeatherPoint;
  grade: ExerciseGrade;
  label: string;
  tone: StatusTone;
  score: number;
  reason: string;
  tags: string[];
}

export interface ExerciseAnalysis {
  nowEval: ExerciseHourEval;
  topWindows: ExerciseHourEval[];
  today24h: ExerciseHourEval[];
  shortSummary: string;
}

function evaluateExerciseHour(
  p: HourlyWeatherPoint,
  intensity: ExerciseIntensity,
  sensitive: boolean,
): ExerciseHourEval {
  const weather = getWeatherInfo(p.weatherCode);
  let score = 100;
  const reasons: string[] = [];
  const tags: string[] = [];

  // Tighter air quality thresholds for intense cardio or respiratory sensitivity
  const pm25BadCut = sensitive ? 28 : intensity === 'intense' ? 35 : 42;
  const pm25VeryBadCut = sensitive ? 52 : intensity === 'intense' ? 65 : 75;
  const ozoneWarnCut = sensitive ? 0.065 : intensity === 'intense' ? 0.08 : 0.09;
  const ozoneBadCut = sensitive ? 0.095 : 0.115;

  if (p.precipitation > 0.3 || weather.isRainy || p.precipitationProbability >= 70) {
    score -= 62;
    reasons.push('비·눈이 와서 노면이 미끄러울 수 있어요');
    tags.push('노면 미끄러움');
  } else if (p.precipitationProbability >= 45) {
    score -= 18;
    reasons.push('소나기 가능성이 있어 가벼운 코스가 좋아요');
  }

  if (p.pm25 >= pm25VeryBadCut || p.pm10 >= 140) {
    score -= 72;
    reasons.push(
      sensitive
        ? '초미세먼지가 높아 호흡기에 부담이 커요'
        : '공기가 탁해 야외에서 깊게 숨 쉬기 어려워요',
    );
    tags.push('먼지 주의');
  } else if (p.pm25 >= pm25BadCut || p.pm10 >= 80) {
    score -= 38;
    if (p.hour >= 4 && p.hour <= 8 && p.windSpeed < 6) {
      reasons.push('새벽 공기가 정체돼 먼지가 머물러 있어요');
      tags.push('새벽 정체');
    } else {
      reasons.push('미세먼지가 다소 있어 강도를 낮추는 게 좋아요');
      tags.push('먼지 보통~나쁨');
    }
  } else if (p.pm25 > 15 && sensitive) {
    score -= 12;
  }

  if (p.ozonePpm >= ozoneBadCut) {
    score -= 54;
    reasons.push('한낮 오존이 짙어 마스크로도 막기 어려워요');
    tags.push('오후 오존 높음');
  } else if (p.ozonePpm >= ozoneWarnCut) {
    score -= 28;
    if (p.hour >= 13 && p.hour <= 18) {
      reasons.push('오후 햇볕에 오존이 올라가 호흡기 자극이 생길 수 있어요');
      tags.push('오후 오존 주의');
    } else {
      reasons.push('오존 농도가 조금 올라가 가벼운 산책이 적당해요');
    }
  }

  if (p.feelsLike >= 33) {
    score -= 58;
    reasons.push('체감 더위가 심해 온열 질환 위험이 있어요');
    tags.push('폭염 주의');
  } else if (p.feelsLike >= 31) {
    score -= 36;
    reasons.push('후덥지근한 더위라 수분을 자주 보충해야 해요');
    tags.push('무더위');
  } else if (p.feelsLike >= 27 && intensity === 'intense') {
    score -= 16;
    reasons.push('더운 편이라 달리기 속도를 조금 줄여보세요');
  }

  if (p.feelsLike <= -8) {
    score -= 52;
    reasons.push('매서운 찬 공기가 기관지를 자극할 수 있어요');
    tags.push('한파·기관지 보호');
  } else if (p.feelsLike <= 0) {
    score -= sensitive || intensity === 'intense' ? 30 : 18;
    reasons.push('영하권 찬 공기라 넥워머나 마스크로 목을 보호하세요');
    tags.push('찬 공기 주의');
  }

  if (p.uvIndex >= 8) {
    score -= 14;
    tags.push('자외선 강함');
    if (reasons.length === 0) {
      reasons.push('자외선이 강하니 모자와 선크림을 꼭 챙기세요');
    }
  }

  score = Math.max(0, Math.min(100, Math.round(score)));

  let grade: ExerciseGrade = 'excellent';
  let label = '매우 쾌적';
  let tone: StatusTone = 'good';

  if (score >= 78) {
    grade = 'excellent';
    label = '매우 쾌적';
    tone = 'good';
  } else if (score >= 58) {
    grade = 'okay';
    label = '무난함';
    tone = 'moderate';
  } else if (score >= 38) {
    grade = 'caution';
    label = '주의 필요';
    tone = 'caution';
  } else {
    grade = 'indoor';
    label = '실내 운동 권장';
    tone = 'bad';
  }

  const finalReason =
    reasons[0] ??
    (intensity === 'intense'
      ? '공기가 맑고 기온도 적당해 신나게 달리기 좋은 시간이에요.'
      : '숨쉬기 편안하고 산책하기 딱 좋은 쾌적한 날씨예요.');

  return {
    point: p,
    grade,
    label,
    tone,
    score,
    reason: finalReason,
    tags,
  };
}

export function analyzeExercise(
  dataset: WeatherDataset,
  intensity: ExerciseIntensity,
  sensitive: boolean,
): ExerciseAnalysis {
  const allEvaluated = dataset.hourly.map((p) =>
    evaluateExerciseHour(p, intensity, sensitive),
  );

  const fallbackEval: ExerciseHourEval = {
    point: dataset.hourly[0] ?? {
      time: dataset.current.time,
      hour: 12,
      dayOffset: 0,
      temperature: dataset.current.temperature,
      humidity: dataset.current.humidity,
      dewPoint: dataset.current.temperature - 5,
      apparentTemperature: dataset.current.apparentTemperature,
      feelsLike: dataset.current.feelsLike,
      precipitationProbability: dataset.current.precipitationProbability,
      precipitation: dataset.current.precipitation,
      weatherCode: dataset.current.weatherCode,
      windSpeed: dataset.current.windSpeed,
      shortwaveRadiation: dataset.current.shortwaveRadiation,
      uvIndex: dataset.current.uvIndex,
      pm10: dataset.current.pm10,
      pm25: dataset.current.pm25,
      ozoneUg: dataset.current.ozoneUg,
      ozonePpm: dataset.current.ozonePpm,
    },
    grade: 'excellent',
    label: '매우 쾌적',
    tone: 'good',
    score: 85,
    reason: '숨쉬기 편하고 야외 활동하기 좋은 시간이에요.',
    tags: [],
  };

  const nowEval = allEvaluated[0] ?? fallbackEval;
  const today24h = allEvaluated.slice(0, 24);

  // Pick TOP 3 best exercise windows across today~day+2 (prefer waking hours 06~22, spaced >= 4h)
  const candidates = allEvaluated
    .map((ev, idx) => {
      const h = ev.point.hour;
      const awakeBonus = h >= 6 && h <= 22 ? 12 : -15;
      const primeBonus = (h >= 7 && h <= 10) || (h >= 17 && h <= 20) ? 3 : 0;
      return { ev, idx, rankScore: ev.score + awakeBonus + primeBonus };
    })
    .sort((a, b) => b.rankScore - a.rankScore);

  const topWindows: ExerciseHourEval[] = [];
  const chosenIndices: number[] = [];

  for (const item of candidates) {
    if (topWindows.length >= 3) break;
    const tooClose = chosenIndices.some((ci) => Math.abs(ci - item.idx) < 4);
    if (!tooClose) {
      topWindows.push(item.ev);
      chosenIndices.push(item.idx);
    }
  }

  const bestPick = topWindows[0];
  const shortSummary =
    nowEval.grade === 'excellent'
      ? '지금 밖에서 숨쉬기 아주 쾌적해요'
      : nowEval.grade === 'okay'
        ? '지금 가볍게 움직이기 무난한 날씨예요'
        : bestPick
          ? `${formatDayOffsetLabel(bestPick.point.dayOffset)} ${formatKoreanHour(bestPick.point.hour)}이 가장 숨쉬기 편해요`
          : '오늘은 실내 스트레칭·운동을 추천해요';

  return {
    nowEval,
    topWindows,
    today24h,
    shortSummary,
  };
}

// ============================================================================
// 7. Feature 5: Temperature-Matched Style Guide
// ============================================================================

export interface OutfitTier {
  title: string;
  emoji: string;
  items: string[];
  tip: string;
}

export interface OutingAccessory {
  id: string;
  emoji: string;
  label: string;
  reason: string;
  priority: 'high' | 'normal';
}

export interface StylePeriodCard {
  periodKey: 'morning' | 'day' | 'evening';
  periodLabel: string;
  timeRange: string;
  feelsLike: number;
  adjustedTemp: number;
  outfit: OutfitTier;
}

export interface StyleAnalysis {
  periods: StylePeriodCard[];
  diurnalRange: number;
  hasBigTempSwing: boolean;
  tempSwingMessage: string | null;
  accessories: OutingAccessory[];
  nowOutfit: OutfitTier;
  shortSummary: string;
}

export function mapTempToOutfit(adjustedTempC: number): OutfitTier {
  if (adjustedTempC >= 28) {
    return {
      title: '시원한 한여름 차림',
      emoji: '🎽',
      items: ['민소매', '반팔 티셔츠', '반바지·린넨 원피스'],
      tip: '바람이 잘 통하는 얇은 면이나 린넨 소재가 쾌적해요.',
    };
  }
  if (adjustedTempC >= 23) {
    return {
      title: '가벼운 반팔·얇은 셔츠',
      emoji: '👕',
      items: ['반팔 티셔츠', '얇은 셔츠', '면바지·반바지'],
      tip: '실내 냉방이 강할 수 있으니 얇은 셔츠 하나 챙기면 좋아요.',
    };
  }
  if (adjustedTempC >= 20) {
    return {
      title: '산뜻한 긴팔·가디건',
      emoji: '👔',
      items: ['긴팔 티셔츠', '얇은 가디건', '면바지·슬랙스'],
      tip: '활동하기 딱 좋은 기온이에요. 가벼운 긴팔이 편안해요.',
    };
  }
  if (adjustedTempC >= 17) {
    return {
      title: '포근한 맨투맨·바람막이',
      emoji: '🧥',
      items: ['맨투맨', '얇은 니트', '가벼운 바람막이·청바지'],
      tip: '그늘에선 살짝 서늘할 수 있어 얇은 겉옷이 든든해요.',
    };
  }
  if (adjustedTempC >= 12) {
    return {
      title: '단정한 자켓·가디건',
      emoji: '🧥',
      items: ['자켓·가디건', '간절기 야상', '청바지·니트'],
      tip: '선선한 바람을 막아줄 자켓이나 두툼한 가디건이 잘 어울려요.',
    };
  }
  if (adjustedTempC >= 9) {
    return {
      title: '따뜻한 트렌치코트·니트',
      emoji: '🧣',
      items: ['트렌치코트', '야상 점퍼', '도톰한 니트·스타킹'],
      tip: '꽤 쌀쌀한 날씨예요. 안에 니트를 받쳐 입고 코트를 걸치세요.',
    };
  }
  if (adjustedTempC >= 5) {
    return {
      title: '든든한 울코트·경량패딩',
      emoji: '🧤',
      items: ['울코트', '경량패딩', '히트텍·기모 바지'],
      tip: '찬 바람이 스며드니 보온 내의와 코트·경량패딩을 챙기세요.',
    };
  }
  return {
    title: '완벽 방한 두꺼운 패딩',
    emoji: '🧣',
    items: ['두꺼운 패딩', '목도리·장갑', '기모 이너·방한화'],
    tip: '몸이 금세 시려워요. 목과 손끝까지 따뜻하게 감싸 주세요.',
  };
}

function avgFeelsLikeForHours(
  points: HourlyWeatherPoint[],
  fromHour: number,
  toHour: number,
  fallbackTemp: number,
): number {
  const matched = points.filter((p) => p.hour >= fromHour && p.hour <= toHour);
  if (matched.length === 0) return fallbackTemp;
  const sum = matched.reduce((acc, cur) => acc + cur.feelsLike, 0);
  return Math.round((sum / matched.length) * 10) / 10;
}

export function analyzeStyle(
  dataset: WeatherDataset,
  sensitivity: TempSensitivity,
): StyleAnalysis {
  // User sensitivity offset: cold-sensitive feels 2°C colder -> dress warmer (-2°C)
  const offset = sensitivity === 'cold' ? -2 : sensitivity === 'hot' ? 2 : 0;
  const todayDaily = dataset.daily[0];
  const todayPoints =
    dataset.todayHourly.length > 0 ? dataset.todayHourly : dataset.hourly.slice(0, 24);

  const fallbackMin = todayDaily?.tempMin ?? dataset.current.feelsLike - 4;
  const fallbackMax = todayDaily?.tempMax ?? dataset.current.feelsLike + 4;

  const morningFeels = avgFeelsLikeForHours(todayPoints, 7, 9, fallbackMin + 1);
  const dayFeels = avgFeelsLikeForHours(todayPoints, 12, 15, fallbackMax);
  const eveningFeels = avgFeelsLikeForHours(todayPoints, 19, 22, (fallbackMin + fallbackMax) / 2);

  const periods: StylePeriodCard[] = [
    {
      periodKey: 'morning',
      periodLabel: '아침 출근·등교',
      timeRange: '오전 7시 ~ 9시',
      feelsLike: Math.round(morningFeels),
      adjustedTemp: Math.round(morningFeels + offset),
      outfit: mapTempToOutfit(morningFeels + offset),
    },
    {
      periodKey: 'day',
      periodLabel: '한낮 활동 시간',
      timeRange: '낮 12시 ~ 오후 3시',
      feelsLike: Math.round(dayFeels),
      adjustedTemp: Math.round(dayFeels + offset),
      outfit: mapTempToOutfit(dayFeels + offset),
    },
    {
      periodKey: 'evening',
      periodLabel: '저녁 귀가 시간',
      timeRange: '오후 7시 ~ 10시',
      feelsLike: Math.round(eveningFeels),
      adjustedTemp: Math.round(eveningFeels + offset),
      outfit: mapTempToOutfit(eveningFeels + offset),
    },
  ];

  const maxTemp = todayDaily?.tempMax ?? Math.max(morningFeels, dayFeels, eveningFeels);
  const minTemp = todayDaily?.tempMin ?? Math.min(morningFeels, dayFeels, eveningFeels);
  const diurnalRange = Math.max(0, Math.round(maxTemp - minTemp));
  const hasBigTempSwing = diurnalRange >= 8;
  const tempSwingMessage = hasBigTempSwing
    ? '아침·저녁과 낮 온도 차가 커요! 벗기 편한 겉옷을 겹쳐 입으세요.'
    : null;

  const maxPrecipProb = Math.max(
    todayDaily?.precipitationProbabilityMax ?? 0,
    dataset.current.precipitationProbability,
    ...todayPoints.map((p) => p.precipitationProbability),
  );
  const maxUv = Math.max(
    todayDaily?.uvIndexMax ?? 0,
    dataset.current.uvIndex,
    ...todayPoints.map((p) => p.uvIndex),
  );
  const maxPm25 = Math.max(
    dataset.current.pm25,
    ...dataset.hourly.slice(0, 12).map((p) => p.pm25),
  );
  const maxPm10 = Math.max(
    dataset.current.pm10,
    ...dataset.hourly.slice(0, 12).map((p) => p.pm10),
  );
  const isDustBad =
    getPm25Grade(maxPm25) === 'bad' ||
    getPm25Grade(maxPm25) === 'very_bad' ||
    getPm10Grade(maxPm10) === 'bad' ||
    getPm10Grade(maxPm10) === 'very_bad';

  const accessories: OutingAccessory[] = [];

  if (maxPrecipProb >= 40 || dataset.current.precipitation > 0.1) {
    accessories.push({
      id: 'umbrella',
      emoji: '☂️',
      label: '우산 챙기기',
      reason: `오늘 비 올 확률이 ${Math.round(maxPrecipProb)}%예요`,
      priority: 'high',
    });
  }
  if (isDustBad) {
    accessories.push({
      id: 'mask',
      emoji: '😷',
      label: 'KF94 마스크',
      reason: '미세먼지가 나쁨 수준이라 호흡기를 보호해 주세요',
      priority: 'high',
    });
  }
  if (maxUv >= 6) {
    accessories.push({
      id: 'sunscreen',
      emoji: '🧴',
      label: '선크림 · 모자/양산',
      reason: '한낮 햇볕이 강해 피부와 눈을 가려주면 좋아요',
      priority: 'high',
    });
  }
  if (hasBigTempSwing) {
    accessories.push({
      id: 'layer',
      emoji: '🧥',
      label: '벗기 편한 겉옷',
      reason: `하루 기온 차가 ${diurnalRange}℃로 커요`,
      priority: 'normal',
    });
  }
  if (Math.min(morningFeels, eveningFeels) + offset <= 4) {
    accessories.push({
      id: 'warmers',
      emoji: '🧣',
      label: '목도리 · 장갑 · 핫팩',
      reason: '체감 추위가 매서워 방한 소품이 큰 도움이 돼요',
      priority: 'high',
    });
  }
  if (dayFeels + offset >= 28) {
    accessories.push({
      id: 'water',
      emoji: '💧',
      label: '시원한 물 · 손선풍기',
      reason: '무더운 날씨라 틈틈이 수분을 보충해 주세요',
      priority: 'normal',
    });
  }
  if (accessories.length === 0) {
    accessories.push({
      id: 'light_bag',
      emoji: '😊',
      label: '가벼운 발걸음',
      reason: '특별히 챙길 날씨 소품 없이 가볍게 외출하기 좋아요',
      priority: 'normal',
    });
  }

  const nowOutfit = mapTempToOutfit(dataset.current.feelsLike + offset);
  const shortSummary = hasBigTempSwing
    ? `${nowOutfit.items[0]}에 벗기 편한 겉옷을 챙기세요`
    : `지금은 ${nowOutfit.items[0]}·${nowOutfit.items[1] ?? '편한 옷'} 차림이 좋아요`;

  return {
    periods,
    diurnalRange,
    hasBigTempSwing,
    tempSwingMessage,
    accessories,
    nowOutfit,
    shortSummary,
  };
}

// ============================================================================
// 8. Daily One-Line Assistant Banner (Combines top insights warmly)
// ============================================================================

export function buildDailyAssistantSummary(dataset: WeatherDataset): string {
  const vent = analyzeVentilation(dataset, 'cross');
  const laundry = analyzeLaundry(dataset, 'outdoor', 'south', 'normal');
  const style = analyzeStyle(dataset, 'normal');
  const exercise = analyzeExercise(dataset, 'light', false);

  const sentences: string[] = [];

  // Priority 1: Severe dust / rain / heat / cold
  const pm25Grade = getPm25Grade(dataset.current.pm25);
  const weather = getWeatherInfo(dataset.current.weatherCode, dataset.current.isDay);

  if (pm25Grade === 'very_bad' || pm25Grade === 'bad') {
    sentences.push('오늘은 미세먼지가 짙으니 창문을 닫고 외출 시 KF94 마스크를 꼭 챙기세요.');
  } else if (weather.isRainy || dataset.current.precipitationProbability >= 60) {
    sentences.push('비 소식이 있어요. 우산을 꼭 챙기시고 빨래는 실내나 베란다에 너세요.');
  } else if (dataset.current.feelsLike >= 32) {
    sentences.push('한낮 무더위가 매서워요. 시원한 물과 양산을 챙기고 그늘 길로 걸으세요.');
  } else if (dataset.current.feelsLike <= -4) {
    sentences.push('칼바람에 체감 추위가 커요. 두꺼운 패딩과 목도리로 따뜻하게 챙겨 입으세요.');
  } else if (vent.nowScore >= 75) {
    sentences.push(`지금 공기가 맑아요! ${vent.nowMinutes}분 정도 창문을 열어 집 안 공기를 바꿔보세요.`);
  } else if (vent.bestWindowScore >= 70) {
    sentences.push(`${formatKoreanHour(vent.bestWindowHour)}부터 공기가 맑아져요. 그때 ${vent.bestWindowMinutes}분 환기해 보세요.`);
  } else {
    sentences.push(exercise.shortSummary + '.');
  }

  // Priority 2: Complementary warm tip (temp swing, laundry, or shade)
  if (style.hasBigTempSwing && !sentences[0].includes('패딩')) {
    sentences.push('아침·저녁과 낮 온도 차가 크니 벗기 편한 겉옷을 챙기세요.');
  } else if (laundry.fluffScore >= 78 && !laundry.rainWarning) {
    sentences.push(`햇살이 좋아 지금 빨래를 널면 ${laundry.finishTimeText}쯤 뽀송하게 말라요.`);
  } else if (style.accessories.some((a) => a.id === 'umbrella') && !sentences[0].includes('우산')) {
    sentences.push('혹시 모를 비에 대비해 작은 우산을 가방에 넣어두세요.');
  } else if (style.accessories.some((a) => a.id === 'sunscreen') && !sentences[0].includes('양산')) {
    sentences.push('낮 동안 햇볕이 강하니 선크림과 모자를 챙기면 좋아요.');
  } else if (!sentences[0].includes('환기') && vent.bestWindowScore >= 70) {
    sentences.push(`${formatKoreanHour(vent.bestWindowHour)}쯤 ${vent.bestWindowMinutes}분 환기하기에도 괜찮아요.`);
  } else {
    sentences.push(`오늘은 ${style.nowOutfit.items[0]} 차림으로 포근하고 편안한 하루 보내세요.`);
  }

  return sentences.slice(0, 2).join(' ');
}
