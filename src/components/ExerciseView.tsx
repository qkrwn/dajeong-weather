import {
  Activity,
  Award,
  Footprints,
  HeartPulse,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { useState } from 'react';
import type {
  ExerciseIntensity,
  StatusTone,
  WeatherDataset,
} from '../types/weather';
import {
  AIR_GRADE_META,
  analyzeExercise,
  formatDayOffsetLabel,
  formatKoreanHour,
  getOzoneGrade,
  getPm25Grade,
  getWeatherInfo,
} from '../utils/atmospheric';
import { ToneBadge, ToneIcon, WeatherGlyph } from './Layout';

interface ExerciseViewProps {
  dataset: WeatherDataset;
}

const SURFACE_BY_TONE: Record<StatusTone, string> = {
  good: 'from-emerald-50 to-teal-50/60 border-emerald-200',
  moderate: 'from-sky-50 to-cyan-50/60 border-sky-200',
  caution: 'from-amber-50 to-orange-50/60 border-amber-300',
  bad: 'from-rose-50 to-orange-50/50 border-rose-200',
};

const BLOCK_COLOR: Record<StatusTone, string> = {
  good: 'bg-emerald-400 hover:bg-emerald-500 text-emerald-950',
  moderate: 'bg-sky-400 hover:bg-sky-500 text-sky-950',
  caution: 'bg-amber-400 hover:bg-amber-500 text-amber-950',
  bad: 'bg-rose-400 hover:bg-rose-500 text-white',
};

export default function ExerciseView({ dataset }: ExerciseViewProps) {
  const [intensity, setIntensity] = useState<ExerciseIntensity>('light');
  const [sensitive, setSensitive] = useState(false);
  const [selectedHourIdx, setSelectedHourIdx] = useState(0);

  const analysis = analyzeExercise(dataset, intensity, sensitive);
  const { nowEval, topWindows, today24h } = analysis;
  const inspected = today24h[selectedHourIdx] ?? nowEval;

  const inspectedWeather = getWeatherInfo(
    inspected.point.weatherCode,
    inspected.point.hour >= 6 && inspected.point.hour <= 19,
  );
  const inspectedPm25 = AIR_GRADE_META[getPm25Grade(inspected.point.pm25)];
  const inspectedOzone = AIR_GRADE_META[getOzoneGrade(inspected.point.ozonePpm)];

  return (
    <div className="space-y-5">
      {/* Header */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1F2937] flex items-center gap-2">
          <span className="w-10 h-10 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
            <Activity size={22} />
          </span>
          <span>호흡기 안심 운동 가이드</span>
        </h1>
        <p className="text-sm text-gray-500 mt-1">
          숨을 깊게 들이쉬어도 편안한 러닝·산책 시간대를 오늘부터 모레까지 찾아드려요.
        </p>
      </div>

      {/* Intensity & Sensitive Group Controls */}
      <section className="dajeong-card rounded-3xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="text-xs font-extrabold text-gray-500">운동 강도 선택</div>
          <div className="inline-flex rounded-2xl bg-[#FFFBF5] border border-[#EFE5D8] p-1">
            <button
              type="button"
              onClick={() => setIntensity('light')}
              className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-1.5 transition cursor-pointer ${
                intensity === 'light'
                  ? 'bg-emerald-500 text-white shadow-xs'
                  : 'text-gray-600 hover:bg-white'
              }`}
            >
              <Footprints size={15} />
              <span>가벼운 산책</span>
            </button>
            <button
              type="button"
              onClick={() => setIntensity('intense')}
              className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-1.5 transition cursor-pointer ${
                intensity === 'intense'
                  ? 'bg-amber-500 text-white shadow-xs'
                  : 'text-gray-600 hover:bg-white'
              }`}
            >
              <HeartPulse size={15} />
              <span>러닝·축구 등 고강도</span>
            </button>
          </div>
        </div>

        {/* Sensitive Group Switch */}
        <button
          type="button"
          role="switch"
          aria-checked={sensitive}
          onClick={() => setSensitive((prev) => !prev)}
          className={`px-4 py-3 rounded-2xl border flex items-center justify-between sm:justify-start gap-3 transition cursor-pointer ${
            sensitive
              ? 'bg-rose-50 border-rose-300 text-rose-900 shadow-xs'
              : 'bg-[#FFFBF5] border-[#EFE5D8] text-gray-700 hover:border-amber-300'
          }`}
        >
          <div className="flex items-center gap-2 text-left">
            <ShieldAlert
              size={18}
              className={sensitive ? 'text-rose-600' : 'text-gray-400'}
            />
            <div>
              <div className="text-xs sm:text-sm font-extrabold">
                호흡기 민감군 모드
              </div>
              <div className="text-[11px] text-gray-500">
                천식 · 비염 · 어린이 더 깐깐하게 확인
              </div>
            </div>
          </div>
          <span
            className={`w-11 h-6 rounded-full p-0.5 transition flex items-center shrink-0 ${
              sensitive ? 'bg-rose-500 justify-end' : 'bg-gray-300 justify-start'
            }`}
          >
            <span className="w-5 h-5 rounded-full bg-white shadow-xs" />
          </span>
        </button>
      </section>

      {/* Large Traffic Light Card for Right Now */}
      <section
        className={`rounded-3xl border bg-gradient-to-br p-6 shadow-xs space-y-4 ${SURFACE_BY_TONE[nowEval.tone]}`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-extrabold text-gray-600 bg-white/85 px-3 py-1 rounded-full">
            지금 바로 야외 운동 어때요?
          </span>
          <ToneBadge
            tone={nowEval.tone}
            label={`${nowEval.label} · 안전 ${nowEval.score}점`}
            size="md"
          />
        </div>

        <div className="flex items-start gap-4">
          <div className="w-14 h-14 rounded-2xl bg-white/95 flex items-center justify-center shrink-0 shadow-xs">
            <ToneIcon tone={nowEval.tone} size={32} />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#1F2937]">
              {nowEval.label}
            </h2>
            <p className="text-sm sm:text-base font-bold text-gray-800 leading-relaxed">
              {nowEval.reason}
            </p>
            {nowEval.tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {nowEval.tags.map((tag) => (
                  <span
                    key={tag}
                    className="px-2.5 py-0.5 rounded-full bg-white/80 border border-white text-xs font-bold text-gray-700"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
          <div className="rounded-2xl bg-white/85 px-3.5 py-2.5">
            <div className="text-[11px] font-semibold text-gray-500">체감 온도</div>
            <div className="text-sm font-extrabold text-[#1F2937] mt-0.5">
              {Math.round(nowEval.point.feelsLike)}°
            </div>
          </div>
          <div className="rounded-2xl bg-white/85 px-3.5 py-2.5">
            <div className="text-[11px] font-semibold text-gray-500">초미세먼지</div>
            <div className="text-sm font-extrabold text-[#1F2937] mt-0.5 flex items-center gap-1">
              <ToneIcon
                tone={AIR_GRADE_META[getPm25Grade(nowEval.point.pm25)].tone}
                size={14}
              />
              {AIR_GRADE_META[getPm25Grade(nowEval.point.pm25)].label}
            </div>
          </div>
          <div className="rounded-2xl bg-white/85 px-3.5 py-2.5">
            <div className="text-[11px] font-semibold text-gray-500">오존</div>
            <div className="text-sm font-extrabold text-[#1F2937] mt-0.5 flex items-center gap-1">
              <ToneIcon
                tone={AIR_GRADE_META[getOzoneGrade(nowEval.point.ozonePpm)].tone}
                size={14}
              />
              {AIR_GRADE_META[getOzoneGrade(nowEval.point.ozonePpm)].label}
            </div>
          </div>
          <div className="rounded-2xl bg-white/85 px-3.5 py-2.5">
            <div className="text-[11px] font-semibold text-gray-500">비 올 확률</div>
            <div className="text-sm font-extrabold text-[#1F2937] mt-0.5">
              {nowEval.point.precipitationProbability}%
            </div>
          </div>
        </div>
      </section>

      {/* TOP 3 Best Exercise Windows (Today ~ Day After Tomorrow) */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <Award size={20} className="text-amber-500" />
          <h2 className="text-lg sm:text-xl font-extrabold text-[#1F2937]">
            오늘~모레 숨쉬기 편한 베스트 운동 시간 TOP 3
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {topWindows.map((win, idx) => {
            const medalColors = [
              'bg-amber-400 text-white',
              'bg-emerald-500 text-white',
              'bg-sky-500 text-white',
            ];
            return (
              <div
                key={win.point.time}
                className="dajeong-card rounded-3xl p-5 flex flex-col justify-between gap-3"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`px-2.5 py-1 rounded-full text-xs font-extrabold ${
                        medalColors[idx] ?? 'bg-gray-200 text-gray-800'
                      }`}
                    >
                      TOP {idx + 1}
                    </span>
                    <ToneBadge tone={win.tone} label={win.label} />
                  </div>

                  <div>
                    <div className="text-lg sm:text-xl font-extrabold text-[#1F2937]">
                      {formatDayOffsetLabel(win.point.dayOffset)}{' '}
                      {formatKoreanHour(win.point.hour)}
                    </div>
                    <div className="text-xs font-semibold text-gray-500 mt-0.5">
                      체감 {Math.round(win.point.feelsLike)}° · 습도 {win.point.humidity}%
                    </div>
                  </div>

                  <p className="text-xs sm:text-sm text-gray-700 font-medium leading-relaxed">
                    {win.reason}
                  </p>
                </div>

                <div className="pt-2.5 border-t border-[#F4ECE1] flex items-center gap-1.5 text-xs font-bold text-emerald-700">
                  <Sparkles size={14} />
                  <span>호흡기 안전도 {win.score}점</span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Today 24-Hour Safety Color Blocks */}
      <section className="dajeong-card rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base sm:text-lg font-extrabold text-[#1F2937]">
              앞으로 24시간 안전 타임라인
            </h3>
            <p className="text-xs text-gray-500 mt-0.5">
              각 시간 블록을 누르면 기온, 공기 상태, 추천 이유를 바로 확인할 수 있어요.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-gray-600">
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-sm bg-emerald-400" /> 매우 쾌적
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-sm bg-sky-400" /> 무난함
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-sm bg-amber-400" /> 주의 필요
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-sm bg-rose-400" /> 실내 권장
            </span>
          </div>
        </div>

        <div className="grid grid-cols-6 sm:grid-cols-8 md:grid-cols-12 gap-2">
          {today24h.map((item, idx) => {
            const active = idx === selectedHourIdx;
            return (
              <button
                key={item.point.time}
                type="button"
                onClick={() => setSelectedHourIdx(idx)}
                className={`rounded-2xl py-2.5 px-1.5 flex flex-col items-center justify-center gap-1 transition cursor-pointer ${
                  BLOCK_COLOR[item.tone]
                } ${
                  active
                    ? 'ring-3 ring-offset-2 ring-[#1F2937] scale-[1.03] shadow-sm'
                    : 'opacity-85 hover:opacity-100'
                }`}
              >
                <span className="text-[11px] font-extrabold leading-none">
                  {idx === 0 ? '지금' : `${item.point.hour}시`}
                </span>
                <span className="text-xs font-bold leading-none">
                  {Math.round(item.point.feelsLike)}°
                </span>
              </button>
            );
          })}
        </div>

        {/* Selected Hour Detailed Explanation */}
        <div className="rounded-2xl bg-[#FFFBF5] border border-[#EFE5D8] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-2xl bg-white border border-[#EFE5D8] flex items-center justify-center shrink-0">
              <WeatherGlyph kind={inspectedWeather.icon} size={26} />
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-extrabold text-sm sm:text-base text-[#1F2937]">
                  {formatDayOffsetLabel(inspected.point.dayOffset)}{' '}
                  {formatKoreanHour(inspected.point.hour)}
                </span>
                <ToneBadge tone={inspected.tone} label={inspected.label} />
              </div>
              <p className="text-sm text-gray-700 font-medium">{inspected.reason}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0 text-xs font-bold">
            <span className="px-3 py-1.5 rounded-xl bg-white border border-[#EFE5D8] text-[#1F2937]">
              체감 {Math.round(inspected.point.feelsLike)}°
            </span>
            <span
              className={`px-3 py-1.5 rounded-xl border ${inspectedPm25.badgeBg} ${inspectedPm25.badgeBorder} ${inspectedPm25.badgeText}`}
            >
              초미세먼지 {inspectedPm25.label}
            </span>
            <span
              className={`px-3 py-1.5 rounded-xl border ${inspectedOzone.badgeBg} ${inspectedOzone.badgeBorder} ${inspectedOzone.badgeText}`}
            >
              오존 {inspectedOzone.label}
            </span>
          </div>
        </div>
      </section>
    </div>
  );
}
