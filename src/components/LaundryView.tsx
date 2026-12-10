import {
  CloudRain,
  Compass,
  Droplets,
  Home,
  Shirt,
  Sparkles,
  Sun,
} from 'lucide-react';
import { useState } from 'react';
import type {
  DryDirection,
  DryLocation,
  LaundryType,
  WeatherDataset,
} from '../types/weather';
import { analyzeLaundry, formatKoreanHour } from '../utils/atmospheric';
import { ToneBadge } from './Layout';

interface LaundryViewProps {
  dataset: WeatherDataset;
}

export default function LaundryView({ dataset }: LaundryViewProps) {
  const [location, setLocation] = useState<DryLocation>('outdoor');
  const [direction, setDirection] = useState<DryDirection>('south');
  const [laundryType, setLaundryType] = useState<LaundryType>('normal');

  const analysis = analyzeLaundry(dataset, location, direction, laundryType);

  // Build custom smooth SVG curve points for next 16 hours
  const chartHours = analysis.hourlyRates.slice(0, 16);
  const svgW = 640;
  const svgH = 210;
  const padX = 32;
  const padTop = 34;
  const padBottom = 38;
  const plotW = svgW - padX * 2;
  const plotH = svgH - padTop - padBottom;

  const points = chartHours.map((item, idx) => {
    const x =
      padX + (chartHours.length > 1 ? (idx / (chartHours.length - 1)) * plotW : plotW / 2);
    const y = padTop + plotH - (item.speedScore / 100) * plotH;
    return { x, y, item, idx };
  });

  // Smooth cubic bezier path
  const linePath = points.reduce((acc, pt, i, arr) => {
    if (i === 0) return `M ${pt.x} ${pt.y}`;
    const prev = arr[i - 1];
    const cpX = (prev.x + pt.x) / 2;
    return `${acc} C ${cpX} ${prev.y}, ${cpX} ${pt.y}, ${pt.x} ${pt.y}`;
  }, '');

  const areaPath =
    points.length > 0
      ? `${linePath} L ${points[points.length - 1].x} ${padTop + plotH} L ${points[0].x} ${padTop + plotH} Z`
      : '';

  const collectMarkerPt =
    points[Math.min(analysis.collectHourIndex, Math.max(0, points.length - 1))];

  const scoreRingR = 46;
  const scoreRingC = 2 * Math.PI * scoreRingR;
  const scoreDashOffset = scoreRingC * (1 - analysis.fluffScore / 100);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1F2937] flex items-center gap-2">
          <span className="w-10 h-10 rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center">
            <Droplets size={22} />
          </span>
          <span>빨래 건조 &amp; 뽀송 지수</span>
        </h1>
        <p className="text-sm text-gray-500 mt-1">
          햇볕과 바람, 습기를 함께 살펴 빨래가 언제 뽀송하게 마를지 알려드려요.
        </p>
      </div>

      {/* Rain Warning Banner */}
      {analysis.rainWarning && (
        <div
          role="alert"
          className="rounded-3xl bg-sky-50 border-2 border-sky-300 px-5 py-4 flex items-start gap-3 text-sky-950 shadow-xs"
        >
          <span className="w-10 h-10 rounded-2xl bg-sky-500 text-white flex items-center justify-center shrink-0">
            <CloudRain size={20} />
          </span>
          <div>
            <div className="text-xs font-extrabold text-sky-700">비 소식 미리 알림</div>
            <p className="text-sm sm:text-base font-extrabold mt-0.5">
              {analysis.rainWarning}
            </p>
          </div>
        </div>
      )}

      {/* Hero Fluffiness Score + Completion Time Card */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-5 dajeong-card rounded-3xl p-6 flex items-center gap-5">
          <div className="relative w-28 h-28 shrink-0 flex items-center justify-center">
            <svg viewBox="0 0 116 116" className="w-full h-full -rotate-90">
              <circle
                cx="58"
                cy="58"
                r={scoreRingR}
                fill="none"
                stroke="#F3EAE0"
                strokeWidth="10"
              />
              <circle
                cx="58"
                cy="58"
                r={scoreRingR}
                fill="none"
                stroke={
                  analysis.tone === 'good'
                    ? '#10B981'
                    : analysis.tone === 'moderate'
                      ? '#0EA5E9'
                      : analysis.tone === 'caution'
                        ? '#F59E0B'
                        : '#F43F5E'
                }
                strokeWidth="10"
                strokeLinecap="round"
                strokeDasharray={scoreRingC}
                strokeDashoffset={scoreDashOffset}
                className="transition-all duration-500"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-2xl font-extrabold text-[#1F2937]">
                {analysis.fluffScore}점
              </span>
              <span className="text-[11px] font-bold text-gray-500">뽀송 지수</span>
            </div>
          </div>

          <div className="space-y-2 min-w-0">
            <ToneBadge
              tone={analysis.tone}
              label={
                analysis.fluffScore >= 75
                  ? '빨래 대만족'
                  : analysis.fluffScore >= 52
                    ? '무난해요'
                    : analysis.fluffScore >= 35
                      ? '천천히 말라요'
                      : '실내 추천'
              }
              size="md"
            />
            <p className="text-sm sm:text-base font-extrabold text-[#1F2937] leading-snug">
              {analysis.verdict}
            </p>
          </div>
        </section>

        {/* Estimated Completion Time Result */}
        <section className="lg:col-span-7 rounded-3xl bg-gradient-to-br from-amber-50 via-[#FFF9EE] to-orange-50/70 border border-amber-200 p-6 flex flex-col justify-between gap-4 shadow-xs">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-amber-800 bg-amber-200/60 px-3 py-1 rounded-full">
              <Sun size={14} />
              <span>지금 바로 빨래를 널면</span>
            </div>
            <div className="mt-3 text-2xl sm:text-3xl font-extrabold text-[#1F2937]">
              {analysis.estimatedMinutes !== null
                ? `예상 완료 시각: ${analysis.finishTimeText}`
                : '자연 건조만으로는 꽤 오래 걸려요'}
            </div>
            <div className="mt-1 text-sm sm:text-base font-bold text-amber-800">
              {analysis.estimatedMinutes !== null
                ? `(${analysis.durationText})`
                : analysis.finishTimeText}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-amber-200/70 text-xs sm:text-sm">
            <div className="flex items-start gap-2 text-gray-700 font-medium">
              <Sparkles size={16} className="text-amber-600 shrink-0 mt-0.5" />
              <span>{analysis.bestStartLabel}</span>
            </div>
            <div className="flex items-start gap-2 text-gray-700 font-medium">
              <Compass size={16} className="text-emerald-600 shrink-0 mt-0.5" />
              <span>{analysis.directionTip}</span>
            </div>
          </div>
        </section>
      </div>

      {/* Condition Selectors (Location / Direction / Thickness) */}
      <section className="dajeong-card rounded-3xl p-5 grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Drying Location */}
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-extrabold text-gray-600">
            <Home size={14} className="text-amber-500" />
            <span>어디에 너시나요?</span>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                { id: 'outdoor', label: '야외·옥상' },
                { id: 'veranda', label: '베란다' },
                { id: 'indoor', label: '실내 건조' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setLocation(opt.id)}
                className={`py-2.5 px-2 rounded-2xl text-xs font-bold border transition cursor-pointer ${
                  location === opt.id
                    ? 'bg-amber-500 text-white border-amber-500 shadow-xs'
                    : 'bg-[#FFFBF5] text-gray-700 border-[#EFE5D8] hover:border-amber-300'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Orientation */}
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-extrabold text-gray-600">
            <Compass size={14} className="text-sky-500" />
            <span>창문·빨래 방향</span>
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {(
              [
                { id: 'south', label: '남향' },
                { id: 'east', label: '동향' },
                { id: 'west', label: '서향' },
                { id: 'north', label: '북향' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setDirection(opt.id)}
                className={`py-2.5 px-2 rounded-2xl text-xs font-bold border transition cursor-pointer ${
                  direction === opt.id
                    ? 'bg-sky-500 text-white border-sky-500 shadow-xs'
                    : 'bg-[#FFFBF5] text-gray-700 border-[#EFE5D8] hover:border-sky-300'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Laundry Type */}
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-extrabold text-gray-600">
            <Shirt size={14} className="text-emerald-600" />
            <span>빨래 두께</span>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                { id: 'thin', label: '얇은 옷·수건' },
                { id: 'normal', label: '일반 빨래' },
                { id: 'thick', label: '이불·청바지' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setLaundryType(opt.id)}
                className={`py-2.5 px-2 rounded-2xl text-xs font-bold border transition cursor-pointer ${
                  laundryType === opt.id
                    ? 'bg-emerald-500 text-white border-emerald-500 shadow-xs'
                    : 'bg-[#FFFBF5] text-gray-700 border-[#EFE5D8] hover:border-emerald-300'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Smooth SVG Drying Speed Curve + Collection Marker */}
      <section className="dajeong-card rounded-3xl p-5 sm:p-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base sm:text-lg font-extrabold text-[#1F2937]">
              시간대별 빨래 마름 속도
            </h3>
            <p className="text-xs text-gray-500 mt-0.5">
              곡선이 높을수록 햇볕과 바람이 도와 빨리 뽀송해지는 시간이에요.
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs font-semibold text-gray-600">
            <span className="inline-flex items-center gap-1 text-emerald-700">
              🧺 수거 권장 시각
            </span>
            <span className="inline-flex items-center gap-1 text-sky-700">
              💧 비 올 수 있음
            </span>
          </div>
        </div>

        <div className="overflow-x-auto dajeong-scroll pb-1">
          <svg
            viewBox={`0 0 ${svgW} ${svgH}`}
            className="w-full min-w-[540px] h-auto"
            role="img"
            aria-label="시간대별 빨래 마름 속도 그래프"
          >
            <defs>
              <linearGradient id="laundryAreaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#F59E0B" stopOpacity="0.35" />
                <stop offset="100%" stopColor="#F59E0B" stopOpacity="0.03" />
              </linearGradient>
            </defs>

            {/* Horizontal subtle guides */}
            {[25, 50, 75].map((pct) => {
              const y = padTop + plotH - (pct / 100) * plotH;
              return (
                <line
                  key={pct}
                  x1={padX}
                  y1={y}
                  x2={svgW - padX}
                  y2={y}
                  stroke="#F3EAE0"
                  strokeDasharray="4 4"
                />
              );
            })}

            {/* Area & Curve */}
            {areaPath && <path d={areaPath} fill="url(#laundryAreaGrad)" />}
            {linePath && (
              <path
                d={linePath}
                fill="none"
                stroke="#F59E0B"
                strokeWidth="3.5"
                strokeLinecap="round"
              />
            )}

            {/* Recommended Collection Marker */}
            {collectMarkerPt && analysis.estimatedMinutes !== null && (
              <g>
                <line
                  x1={collectMarkerPt.x}
                  y1={padTop - 8}
                  x2={collectMarkerPt.x}
                  y2={padTop + plotH}
                  stroke="#10B981"
                  strokeWidth="2"
                  strokeDasharray="4 4"
                />
                <rect
                  x={Math.min(svgW - 118, Math.max(8, collectMarkerPt.x - 52))}
                  y={4}
                  width="104"
                  height="22"
                  rx="11"
                  fill="#10B981"
                />
                <text
                  x={Math.min(svgW - 66, Math.max(60, collectMarkerPt.x))}
                  y={19}
                  textAnchor="middle"
                  fill="#ffffff"
                  fontSize="11"
                  fontWeight="700"
                >
                  🧺 수거 추천
                </text>
              </g>
            )}

            {/* Data Dots + Hour Labels */}
            {points.map((pt) => (
              <g key={pt.item.point.time}>
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={pt.idx === analysis.collectHourIndex ? 5.5 : 3.5}
                  fill={pt.item.rainRisk ? '#0EA5E9' : '#F59E0B'}
                  stroke="#ffffff"
                  strokeWidth="2"
                />
                {pt.item.rainRisk && (
                  <text
                    x={pt.x}
                    y={Math.max(padTop + 10, pt.y - 10)}
                    textAnchor="middle"
                    fontSize="11"
                  >
                    💧
                  </text>
                )}
                {pt.idx % 2 === 0 && (
                  <text
                    x={pt.x}
                    y={svgH - 12}
                    textAnchor="middle"
                    fill="#6B7280"
                    fontSize="11"
                    fontWeight="600"
                  >
                    {pt.idx === 0 ? '지금' : formatKoreanHour(pt.item.point.hour)}
                  </text>
                )}
              </g>
            ))}
          </svg>
        </div>
      </section>
    </div>
  );
}
