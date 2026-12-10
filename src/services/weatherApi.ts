import type {
  CityPreset,
  CurrentWeather,
  DailyWeatherPoint,
  HourlyWeatherPoint,
  ScenarioMode,
  WeatherDataset,
} from '../types/weather';
import { computeSeasonalFeelsLike, ozoneUgToPpm } from '../utils/atmospheric';
import { haversineMeters } from '../utils/solar';

export const CITY_PRESETS: CityPreset[] = [
  { id: 'seoul', name: '서울', regionLabel: '서울특별시 중구', lat: 37.5665, lon: 126.978 },
  { id: 'busan', name: '부산', regionLabel: '부산광역시 연제구', lat: 35.1796, lon: 129.0756 },
  { id: 'incheon', name: '인천', regionLabel: '인천광역시 남동구', lat: 37.4563, lon: 126.7052 },
  { id: 'daegu', name: '대구', regionLabel: '대구광역시 중구', lat: 35.8714, lon: 128.6014 },
  { id: 'daejeon', name: '대전', regionLabel: '대전광역시 서구', lat: 36.3504, lon: 127.3845 },
  { id: 'gwangju', name: '광주', regionLabel: '광주광역시 서구', lat: 35.1595, lon: 126.8526 },
  { id: 'gangneung', name: '강릉', regionLabel: '강원도 강릉시', lat: 37.7519, lon: 128.8761 },
  { id: 'jeju', name: '제주', regionLabel: '제주특별자치도 제주시', lat: 33.4996, lon: 126.5312 },
];

export const DEFAULT_CITY: CityPreset = CITY_PRESETS[0];

export const SCENARIO_OPTIONS: {
  id: ScenarioMode;
  label: string;
  badge: string;
  description: string;
}[] = [
  {
    id: 'live',
    label: '실시간 날씨(기본)',
    badge: '실시간',
    description: '현재 지역의 실시간 기상·대기질 정보',
  },
  {
    id: 'dust',
    label: '미세먼지 매우나쁨',
    badge: '체험',
    description: '초미세먼지 경보·마스크 필수 상황 체험',
  },
  {
    id: 'rain',
    label: '장마·소나기',
    badge: '체험',
    description: '비와 높은 습도로 실내 건조·우산 안내 체험',
  },
  {
    id: 'heatwave',
    label: '한여름 폭염',
    badge: '체험',
    description: '35℃ 폭염·강한 햇살·오후 오존 급증 체험',
  },
  {
    id: 'coldwave',
    label: '한겨울 한파',
    badge: '체험',
    description: '영하권 칼바람·체감온도 급강하 상황 체험',
  },
];

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = 7000): Promise<T> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return (await res.json()) as T;
  } finally {
    window.clearTimeout(timer);
  }
}

interface OpenMeteoForecastResponse {
  current?: {
    time?: string;
    temperature_2m?: number;
    relative_humidity_2m?: number;
    apparent_temperature?: number;
    is_day?: number;
    precipitation?: number;
    weather_code?: number;
    wind_speed_10m?: number;
    wind_direction_10m?: number;
  };
  hourly?: {
    time?: string[];
    temperature_2m?: number[];
    relative_humidity_2m?: number[];
    dew_point_2m?: number[];
    apparent_temperature?: number[];
    precipitation_probability?: number[];
    precipitation?: number[];
    weather_code?: number[];
    wind_speed_10m?: number[];
    shortwave_radiation?: number[];
    uv_index?: number[];
  };
  daily?: {
    time?: string[];
    weather_code?: number[];
    temperature_2m_max?: number[];
    temperature_2m_min?: number[];
    uv_index_max?: number[];
    precipitation_sum?: number[];
    precipitation_probability_max?: number[];
    sunrise?: string[];
    sunset?: string[];
  };
}

interface OpenMeteoAirResponse {
  current?: {
    time?: string;
    pm10?: number;
    pm2_5?: number;
    ozone?: number;
  };
  hourly?: {
    time?: string[];
    pm10?: number[];
    pm2_5?: number[];
    ozone?: number[];
  };
}

function safeNum(val: number | undefined | null, fallback: number): number {
  return typeof val === 'number' && Number.isFinite(val) ? val : fallback;
}

