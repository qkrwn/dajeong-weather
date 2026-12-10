import {
  Activity,
  ArrowRight,
  Droplets,
  Shirt,
  Sparkles,
  Sun,
  Thermometer,
  Trees,
  Umbrella,
  Wind,
} from 'lucide-react';
import type { NavTab, WeatherDataset } from '../types/weather';
import {
  AIR_GRADE_META,
  analyzeExercise,
  analyzeLaundry,
  analyzeStyle,
  analyzeVentilation,
  buildDailyAssistantSummary,
  formatKoreanHour,
  formatWindFriendly,
  getOzoneGrade,
  getPm10Grade,
  getPm25Grade,
  getUvFriendly,
  getWeatherInfo,
} from '../utils/atmospheric';
import { analyzeWalkingShade, parseKstDate } from '../utils/solar';
import { ToneBadge, ToneIcon, WeatherGlyph } from './Layout';

interface MainWeatherViewProps {
  dataset: WeatherDataset;
  onNavigate: (tab: NavTab) => void;
}

export default function MainWeatherView({
  dataset,
  onNavigate,
}: MainWeatherViewProps) {
  const { current, daily, hourly, location } = dataset;
  const today = daily[0];
  const weatherInfo = getWeatherInfo(current.weatherCode, current.isDay);
  const windFriendly = formatWindFriendly(current.windSpeed);
  const uvFriendly = getUvFriendly(current.uvIndex);

  const pm25Grade = getPm25Grade(current.pm25);
  const pm10Grade = getPm10Grade(current.pm10);
  const ozoneGrade = getOzoneGrade(current.ozonePpm);

  const pm25Meta = AIR_GRADE_META[pm25Grade];
  const pm10Meta = AIR_GRADE_META[pm10Grade];
  const ozoneMeta = AIR_GRADE_META[ozoneGrade];

  // Live summaries for the 5 lifestyle cards & assistant banner
  const assistantText = buildDailyAssistantSummary(dataset);
  const ventSummary = analyzeVentilation(dataset, 'cross');
  const laundrySummary = analyzeLaundry(dataset, 'outdoor', 'south', 'normal');
  const exerciseSummary = analyzeExercise(dataset, 'light', false);
  const styleSummary = analyzeStyle(dataset, 'normal');

  // Representative short north-bound stroll around current city to preview shade status
  const shadePreview = analyzeWalkingShade({
    from: { lat: location.lat, lon: location.lon },
    to: { lat: location.lat + 0.004, lon: location.lon + 0.001 },
    date: parseKstDate(current.time),
    weatherCode: current.weatherCode,
    shortwaveRadiation: current.shortwaveRadiation,
    precipitation: current.precipitation,
    precipitationProbability: current.precipitationProbability,
  });

  const humidityLabel =
    current.humidity < 35
      ? '건조함'
      : current.humidity <= 65
        ? '쾌적함'
        : current.humidity <= 78
          ? '다소 습함'
          : '눅눅함';

  const next24 = hourly.slice(0, 24);

  const featureCards: {
    id: NavTab;
    title: string;
    icon: typeof Wind;
    iconBg: string;
    iconColor: string;
    badgeTone: 'good' | 'moderate' | 'caution' | 'bad';
    badgeLabel: string;
    summary: string;
    subHint: string;
  }[] = [
    {
      id: 'ventilation',
      title: '환기 골든타임',
      icon: Wind,
      iconBg: 'bg-sky-100',
      iconColor: 'text-sky-700',
      badgeTone: ventSummary.statusTone,
      badgeLabel: ventSummary.statusTitle,
      summary: ventSummary.shortSummary,
      subHint: `베스트 시간 · ${ventSummary.bestWindowLabel}`,
    },
    {
      id: 'shade',
      title: '그늘 & 미기후 산책로',
      icon: Trees,
      iconBg: 'bg-emerald-100',
      iconColor: 'text-emerald-700',
      badgeTone:
        shadePreview.mode === 'rainy'
          ? 'caution'
          : shadePreview.mode === 'overhead'
            ? 'caution'
            : 'good',
      badgeLabel: shadePreview.shadeBadge,
      summary: shadePreview.headline,
      subHint: '지도에서 출발·도착 찍고 공원 그늘길 찾기',
    },
    {
      id: 'laundry',
      title: '빨래 건조 & 뽀송 지수',
      icon: Droplets,
      iconBg: 'bg-amber-100',
      iconColor: 'text-amber-700',
      badgeTone: laundrySummary.tone,
      badgeLabel: `뽀송 ${laundrySummary.fluffScore}점`,
      summary: laundrySummary.shortSummary,
      subHint: laundrySummary.rainWarning
        ? '비 소식 알림이 있어요 · 확인해 보세요'
        : laundrySummary.durationText,
    },
    {
      id: 'exercise',
      title: '호흡기 안심 운동',
      icon: Activity,
      iconBg: 'bg-emerald-100',
      iconColor: 'text-emerald-700',
      badgeTone: exerciseSummary.nowEval.tone,
      badgeLabel: exerciseSummary.nowEval.label,
      summary: exerciseSummary.shortSummary,
      subHint: '오늘~모레 숨쉬기 편한 TOP 3 시간 보기',
    },
    {
      id: 'style',
      title: '온도 깔맞춤 스타일',
      icon: Shirt,
      iconBg: 'bg-orange-100',
      iconColor: 'text-orange-700',
      badgeTone: styleSummary.hasBigTempSwing ? 'caution' : 'good',
      badgeLabel: `${styleSummary.nowOutfit.emoji} ${styleSummary.nowOutfit.items[0]}`,
      summary: styleSummary.shortSummary,
      subHint: `챙길 소품 · ${styleSummary.accessories
        .slice(0, 2)
        .map((a) => a.label)
        .join(', ')}`,
    },
  ];

  return (
    <div className="space-y-6">
      {/* 1. Today's One-Line Assistant Banner */}
      <section
        aria-label="오늘의 한 줄 비서"
        className="rounded-3xl bg-gradient-to-r from-amber-50 via-[#FFF7E8] to-orange-50/90 border border-amber-200/80 p-4 sm:p-5 shadow-xs"
      >
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-400 text-white flex items-center justify-center shrink-0 shadow-sm">
            <Sparkles size={22} />
          </div>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-extrabold tracking-wide text-amber-800 bg-amber-200/70 px-2.5 py-0.5 rounded-full">
                오늘의 한 줄 비서
              </span>
              <span className="text-xs text-gray-500">
                {location.regionLabel} · {dataset.fetchedAt} 기준
              </span>
            </div>
            <p className="text-base sm:text-lg font-bold text-[#1F2937] leading-relaxed">
              {assistantText}
            </p>
          </div>
        </div>
      </section>

      {/* 2. Current Weather Hero Card */}
      <section className="dajeong-card rounded-3xl p-5 sm:p-7 space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          {/* Primary Temp & Sky */}
          <div className="flex items-center gap-5">
            <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-3xl bg-gradient-to-br from-amber-50 to-sky-50 border border-[#F3EAE0] flex items-center justify-center shrink-0">
              <WeatherGlyph kind={weatherInfo.icon} size={50} />
            </div>
            <div>
              <div className="flex items-baseline gap-2.5">
                <span className="text-5xl sm:text-6xl font-extrabold tracking-tight text-[#1F2937]">
                  {Math.round(current.temperature)}°
                </span>
                <span className="text-lg sm:text-xl font-bold text-gray-700">
                  {weatherInfo.label}
                </span>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-gray-600 font-medium">
                <span className="inline-flex items-center gap-1 font-semibold text-gray-800">
                  <Thermometer size={15} className="text-amber-500" />
                  체감 {Math.round(current.feelsLike)}°
                </span>
                <span className="text-gray-300">|</span>
                <span>
                  최고{' '}
                  <strong className="text-orange-600">
                    {today ? `${Math.round(today.tempMax)}°` : '-'}
                  </strong>
                </span>
                <span>
                  최저{' '}
                  <strong className="text-sky-600">
                    {today ? `${Math.round(today.tempMin)}°` : '-'}
                  </strong>
                </span>
              </div>
            </div>
          </div>

          {/* 4 Everyday Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-2 gap-2.5 sm:gap-3 md:min-w-[300px]">
            <div className="rounded-2xl bg-[#FFFBF5] border border-[#F3EAE0] px-3.5 py-2.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-gray-500">
                <Umbrella size={14} className="text-sky-500" />
                <span>비 소식</span>
              </div>
              <div className="mt-1 text-sm font-bold text-[#1F2937]">
                {current.precipitationProbability}%
                <span className="text-xs font-medium text-gray-500 ml-1">
                  ({current.precipitation > 0 ? `${current.precipitation}mm` : '비 없음'})
                </span>
              </div>
            </div>

            <div className="rounded-2xl bg-[#FFFBF5] border border-[#F3EAE0] px-3.5 py-2.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-gray-500">
                <Droplets size={14} className="text-sky-500" />
                <span>습도</span>
              </div>
              <div className="mt-1 text-sm font-bold text-[#1F2937]">
                {current.humidity}%
                <span className="text-xs font-medium text-gray-500 ml-1">
                  {humidityLabel}
                </span>
              </div>
            </div>

            <div className="rounded-2xl bg-[#FFFBF5] border border-[#F3EAE0] px-3.5 py-2.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-gray-500">
                <Wind size={14} className="text-emerald-600" />
                <span>바람</span>
              </div>
              <div className="mt-1 text-sm font-bold text-[#1F2937]">
                {windFriendly.label}
                <span className="text-xs font-medium text-gray-500 ml-1">
                  {windFriendly.detail}
                </span>
              </div>
            </div>

            <div className="rounded-2xl bg-[#FFFBF5] border border-[#F3EAE0] px-3.5 py-2.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-gray-500">
                <Sun size={14} className="text-amber-500" />
                <span>자외선</span>
              </div>
              <div className="mt-1 flex items-center gap-1.5 text-sm font-bold text-[#1F2937]">
                <ToneIcon tone={uvFriendly.tone} size={15} />
                <span>{uvFriendly.label}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Air Quality 3 Badges (Icon + Simple Korean Word, Zero Jargon/Units) */}
        <div className="pt-4 border-t border-[#F3EAE0]">
          <div className="text-xs font-bold text-gray-500 mb-2.5">
            우리 동네 공기 상태
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {[
              { name: '초미세먼지', meta: pm25Meta },
              { name: '미세먼지', meta: pm10Meta },
              { name: '오존', meta: ozoneMeta },
            ].map((air) => (
              <div
                key={air.name}
                className={`rounded-2xl border px-4 py-3 flex items-center justify-between ${air.meta.badgeBg} ${air.meta.badgeBorder}`}
              >
                <span className="text-sm font-bold text-[#1F2937]">{air.name}</span>
                <span
                  className={`inline-flex items-center gap-1.5 text-sm font-extrabold ${air.meta.badgeText}`}
                >
                  <ToneIcon tone={air.meta.tone} size={17} />
                  <span>{air.meta.label}</span>
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3. Hourly 24h Horizontal Scroll */}
      <section className="dajeong-card rounded-3xl p-5">
        <div className="flex items-center justify-between mb-3.5">
          <h2 className="text-base sm:text-lg font-extrabold text-[#1F2937]">
            시간별 날씨
          </h2>
          <span className="text-xs text-gray-500 font-medium">
            앞으로 24시간 흐름을 옆으로 밀어 보세요
          </span>
        </div>

        <div className="flex gap-2.5 overflow-x-auto pb-2 dajeong-scroll">
          {next24.map((point, idx) => {
            const info = getWeatherInfo(
              point.weatherCode,
              point.hour >= 6 && point.hour <= 19,
            );
            const isNow = idx === 0;
            const isMidnight = idx > 0 && point.hour === 0;

            return (
              <div
                key={point.time}
                className={`min-w-[78px] rounded-2xl px-2.5 py-3 flex flex-col items-center justify-between gap-2 border shrink-0 transition ${
                  isNow
                    ? 'bg-amber-50 border-amber-300 shadow-xs'
                    : 'bg-[#FFFBF5] border-[#F3EAE0]'
                }`}
              >
                <div className="text-center">
                  {isMidnight && (
                    <div className="text-[10px] font-bold text-amber-600 leading-none mb-0.5">
                      내일
                    </div>
                  )}
                  <span
                    className={`text-xs font-bold ${
                      isNow ? 'text-amber-700' : 'text-gray-600'
                    }`}
                  >
                    {isNow ? '지금' : formatKoreanHour(point.hour)}
                  </span>
                </div>

                <WeatherGlyph kind={info.icon} size={26} />

                <div className="text-base font-extrabold text-[#1F2937]">
                  {Math.round(point.temperature)}°
                </div>

                <div
                  className={`inline-flex items-center gap-0.5 text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                    point.precipitationProbability >= 50
                      ? 'bg-sky-100 text-sky-800'
                      : 'text-sky-600/80'
                  }`}
                >
                  <Droplets size={11} />
                  <span>{point.precipitationProbability}%</span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 4. Five Lifestyle Guide Summary Cards Grid */}
      <section aria-label="5대 생활 가이드 요약">
        <div className="flex flex-wrap items-end justify-between gap-2 mb-3.5">
          <div>
            <h2 className="text-lg sm:text-xl font-extrabold text-[#1F2937]">
              오늘의 생활 기상 가이드
            </h2>
            <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
              궁금한 생활 카드를 누르면 자세한 안내와 도구가 열려요.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {featureCards.map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.id}
                type="button"
                data-testid={`summary-card-${card.id}`}
                onClick={() => onNavigate(card.id)}
                className="dajeong-card rounded-3xl p-5 text-left hover:border-amber-300 hover:-translate-y-0.5 transition duration-150 flex flex-col justify-between gap-4 cursor-pointer group"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${card.iconBg} ${card.iconColor}`}
                      >
                        <Icon size={20} />
                      </span>
                      <h3 className="font-extrabold text-base text-[#1F2937] truncate">
                        {card.title}
                      </h3>
                    </div>
                    <ToneBadge tone={card.badgeTone} label={card.badgeLabel} />
                  </div>

                  <p className="text-sm sm:text-base font-bold text-[#1F2937] leading-snug">
                    {card.summary}
                  </p>
                </div>

                <div className="pt-3 border-t border-[#F5EEE4] flex items-center justify-between gap-2 text-xs text-gray-500">
                  <span className="truncate">{card.subHint}</span>
                  <span className="inline-flex items-center gap-0.5 font-bold text-amber-600 group-hover:translate-x-0.5 transition shrink-0">
                    보기 <ArrowRight size={14} />
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
