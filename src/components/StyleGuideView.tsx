import {
  Check,
  Flame,
  Shirt,
  Snowflake,
  Sparkles,
  Sun,
  Thermometer,
} from 'lucide-react';
import { useState } from 'react';
import type { TempSensitivity, WeatherDataset } from '../types/weather';
import { analyzeStyle } from '../utils/atmospheric';

interface StyleGuideViewProps {
  dataset: WeatherDataset;
}

export default function StyleGuideView({ dataset }: StyleGuideViewProps) {
  const [sensitivity, setSensitivity] = useState<TempSensitivity>('normal');
  const [checkedIds, setCheckedIds] = useState<Record<string, boolean>>({});

  const analysis = analyzeStyle(dataset, sensitivity);

  const toggleAccessory = (id: string) => {
    setCheckedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const periodColors = {
    morning: 'from-sky-50 to-amber-50/40 border-sky-200/80',
    day: 'from-amber-50 to-orange-50/60 border-amber-200/90',
    evening: 'from-orange-50/70 to-amber-50/40 border-orange-200/80',
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1F2937] flex items-center gap-2">
          <span className="w-10 h-10 rounded-2xl bg-orange-100 text-orange-600 flex items-center justify-center">
            <Shirt size={22} />
          </span>
          <span>온도 깔맞춤 스타일 가이드</span>
        </h1>
        <p className="text-sm text-gray-500 mt-1">
          내 체질과 아침·낮·저녁 기온 흐름에 딱 맞는 옷차림과 외출 소품을 골라드려요.
        </p>
      </div>

      {/* 3-Way Body Temperature Sensitivity Switch */}
      <section className="dajeong-card rounded-3xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-extrabold text-sm sm:text-base text-[#1F2937]">
            <Thermometer size={18} className="text-amber-500" />
            <span>평소 추위나 더위를 어느 정도 타시나요?</span>
          </div>
          <span className="text-xs text-gray-500 font-semibold">
            선택하면 옷차림 두께가 바로 맞춰져요
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {(
            [
              {
                id: 'cold',
                label: '추위를 많이 타요',
                desc: '한 겹 더 따뜻하게 추천해요',
                icon: Snowflake,
                activeClass: 'bg-sky-500 text-white border-sky-500',
              },
              {
                id: 'normal',
                label: '보통이에요',
                desc: '오늘 체감온도 그대로 맞춰요',
                icon: Sun,
                activeClass: 'bg-amber-500 text-white border-amber-500',
              },
              {
                id: 'hot',
                label: '더위를 많이 타요',
                desc: '조금 더 가볍고 시원하게 추천해요',
                icon: Flame,
                activeClass: 'bg-orange-500 text-white border-orange-500',
              },
            ] as const
          ).map((opt) => {
            const Icon = opt.icon;
            const active = sensitivity === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSensitivity(opt.id)}
                className={`p-3.5 rounded-2xl border text-left transition cursor-pointer flex items-center gap-3 ${
                  active
                    ? `${opt.activeClass} shadow-sm`
                    : 'bg-[#FFFBF5] text-[#1F2937] border-[#EFE5D8] hover:border-amber-300'
                }`}
              >
                <span
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    active ? 'bg-white/20 text-white' : 'bg-white text-amber-600'
                  }`}
                >
                  <Icon size={18} />
                </span>
                <div>
                  <div className="text-sm font-extrabold">{opt.label}</div>
                  <div
                    className={`text-xs mt-0.5 ${
                      active ? 'text-white/90' : 'text-gray-500'
                    }`}
                  >
                    {opt.desc}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Big Diurnal Temp Swing Highlight Banner */}
      {analysis.hasBigTempSwing && analysis.tempSwingMessage && (
        <section className="rounded-3xl bg-gradient-to-r from-amber-100/80 via-orange-50 to-amber-50 border-2 border-amber-300 px-5 py-4 flex items-start gap-3 shadow-xs">
          <span className="w-10 h-10 rounded-2xl bg-amber-500 text-white flex items-center justify-center shrink-0">
            <Sparkles size={20} />
          </span>
          <div>
            <div className="inline-flex items-center gap-2">
              <span className="text-xs font-extrabold text-amber-900 bg-white/80 px-2.5 py-0.5 rounded-full">
                일교차 약 {analysis.diurnalRange}℃ 주의
              </span>
            </div>
            <p className="text-sm sm:text-base font-extrabold text-[#1F2937] mt-1">
              {analysis.tempSwingMessage}
            </p>
          </div>
        </section>
      )}

      {/* Morning / Daytime / Evening Outfit Cards */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {analysis.periods.map((period) => (
          <article
            key={period.periodKey}
            className={`rounded-3xl border bg-gradient-to-br p-5 flex flex-col justify-between gap-4 shadow-xs ${
              periodColors[period.periodKey]
            }`}
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-base sm:text-lg font-extrabold text-[#1F2937]">
                    {period.periodLabel}
                  </h2>
                  <div className="text-xs text-gray-500 font-semibold">
                    {period.timeRange}
                  </div>
                </div>
                <span className="px-3 py-1 rounded-full bg-white/90 border border-white text-sm font-extrabold text-[#1F2937] shadow-2xs">
                  체감 {period.feelsLike}°
                </span>
              </div>

              <div className="rounded-2xl bg-white/90 border border-white p-4 space-y-3">
                <div className="flex items-center gap-3">
                  <span className="text-4xl leading-none" aria-hidden="true">
                    {period.outfit.emoji}
                  </span>
                  <div className="font-extrabold text-base text-[#1F2937]">
                    {period.outfit.title}
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {period.outfit.items.map((item) => (
                    <span
                      key={item}
                      className="px-3 py-1 rounded-full bg-[#FFFBF5] border border-[#EFE5D8] text-xs sm:text-sm font-bold text-[#1F2937]"
                    >
                      {item}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <p className="text-xs sm:text-sm text-gray-700 font-medium leading-relaxed">
              💡 {period.outfit.tip}
            </p>
          </article>
        ))}
      </section>

      {/* Today's Must-Bring Outing Accessories Checklist */}
      <section className="dajeong-card rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-[#1F2937]">
              오늘 꼭 챙겨야 할 외출 소품
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              현관 나가기 전 하나씩 눌러서 챙겼는지 체크해 보세요!
            </p>
          </div>
          <span className="text-xs font-bold text-amber-700 bg-amber-50 px-3 py-1 rounded-full border border-amber-200">
            추천 소품 {analysis.accessories.length}가지
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {analysis.accessories.map((item) => {
            const checked = Boolean(checkedIds[item.id]);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => toggleAccessory(item.id)}
                className={`rounded-2xl border p-4 text-left transition cursor-pointer flex items-start justify-between gap-3 ${
                  checked
                    ? 'bg-emerald-50 border-emerald-300'
                    : item.priority === 'high'
                      ? 'bg-amber-50/70 border-amber-200 hover:border-amber-400'
                      : 'bg-[#FFFBF5] border-[#EFE5D8] hover:border-amber-300'
                }`}
              >
                <div className="flex items-start gap-3">
                  <span className="text-2xl leading-none mt-0.5" aria-hidden="true">
                    {item.emoji}
                  </span>
                  <div>
                    <div
                      className={`text-sm sm:text-base font-extrabold ${
                        checked ? 'line-through text-emerald-800' : 'text-[#1F2937]'
                      }`}
                    >
                      {item.label}
                    </div>
                    <p className="text-xs text-gray-600 mt-0.5 leading-snug">
                      {item.reason}
                    </p>
                  </div>
                </div>

                <span
                  className={`w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 mt-0.5 transition ${
                    checked
                      ? 'bg-emerald-500 border-emerald-500 text-white'
                      : 'border-gray-300 bg-white'
                  }`}
                >
                  {checked && <Check size={14} strokeWidth={3} />}
                </span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