function getKstNowParts(): { dateStr: string; hour: number; isoHour: string; timeLabel: string } {
  const now = new Date();
  const kst = new Date(now.getTime() + 9 * 60 * 60 * 1000);
  const yyyy = kst.getUTCFullYear();
  const mm = String(kst.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(kst.getUTCDate()).padStart(2, '0');
  const hh = kst.getUTCHours();
  const mi = String(kst.getUTCMinutes()).padStart(2, '0');
  const hhStr = String(hh).padStart(2, '0');
  return {
    dateStr: `${yyyy}-${mm}-${dd}`,
    hour: hh,
    isoHour: `${yyyy}-${mm}-${dd}T${hhStr}:00`,
    timeLabel: `${hhStr}:${mi}`,
  };
}

export async function fetchLiveWeather(city: CityPreset): Promise<WeatherDataset> {
  const forecastUrl =
    `https://api.open-meteo.com/v1/forecast` +
    `?latitude=${city.lat}&longitude=${city.lon}` +
    `&timezone=Asia/Seoul&forecast_days=3&wind_speed_unit=kmh` +
    `&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m,wind_direction_10m` +
    `&hourly=temperature_2m,relative_humidity_2m,dew_point_2m,apparent_temperature,precipitation_probability,precipitation,weather_code,wind_speed_10m,shortwave_radiation,uv_index` +
    `&daily=weather_code,temperature_2m_max,temperature_2m_min,uv_index_max,precipitation_sum,precipitation_probability_max,sunrise,sunset`;

  const airUrl =
    `https://air-quality-api.open-meteo.com/v1/air-quality` +
    `?latitude=${city.lat}&longitude=${city.lon}` +
    `&timezone=Asia/Seoul&forecast_days=3` +
    `&current=pm10,pm2_5,ozone` +
    `&hourly=pm10,pm2_5,ozone`;

  try {
    const [forecast, air] = await Promise.all([
      fetchJsonWithTimeout<OpenMeteoForecastResponse>(forecastUrl, 7000),
      fetchJsonWithTimeout<OpenMeteoAirResponse>(airUrl, 7000).catch(() => ({} as OpenMeteoAirResponse)),
    ]);

    const hTimes = forecast.hourly?.time ?? [];
    if (hTimes.length === 0) {
      throw new Error('Empty forecast hourly array');
    }

    // Build air hourly lookup by time string for safe alignment
    const airPm10Map = new Map<string, number>();
    const airPm25Map = new Map<string, number>();
    const airOzoneMap = new Map<string, number>();
    const airTimes = air.hourly?.time ?? [];
    for (let i = 0; i < airTimes.length; i++) {
      const t = airTimes[i];
      airPm10Map.set(t, safeNum(air.hourly?.pm10?.[i], 28));
      airPm25Map.set(t, safeNum(air.hourly?.pm2_5?.[i], 14));
      airOzoneMap.set(t, safeNum(air.hourly?.ozone?.[i], 55));
    }

    const currentTimeStr = forecast.current?.time ?? getKstNowParts().isoHour;
    const todayDateStr = currentTimeStr.slice(0, 10);
    const currentHourPrefix = currentTimeStr.slice(0, 13);

    const allHourly: HourlyWeatherPoint[] = hTimes.map((t, i) => {
      const temp = safeNum(forecast.hourly?.temperature_2m?.[i], 18);
      const rh = safeNum(forecast.hourly?.relative_humidity_2m?.[i], 55);
      const dew = safeNum(forecast.hourly?.dew_point_2m?.[i], temp - 6);
      const app = safeNum(forecast.hourly?.apparent_temperature?.[i], temp);
      const wind = safeNum(forecast.hourly?.wind_speed_10m?.[i], 8);
      const pm10 = airPm10Map.get(t) ?? safeNum(air.current?.pm10, 28);
      const pm25 = airPm25Map.get(t) ?? safeNum(air.current?.pm2_5, 14);
      const ozoneUg = airOzoneMap.get(t) ?? safeNum(air.current?.ozone, 55);

      const datePart = t.slice(0, 10);
      const dayDiff = Math.max(
        0,
        Math.round(
          (new Date(`${datePart}T00:00:00Z`).getTime() -
            new Date(`${todayDateStr}T00:00:00Z`).getTime()) /
            86400000,
        ),
      );
      const hourNum = Number(t.slice(11, 13)) || 0;

      return {
        time: t,
        hour: hourNum,
        dayOffset: dayDiff,
        temperature: Math.round(temp * 10) / 10,
        humidity: Math.round(rh),
        dewPoint: Math.round(dew * 10) / 10,
        apparentTemperature: Math.round(app * 10) / 10,
        feelsLike: computeSeasonalFeelsLike(temp, rh, wind, app),
        precipitationProbability: Math.round(
          safeNum(forecast.hourly?.precipitation_probability?.[i], 0),
        ),
        precipitation: safeNum(forecast.hourly?.precipitation?.[i], 0),
        weatherCode: safeNum(forecast.hourly?.weather_code?.[i], 1),
        windSpeed: Math.round(wind * 10) / 10,
        shortwaveRadiation: Math.max(0, safeNum(forecast.hourly?.shortwave_radiation?.[i], 0)),
        uvIndex: Math.max(0, Math.round(safeNum(forecast.hourly?.uv_index?.[i], 0) * 10) / 10),
        pm10: Math.round(pm10),
        pm25: Math.round(pm25),
        ozoneUg: Math.round(ozoneUg),
        ozonePpm: ozoneUgToPpm(ozoneUg),
      };
    });

    const startIdx = Math.max(
      0,
      allHourly.findIndex((p) => p.time.slice(0, 13) >= currentHourPrefix),
    );
    const futureHourly = allHourly.slice(startIdx);
    const todayHourly = allHourly.filter((p) => p.time.slice(0, 10) === todayDateStr);
    const nowHourly = futureHourly[0] ?? allHourly[0];

    const curTemp = safeNum(forecast.current?.temperature_2m, nowHourly?.temperature ?? 18);
    const curRh = safeNum(forecast.current?.relative_humidity_2m, nowHourly?.humidity ?? 55);
    const curWind = safeNum(forecast.current?.wind_speed_10m, nowHourly?.windSpeed ?? 8);
    const curApp = safeNum(forecast.current?.apparent_temperature, curTemp);
    const curPm10 = safeNum(air.current?.pm10, nowHourly?.pm10 ?? 26);
    const curPm25 = safeNum(air.current?.pm2_5, nowHourly?.pm25 ?? 12);
    const curOzoneUg = safeNum(air.current?.ozone, nowHourly?.ozoneUg ?? 52);

    const current: CurrentWeather = {
      time: currentTimeStr,
      temperature: Math.round(curTemp * 10) / 10,
      humidity: Math.round(curRh),
      apparentTemperature: Math.round(curApp * 10) / 10,
      feelsLike: computeSeasonalFeelsLike(curTemp, curRh, curWind, curApp),
      isDay: safeNum(forecast.current?.is_day, 1) === 1,
      precipitation: safeNum(forecast.current?.precipitation, nowHourly?.precipitation ?? 0),
      precipitationProbability: nowHourly?.precipitationProbability ?? 0,
      weatherCode: safeNum(forecast.current?.weather_code, nowHourly?.weatherCode ?? 1),
      windSpeed: Math.round(curWind * 10) / 10,
      windDirection: safeNum(forecast.current?.wind_direction_10m, 180),
      uvIndex: nowHourly?.uvIndex ?? 2,
      shortwaveRadiation: nowHourly?.shortwaveRadiation ?? 150,
      pm10: Math.round(curPm10),
      pm25: Math.round(curPm25),
      ozoneUg: Math.round(curOzoneUg),
      ozonePpm: ozoneUgToPpm(curOzoneUg),
    };

    const dailyTimes = forecast.daily?.time ?? [todayDateStr];
    const daily: DailyWeatherPoint[] = dailyTimes.map((d, i) => ({
      date: d,
      weatherCode: safeNum(forecast.daily?.weather_code?.[i], current.weatherCode),
      tempMax: Math.round(safeNum(forecast.daily?.temperature_2m_max?.[i], current.temperature + 4)),
      tempMin: Math.round(safeNum(forecast.daily?.temperature_2m_min?.[i], current.temperature - 5)),
      uvIndexMax: Math.round(safeNum(forecast.daily?.uv_index_max?.[i], 5) * 10) / 10,
      precipitationSum: safeNum(forecast.daily?.precipitation_sum?.[i], 0),
      precipitationProbabilityMax: Math.round(
        safeNum(forecast.daily?.precipitation_probability_max?.[i], 10),
      ),
      sunrise: forecast.daily?.sunrise?.[i] ?? `${d}T06:30`,
      sunset: forecast.daily?.sunset?.[i] ?? `${d}T18:30`,
    }));

    return {
      location: city,
      scenario: 'live',
      isFallback: false,
      fetchedAt: getKstNowParts().timeLabel,
      current,
      hourly: futureHourly.length > 0 ? futureHourly : allHourly,
      todayHourly: todayHourly.length > 0 ? todayHourly : allHourly.slice(0, 24),
      daily,
    };
  } catch {
    return generateFallbackPleasantDataset(city);
  }
}

// ============================================================================
// Synthetic Scenario & Fallback Generators (Rich 72h Realistic Profiles)
// ============================================================================

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function buildDateString(baseDate: Date, dayOffset: number): string {
  const d = new Date(baseDate.getTime() + dayOffset * 86400000);
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
}

interface SyntheticSpec {
  scenario: ScenarioMode;
  refDateStr: string;
  refHour: number;
  isFallback: boolean;
  fallbackMessage?: string;
  dayProfile: (hour: number, dayOffset: number) => {
    temp: number;
    rh: number;
    wind: number;
    precipProb: number;
    precip: number;
    weatherCode: number;
    radiation: number;
    uv: number;
    pm25: number;
    pm10: number;
    ozoneUg: number;
  };
}

function buildSyntheticDataset(city: CityPreset, spec: SyntheticSpec): WeatherDataset {
  const baseDate = new Date(`${spec.refDateStr}T00:00:00Z`);
  const all72: HourlyWeatherPoint[] = [];

  for (let d = 0; d < 3; d++) {
    const dateStr = buildDateString(baseDate, d);
    for (let h = 0; h < 24; h++) {
      const p = spec.dayProfile(h, d);
      const dew = Math.round((p.temp - (100 - p.rh) / 5) * 10) / 10;
      const feels = computeSeasonalFeelsLike(p.temp, p.rh, p.wind, p.temp);
      all72.push({
        time: `${dateStr}T${pad2(h)}:00`,
        hour: h,
        dayOffset: d,
        temperature: Math.round(p.temp * 10) / 10,
        humidity: Math.round(Math.max(15, Math.min(98, p.rh))),
        dewPoint: dew,
        apparentTemperature: feels,
        feelsLike: feels,
        precipitationProbability: Math.round(Math.max(0, Math.min(100, p.precipProb))),
        precipitation: Math.round(Math.max(0, p.precip) * 10) / 10,
        weatherCode: p.weatherCode,
        windSpeed: Math.round(Math.max(1, p.wind) * 10) / 10,
        shortwaveRadiation: Math.round(Math.max(0, p.radiation)),
        uvIndex: Math.round(Math.max(0, p.uv) * 10) / 10,
        pm10: Math.round(Math.max(5, p.pm10)),
        pm25: Math.round(Math.max(3, p.pm25)),
        ozoneUg: Math.round(Math.max(15, p.ozoneUg)),
        ozonePpm: ozoneUgToPpm(Math.max(15, p.ozoneUg)),
      });
    }
  }

  const startIdx = Math.min(23, Math.max(0, spec.refHour));
  const futureHourly = all72.slice(startIdx);
  const todayHourly = all72.slice(0, 24);
  const nowPoint = futureHourly[0] ?? all72[0];

  const current: CurrentWeather = {
    time: nowPoint.time,
    temperature: nowPoint.temperature,
    humidity: nowPoint.humidity,
    apparentTemperature: nowPoint.apparentTemperature,
    feelsLike: nowPoint.feelsLike,
    isDay: nowPoint.hour >= 6 && nowPoint.hour <= 19,
    precipitation: nowPoint.precipitation,
    precipitationProbability: nowPoint.precipitationProbability,
    weatherCode: nowPoint.weatherCode,
    windSpeed: nowPoint.windSpeed,
    windDirection: 220,
    uvIndex: nowPoint.uvIndex,
    shortwaveRadiation: nowPoint.shortwaveRadiation,
    pm10: nowPoint.pm10,
    pm25: nowPoint.pm25,
    ozoneUg: nowPoint.ozoneUg,
    ozonePpm: nowPoint.ozonePpm,
  };

  const daily: DailyWeatherPoint[] = [0, 1, 2].map((d) => {
    const slice = all72.slice(d * 24, (d + 1) * 24);
    const temps = slice.map((x) => x.temperature);
    const dateStr = buildDateString(baseDate, d);
    return {
      date: dateStr,
      weatherCode: slice[13]?.weatherCode ?? current.weatherCode,
      tempMax: Math.round(Math.max(...temps)),
      tempMin: Math.round(Math.min(...temps)),
      uvIndexMax: Math.round(Math.max(...slice.map((x) => x.uvIndex)) * 10) / 10,
      precipitationSum:
        Math.round(slice.reduce((acc, x) => acc + x.precipitation, 0) * 10) / 10,
      precipitationProbabilityMax: Math.max(...slice.map((x) => x.precipitationProbability)),
      sunrise: `${dateStr}T06:15`,
      sunset: `${dateStr}T18:45`,
    };
  });

  return {
    location: city,
    scenario: spec.scenario,
    isFallback: spec.isFallback,
    fallbackMessage: spec.fallbackMessage,
    fetchedAt: getKstNowParts().timeLabel,
    current,
    hourly: futureHourly,
    todayHourly,
    daily,
  };
}

export function generateFallbackPleasantDataset(city: CityPreset): WeatherDataset {
  const kst = getKstNowParts();
  return buildSyntheticDataset(city, {
    scenario: 'live',
    refDateStr: kst.dateStr,
    refHour: kst.hour,
    isFallback: true,
    fallbackMessage:
      '실시간 기상 서버와 연결이 잠시 지연되어 체험용 기본 날씨 데이터로 부드럽게 안내해 드리고 있어요.',
    dayProfile: (h, d) => {
      const wave = Math.sin(((h - 8) / 24) * 2 * Math.PI);
      const temp = 16.5 + wave * 6.5 + d * 0.5;
      const rh = 54 - wave * 16;
      const sunFactor = h >= 7 && h <= 18 ? Math.sin(((h - 6) / 13) * Math.PI) : 0;
      return {
        temp,
        rh,
        wind: 8 + sunFactor * 5,
        precipProb: 10,
        precip: 0,
        weatherCode: sunFactor > 0.3 ? 1 : 0,
        radiation: sunFactor * 640,
        uv: sunFactor * 6.2,
        pm25: 13 + (h >= 5 && h <= 8 ? 8 : 0),
        pm10: 26 + (h >= 5 && h <= 8 ? 10 : 0),
        ozoneUg: 45 + sunFactor * 48,
      };
    },
  });
}

export function generateScenarioDataset(
  city: CityPreset,
  scenario: Exclude<ScenarioMode, 'live'>,
): WeatherDataset {
  if (scenario === 'dust') {
    return buildSyntheticDataset(city, {
      scenario: 'dust',
      refDateStr: '2026-04-12',
      refHour: 10,
      isFallback: false,
      dayProfile: (h, d) => {
        const wave = Math.sin(((h - 8) / 24) * 2 * Math.PI);
        const sun = h >= 7 && h <= 18 ? Math.sin(((h - 6) / 13) * Math.PI) : 0;
        const clearing = d === 0 ? 1 : d === 1 ? (h >= 12 ? 0.22 : 0.55) : 0.16;
        return {
          temp: 16 + wave * 5.5,
          rh: 56 - wave * 12,
          wind: d === 0 ? 3.5 + sun * 2 : 11 + sun * 5,
          precipProb: 10,
          precip: 0,
          weatherCode: d === 0 ? 45 : 1,
          radiation: sun * (d === 0 ? 340 : 620),
          uv: sun * (d === 0 ? 4.2 : 6.5),
          pm25: (98 - (h >= 14 && h <= 17 ? 12 : 0)) * clearing + (clearing < 0.3 ? 6 : 0),
          pm10: 185 * clearing + (clearing < 0.3 ? 12 : 0),
          ozoneUg: 55 + sun * 45,
        };
      },
    });
  }

  if (scenario === 'rain') {
    return buildSyntheticDataset(city, {
      scenario: 'rain',
      refDateStr: '2026-07-08',
      refHour: 14,
      isFallback: false,
      dayProfile: (h, d) => {
        const wave = Math.sin(((h - 9) / 24) * 2 * Math.PI);
        const sun = h >= 7 && h <= 18 ? Math.sin(((h - 6) / 13) * Math.PI) : 0;
        const raining = d === 0 || (d === 1 && h < 11);
        return {
          temp: 24.5 + wave * 2.5 + (d === 2 ? 2 : 0),
          rh: raining ? 89 - wave * 4 : 64 - wave * 12,
          wind: raining ? 15 + sun * 4 : 9 + sun * 4,
          precipProb: raining ? (h >= 14 && h <= 20 ? 90 : 75) : 20,
          precip: raining ? (h >= 15 && h <= 19 ? 6.4 : 2.1) : 0,
          weatherCode: raining ? (h >= 15 && h <= 19 ? 65 : 63) : 2,
          radiation: raining ? sun * 110 : sun * 580,
          uv: raining ? sun * 2.0 : sun * 7.2,
          pm25: 8,
          pm10: 15,
          ozoneUg: 36 + sun * 30,
        };
      },
    });
  }

  if (scenario === 'heatwave') {
    return buildSyntheticDataset(city, {
      scenario: 'heatwave',
      refDateStr: '2026-08-03',
      refHour: 14,
      isFallback: false,
      dayProfile: (h, d) => {
        const wave = Math.sin(((h - 8.5) / 24) * 2 * Math.PI);
        const sun = h >= 6 && h <= 19 ? Math.sin(((h - 5.5) / 14) * Math.PI) : 0;
        const temp = 30.2 + wave * 5.2 - d * 0.4;
        const rh = 62 - wave * 16;
        // Classic Korean summer afternoon ozone spike (13~18h)
        const ozoneSpike = h >= 13 && h <= 17 ? 145 : h >= 11 && h <= 19 ? 65 : 0;
        return {
          temp,
          rh,
          wind: 7 + sun * 6,
          precipProb: h >= 17 && h <= 19 && d === 1 ? 35 : 5,
          precip: 0,
          weatherCode: 0,
          radiation: sun * 860,
          uv: sun * 10.2,
          pm25: 18 + (h >= 6 && h <= 9 ? 6 : 0),
          pm10: 34,
          ozoneUg: 68 + ozoneSpike,
        };
      },
    });
  }

  // coldwave
  return buildSyntheticDataset(city, {
    scenario: 'coldwave',
    refDateStr: '2026-01-18',
    refHour: 9,
    isFallback: false,
    dayProfile: (h, d) => {
      const wave = Math.sin(((h - 8.5) / 24) * 2 * Math.PI);
      const sun = h >= 8 && h <= 17 ? Math.sin(((h - 7.5) / 10) * Math.PI) : 0;
      const temp = -7.5 + wave * 4.8 + d * 1.4;
      return {
        temp,
        rh: 42 - wave * 10,
        wind: 17 + sun * 6 - d * 2,
        precipProb: d === 0 && h < 11 ? 15 : 5,
        precip: 0,
        weatherCode: 0,
        radiation: sun * 460,
        uv: sun * 3.1,
        pm25: 10,
        pm10: 21,
        ozoneUg: 42 + sun * 18,
      };
    },
  });
}

// ============================================================================
// Geolocation Helper with Guaranteed Instant Fallback to Seoul City Hall
// ============================================================================

export function detectUserCity(): Promise<{ city: CityPreset; fromGps: boolean; notice?: string }> {
  return new Promise((resolve) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      resolve({
        city: DEFAULT_CITY,
        fromGps: false,
        notice: '위치 기능을 사용할 수 없어 서울 기준으로 보여드려요.',
      });
      return;
    }

    let settled = false;
    const finish = (res: { city: CityPreset; fromGps: boolean; notice?: string }) => {
      if (!settled) {
        settled = true;
        resolve(res);
      }
    };

    const guard = window.setTimeout(() => {
      finish({
        city: DEFAULT_CITY,
        fromGps: false,
        notice: '위치 확인이 지연되어 서울 기준으로 먼저 보여드려요.',
      });
    }, 5500);

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        window.clearTimeout(guard);
        const userLat = pos.coords.latitude;
        const userLon = pos.coords.longitude;

        // Find nearest preset city to label warmly
        let nearest = DEFAULT_CITY;
        let minDist = Infinity;
        for (const preset of CITY_PRESETS) {
          const dist = haversineMeters({ lat: userLat, lon: userLon }, preset);
          if (dist < minDist) {
            minDist = dist;
            nearest = preset;
          }
        }

        const customCity: CityPreset =
          minDist < 22000
            ? {
                ...nearest,
                id: 'gps',
                name: `${nearest.name} (내 위치)`,
                lat: userLat,
                lon: userLon,
              }
            : {
                id: 'gps',
                name: '내 현재 위치',
                regionLabel: `${nearest.name} 인근`,
                lat: userLat,
                lon: userLon,
              };

        finish({ city: customCity, fromGps: true });
      },
      () => {
        window.clearTimeout(guard);
        finish({
          city: DEFAULT_CITY,
          fromGps: false,
          notice: '위치 권한이 허용되지 않아 서울 시청 기준으로 보여드려요.',
        });
      },
      { enableHighAccuracy: false, timeout: 5000, maximumAge: 300000 },
    );
  });
}
