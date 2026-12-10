export type NavTab =
  | 'home'
  | 'ventilation'
  | 'shade'
  | 'laundry'
  | 'exercise'
  | 'style';

export type ScenarioMode =
  | 'live'
  | 'dust'
  | 'rain'
  | 'heatwave'
  | 'coldwave';

export type AirGrade = 'good' | 'moderate' | 'bad' | 'very_bad';

export type StatusTone = 'good' | 'moderate' | 'caution' | 'bad';

export type WeatherIconKind =
  | 'sun'
  | 'moon'
  | 'partly_cloudy'
  | 'cloudy'
  | 'fog'
  | 'drizzle'
  | 'rain'
  | 'heavy_rain'
  | 'snow'
  | 'thunder';

export interface CityPreset {
  id: string;
  name: string;
  regionLabel: string;
  lat: number;
  lon: number;
}

export interface HourlyWeatherPoint {
  time: string;
  hour: number;
  dayOffset: number;
  temperature: number;
  humidity: number;
  dewPoint: number;
  apparentTemperature: number;
  feelsLike: number;
  precipitationProbability: number;
  precipitation: number;
  weatherCode: number;
  windSpeed: number;
  shortwaveRadiation: number;
  uvIndex: number;
  pm10: number;
  pm25: number;
  ozoneUg: number;
  ozonePpm: number;
}

export interface DailyWeatherPoint {
  date: string;
  weatherCode: number;
  tempMax: number;
  tempMin: number;
  uvIndexMax: number;
  precipitationSum: number;
  precipitationProbabilityMax: number;
  sunrise: string;
  sunset: string;
}

export interface CurrentWeather {
  time: string;
  temperature: number;
  humidity: number;
  apparentTemperature: number;
  feelsLike: number;
  isDay: boolean;
  precipitation: number;
  precipitationProbability: number;
  weatherCode: number;
  windSpeed: number;
  windDirection: number;
  uvIndex: number;
  shortwaveRadiation: number;
  pm10: number;
  pm25: number;
  ozoneUg: number;
  ozonePpm: number;
}

export interface WeatherDataset {
  location: CityPreset;
  scenario: ScenarioMode;
  isFallback: boolean;
  fallbackMessage?: string;
  fetchedAt: string;
  current: CurrentWeather;
  hourly: HourlyWeatherPoint[];
  todayHourly: HourlyWeatherPoint[];
  daily: DailyWeatherPoint[];
}

export type HomeStructure = 'cross' | 'single';

export type DryLocation = 'outdoor' | 'veranda' | 'indoor';

export type DryDirection = 'south' | 'east' | 'west' | 'north';

export type LaundryType = 'thin' | 'normal' | 'thick';

export type ExerciseIntensity = 'light' | 'intense';

export type TempSensitivity = 'cold' | 'normal' | 'hot';

export interface LatLng {
  lat: number;
  lon: number;
}

export interface PlaceSuggestion {
  id: string;
  name: string;
  shortName: string;
  lat: number;
  lon: number;
}

export interface ParkSpot {
  id: string;
  name: string;
  typeLabel: string;
  lat: number;
  lon: number;
  distanceFromMidMeters: number;
}

export interface WalkRoute {
  coordinates: [number, number][];
  distanceMeters: number;
  durationMinutes: number;
  isFallback: boolean;
}
