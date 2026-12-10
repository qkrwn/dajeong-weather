import {
  CheckCircle2,
  Clock,
  Home,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Wind,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { HomeStructure, StatusTone, WeatherDataset } from '../types/weather';
import {
  AIR_GRADE_META,
  analyzeVentilation,
  formatKoreanHour,
  getPm10Grade,
  getPm25Grade,
} from '../utils/atmospheric';
import { ToneBadge, ToneIcon } from './Layout';

interface VentilationViewProps {
  dataset: WeatherDataset;
}

const TONE_SURFACE: Record<StatusTone, string> = {
  good: 'from-emerald-50 to-teal-50/60 border-emerald-200',
  moderate: 'from-sky-50 to-cyan-50/60 border-sky-200',
  caution: 'from-amber-50 to-orange-50/70 border-amber-300',
  bad: 'from-rose-50 to-orange-50/50 border-rose-200',
};

const BAR_COLOR: Record<StatusTone, string> = {
  good: 'bg-emerald-400',
  moderate: 'bg-sky-400',
  caution: 'bg-amber-400',
  bad: 'bg-rose-400',
};

export default function VentilationView({ dataset }: VentilationViewProps) {
  const [structure, setStructure] = useState<HomeStructure>('cross');
  const analysis = analyzeVentilation(dataset, structure);

  const [selectedHourIdx, setSelectedHourIdx] = useState(0);
  const [targetMinutes, setTargetMinutes] = useState(analysis.nowMinutes);
  const [secondsLeft, setSecondsLeft] = useState(analysis.nowMinutes * 60);
  const [isRunning, setIsRunning] = useState(false);
  const [isFinished, setIsFinished] = useState(false);

  // Sync recommended timer duration when weather/structure changes while idle
  useEffect(() => {
    if (!isRunning) {
      setTargetMinutes(analysis.nowMinutes);
      setSecondsLeft(analysis.nowMinutes * 60);
      setIsFinished(false);
    }
  }, [analysis.nowMinutes, dataset.scenario, dataset.location.id]);

  // Countdown tick
  useEffect(() => {
    if (!isRunning) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setIsRunning(false);
          setIsFinished(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [isRunning]);

  const handleAdjustMinutes = (delta: number) => {
    const next = Math.max(5, Math.min(30, targetMinutes + delta));
    setTargetMinutes(next);
    setSecondsLeft(next * 60);
    setIsRunning(false);
    setIsFinished(false);
  };

  const handleResetTimer = () => {
    setIsRunning(false);
    setIsFinished(false);
    setSecondsLeft(targetMinutes * 60);
  };

  const minsDisplay = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secsDisplay = String(secondsLeft % 60).padStart(2, '0');
  const totalSec = Math.max(1, targetMinutes * 60);
  const progress = Math.max(0, Math.min(1, secondsLeft / totalSec));
  const ringRadius = 58;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const dashOffset = ringCircumference * (1 - progress);

  const inspected = analysis.hourlyScores[selectedHourIdx] ?? analysis.hourlyScores[0];

  return (
    <div className="space-y-5">
      {/* Page Title */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1F2937] flex items-center gap-2">
            <span className="w-10 h-10 rounded-2xl bg-sky-100 text-sky-700 flex items-center justify-center">
              <Wind size={22} />
            </span>
            <span>환기 골든타임 알리미</span>
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            바깥 공기와 바람 세기를 살펴 창문 열기 가장 좋은 때를 알려드려요.
          </p>
        </div>

        {/* Home Structure One-Click Toggle */}
        <div
          role="group"
          aria-label="집 구조 선택"
          className="inline-flex rounded-2xl bg-white border border-[#EFE5D8] p-1 shadow-xs"
        >
          {(
            [
              { id: 'cross', label: '맞통풍 아파트' },
              { id: 'single', label: '창문 하나 원룸' },
            ] as const
          ).map((opt) => {
            const active = structure === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setStructure(opt.id)}
                className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold transition cursor-pointer flex items-center gap-1.5 ${
                  active
                    ? 'bg-sky-500 text-white shadow-xs'
                    : 'text-gray-600 hover:bg-sky-50'
                }`}
              >
                <Home size={14} />
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Traffic Light + Timer Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Current Status Traffic Light + Best Window */}
        <div className="lg:col-span-7 space-y-4">
          <section
            className={`rounded-3xl border bg-gradient-to-br p-6 shadow-xs space-y-4 ${TONE_SURFACE[analysis.statusTone]}`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <ToneBadge
                tone={analysis.statusTone}
                label={`현재 환기 점수 ${analysis.nowScore}점`}
                size="md"
              />
              <span className="text-xs font-bold text-gray-600 bg-white/80 px-3 py-1 rounded-full border border-white">
                {structure === 'cross' ? '맞통풍 기준' : '단면 창문 기준'} · 권장{' '}
                {analysis.nowMinutes}분
              </span>
            </div>

            <div className="flex items-start gap-3">
              <div className="w-12 h-12 rounded-2xl bg-white/90 flex items-center justify-center shrink-0 shadow-xs">
                <ToneIcon tone={analysis.statusTone} size={28} />
              </div>
              <div>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-[#1F2937]">
                  {analysis.statusTitle}
                </h2>
                <p className="text-sm sm:text-base text-gray-700 font-medium mt-1.5 leading-relaxed">
                  {analysis.statusSubtitle}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-2">
              <div className="rounded-2xl bg-white/85 px-3.5 py-2.5 border border-white">
                <div className="text-xs text-gray-500 font-semibold">초미세먼지</div>
                <div className="mt-1 flex items-center gap-1.5 font-bold text-sm text-[#1F2937]">
                  <ToneIcon
                    tone={AIR_GRADE_META[getPm25Grade(dataset.current.pm25)].tone}
                    size={15}
                  />
                  <span>{AIR_GRADE_META[getPm25Grade(dataset.current.pm25)].label}</span>
                </div>
              </div>
              <div className="rounded-2xl bg-white/85 px-3.5 py-2.5 border border-white">
                <div className="text-xs text-gray-500 font-semibold">미세먼지</div>
                <div className="mt-1 flex items-center gap-1.5 font-bold text-sm text-[#1F2937]">
                  <ToneIcon
                    tone={AIR_GRADE_META[getPm10Grade(dataset.current.pm10)].tone}
                    size={15}
                  />
                  <span>{AIR_GRADE_META[getPm10Grade(dataset.current.pm10)].label}</span>
                </div>
              </div>
              <div className="rounded-2xl bg-white/85 px-3.5 py-2.5 border border-white col-span-2 sm:col-span-1">
                <div className="text-xs text-gray-500 font-semibold">바깥 습도</div>
                <div className="mt-1 font-bold text-sm text-[#1F2937]">
                  {dataset.current.humidity}% · {Math.round(dataset.current.temperature)}°
                </div>
              </div>
            </div>
          </section>

          {/* Best Window Highlight Card */}
          <section className="dajeong-card rounded-3xl p-5 flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center shrink-0">
              <Sparkles size={22} />
            </div>
            <div className="space-y-1">
              <div className="text-xs font-extrabold text-amber-700">
                오늘의 베스트 환기 골든타임
              </div>
              <div className="text-lg sm:text-xl font-extrabold text-[#1F2937]">
                {analysis.bestWindowLabel}
              </div>
              <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
                {structure === 'cross'
                  ? '마주 보는 창문을 함께 열면 공기가 빠르게 순환해 짧은 시간에도 쾌적해져요.'
                  : '창문이 하나라면 방문을 열어두고 선풍기를 창밖 방향으로 틀면 환기가 빨라져요.'}
              </p>
            </div>
          </section>
        </div>

        {/* Right: Interactive Countdown Timer */}
        <section className="lg:col-span-5 dajeong-card rounded-3xl p-6 flex flex-col items-center justify-between gap-4">
          <div className="w-full flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Clock size={18} className="text-sky-600" />
              <h3 className="font-extrabold text-base text-[#1F2937]">
                환기 카운트다운 타이머
              </h3>
            </div>
            <span className="text-xs font-bold text-sky-700 bg-sky-50 px-2.5 py-1 rounded-full">
              자동 추천 {analysis.nowMinutes}분
            </span>
          </div>

          {/* Circular Progress SVG */}
          <div
            className={`relative w-40 h-40 flex items-center justify-center ${
              isFinished ? 'animate-gentle-pulse' : ''
            }`}
          >
            <svg viewBox="0 0 140 140" className="w-full h-full -rotate-90">
              <circle
                cx="70"
                cy="70"
                r={ringRadius}
                fill="none"
                stroke="#F3EAE0"
                strokeWidth="11"
              />
              <circle
                cx="70"
                cy="70"
                r={ringRadius}
                fill="none"
                stroke={isFinished ? '#10B981' : isRunning ? '#0EA5E9' : '#F59E0B'}
                strokeWidth="11"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={dashOffset}
                className="transition-all duration-500"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span
                data-testid="vent-timer-display"
                className="text-3xl font-extrabold tracking-tight text-[#1F2937] tabular-nums"
              >
                {minsDisplay}:{secsDisplay}
              </span>
              <span className="text-xs font-semibold text-gray-500 mt-1">
                {isFinished
                  ? '환기 완료!'
                  : isRunning
                    ? '상쾌하게 환기 중...'
                    : '시작 버튼을 눌러보세요'}
              </span>
            </div>
          </div>

          {isFinished && (
            <div className="w-full rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-3 flex items-center gap-2.5 text-emerald-900 text-xs sm:text-sm font-bold">
              <CheckCircle2 size={20} className="text-emerald-600 shrink-0" />
              <span>환기가 끝났어요! 이제 창문을 닫아주세요.</span>
            </div>
          )}

          {/* Minute Adjuster */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleAdjustMinutes(-5)}
              disabled={isRunning || targetMinutes <= 5}
              className="px-3 py-1.5 rounded-xl bg-[#FFFBF5] border border-[#EFE5D8] hover:border-amber-300 disabled:opacity-40 text-xs font-bold text-gray-700 flex items-center gap-1 cursor-pointer"
            >
              <Minus size={13} /> 5분
            </button>
            <span className="text-xs font-bold text-gray-600 px-2">
              설정 {targetMinutes}분
            </span>
            <button
              type="button"
              onClick={() => handleAdjustMinutes(5)}
              disabled={isRunning || targetMinutes >= 30}
              className="px-3 py-1.5 rounded-xl bg-[#FFFBF5] border border-[#EFE5D8] hover:border-amber-300 disabled:opacity-40 text-xs font-bold text-gray-700 flex items-center gap-1 cursor-pointer"
            >
              <Plus size={13} /> 5분
            </button>
          </div>

          {/* Action Buttons */}
          <div className="w-full flex items-center gap-2.5">
            <button
              type="button"
              data-testid="vent-timer-toggle"
              onClick={() => {
                if (isFinished || secondsLeft === 0) {
                  setSecondsLeft(targetMinutes * 60);
                  setIsFinished(false);
                  setIsRunning(true);
                } else {
                  setIsRunning((prev) => !prev);
                }
              }}
              className={`flex-1 py-3 rounded-2xl font-extrabold text-sm flex items-center justify-center gap-2 transition cursor-pointer shadow-xs ${
                isRunning
                  ? 'bg-amber-500 hover:bg-amber-600 text-white'
                  : 'bg-sky-500 hover:bg-sky-600 text-white'
              }`}
            >
              {isRunning ? <Pause size={17} /> : <Play size={17} />}
              <span>{isRunning ? '잠시 멈춤' : '타이머 시작'}</span>
            </button>

            <button
              type="button"
              onClick={handleResetTimer}
              aria-label="타이머 초기화"
              className="px-4 py-3 rounded-2xl bg-[#FFFBF5] border border-[#EFE5D8] hover:border-gray-300 text-gray-700 font-bold text-sm flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw size={16} />
              <span>초기화</span>
            </button>
          </div>
        </section>
      </div>

      {/* 24-Hour Ventilation Color Bar */}
      <section className="dajeong-card rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base sm:text-lg font-extrabold text-[#1F2937]">
              앞으로 24시간 환기 추천도
            </h3>
            <p className="text-xs text-gray-500 mt-0.5">
              막대를 누르면 그 시각의 공기 상태와 추천 환기 시간을 볼 수 있어요.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-gray-600">
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" /> 아주 좋음
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-sky-400" /> 무난함
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-400" /> 짧게만
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-400" /> 닫아두기
            </span>
          </div>
        </div>

        <div className="overflow-x-auto pb-2 dajeong-scroll">
          <div className="min-w-[620px] grid grid-cols-24 gap-1.5 items-end h-40 pt-4 px-1">
            {analysis.hourlyScores.map((item, idx) => {
              const selected = idx === selectedHourIdx;
              const barHeight = Math.max(16, item.score);
              return (
                <button
                  key={item.point.time}
                  type="button"
                  onClick={() => setSelectedHourIdx(idx)}
                  className="flex flex-col items-center justify-end gap-1.5 h-full group cursor-pointer"
                >
                  <span
                    className={`text-[10px] font-bold transition ${
                      selected ? 'text-[#1F2937] scale-110' : 'text-gray-400 group-hover:text-gray-700'
                    }`}
                  >
                    {item.score}
                  </span>
                  <div className="w-full flex-1 flex items-end justify-center">
                    <div
                      style={{ height: `${barHeight}%` }}
                      className={`w-full max-w-[18px] rounded-t-lg transition-all ${BAR_COLOR[item.tone]} ${
                        selected
                          ? 'ring-2 ring-offset-2 ring-amber-500 opacity-100'
                          : 'opacity-80 group-hover:opacity-100'
                      }`}
                    />
                  </div>
                  <span
                    className={`text-[10px] font-bold ${
                      selected ? 'text-amber-700' : 'text-gray-500'
                    }`}
                  >
                    {idx === 0 ? '지금' : `${item.point.hour}시`}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Hour Detail Panel */}
        {inspected && (
          <div className="rounded-2xl bg-[#FFFBF5] border border-[#EFE5D8] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-extrabold text-sm text-[#1F2937]">
                  {inspected.point.dayOffset >= 1 ? '내일 ' : '오늘 '}
                  {formatKoreanHour(inspected.point.hour)}
                </span>
                <ToneBadge tone={inspected.tone} label={`${inspected.label} (${inspected.score}점)`} />
              </div>
              <p className="text-sm text-gray-700 font-medium">{inspected.reason}</p>
            </div>
            <div className="text-xs sm:text-sm font-bold text-sky-800 bg-sky-50 border border-sky-200 px-3.5 py-2 rounded-xl shrink-0">
              추천 환기 약 {inspected.recommendedMinutes}분 · {Math.round(inspected.point.temperature)}°
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
