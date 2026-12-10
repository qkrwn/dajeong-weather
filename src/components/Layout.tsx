import {
  AlertTriangle,
  ChevronDown,
  ChevronLeft,
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSnow,
  CloudSun,
  Crosshair,
  Frown,
  Home,
  MapPin,
  Meh,
  Menu,
  Moon,
  RefreshCw,
  Shirt,
  Smile,
  Sparkles,
  Sun,
  Trees,
  Wind,
  X,
  Activity,
  Droplets,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { CITY_PRESETS, SCENARIO_OPTIONS } from '../services/weatherApi';
import type {
  CityPreset,
  NavTab,
  ScenarioMode,
  StatusTone,
  WeatherIconKind,
} from '../types/weather';

// ============================================================================
// Shared Accessible Visual Primitives (Icon + Simple Korean Word, Never Color Only)
// ============================================================================

export function WeatherGlyph({
  kind,
  size = 28,
  className = '',
}: {
  kind: WeatherIconKind;
  size?: number;
  className?: string;
}) {
  switch (kind) {
    case 'sun':
      return <Sun size={size} className={`text-amber-500 ${className}`} strokeWidth={2.2} />;
    case 'moon':
      return <Moon size={size} className={`text-amber-400 ${className}`} strokeWidth={2.2} />;
    case 'partly_cloudy':
      return <CloudSun size={size} className={`text-amber-500 ${className}`} strokeWidth={2.2} />;
    case 'cloudy':
      return <Cloud size={size} className={`text-slate-500 ${className}`} strokeWidth={2.2} />;
    case 'fog':
      return <CloudFog size={size} className={`text-slate-400 ${className}`} strokeWidth={2.2} />;
    case 'drizzle':
      return <CloudDrizzle size={size} className={`text-sky-500 ${className}`} strokeWidth={2.2} />;
    case 'rain':
    case 'heavy_rain':
      return <CloudRain size={size} className={`text-sky-600 ${className}`} strokeWidth={2.2} />;
    case 'snow':
      return <CloudSnow size={size} className={`text-sky-400 ${className}`} strokeWidth={2.2} />;
    case 'thunder':
      return <CloudLightning size={size} className={`text-amber-600 ${className}`} strokeWidth={2.2} />;
  }
}

export function ToneIcon({
  tone,
  size = 16,
  className = '',
}: {
  tone: StatusTone;
  size?: number;
  className?: string;
}) {
  if (tone === 'good') return <Smile size={size} className={`text-emerald-600 shrink-0 ${className}`} />;
  if (tone === 'moderate') return <Meh size={size} className={`text-sky-600 shrink-0 ${className}`} />;
  if (tone === 'caution') return <Frown size={size} className={`text-amber-600 shrink-0 ${className}`} />;
  return <AlertTriangle size={size} className={`text-rose-600 shrink-0 ${className}`} />;
}

export function ToneBadge({
  tone,
  label,
  size = 'sm',
}: {
  tone: StatusTone;
  label: string;
  size?: 'sm' | 'md';
}) {
  const palette: Record<StatusTone, string> = {
    good: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    moderate: 'bg-sky-50 text-sky-800 border-sky-200',
    caution: 'bg-amber-50 text-amber-900 border-amber-300',
    bad: 'bg-rose-50 text-rose-800 border-rose-300',
  };

  const sizeClass =
    size === 'md'
      ? 'px-3 py-1.5 text-sm font-semibold gap-1.5'
      : 'px-2.5 py-1 text-xs font-semibold gap-1';

  return (
    <span
      className={`inline-flex items-center rounded-full border ${palette[tone]} ${sizeClass} whitespace-nowrap`}
    >
      <ToneIcon tone={tone} size={size === 'md' ? 16 : 14} />
      <span>{label}</span>
    </span>
  );
}

// ============================================================================
// Navigation Items Definition
// ============================================================================

const NAV_ITEMS: {
  id: NavTab;
  title: string;
  subtitle: string;
  icon: typeof Home;
  accentBg: string;
  accentText: string;
}[] = [
  {
    id: 'home',
    title: '홈 (오늘의 날씨)',
    subtitle: '한눈에 보는 오늘 날씨와 생활 요약',
    icon: Home,
    accentBg: 'bg-amber-100',
    accentText: 'text-amber-700',
  },
  {
    id: 'ventilation',
    title: '환기 골든타임',
    subtitle: '창문 열기 좋은 시간 · 환기 타이머',
    icon: Wind,
    accentBg: 'bg-sky-100',
    accentText: 'text-sky-700',
  },
  {
    id: 'shade',
    title: '그늘 & 미기후 산책로',
    subtitle: '그림자 보도 안내 · 공원 우회 경로',
    icon: Trees,
    accentBg: 'bg-emerald-100',
    accentText: 'text-emerald-700',
  },
  {
    id: 'laundry',
    title: '빨래 건조 & 뽀송 지수',
    subtitle: '예상 마름 시각 · 비 소식 알림',
    icon: Droplets,
    accentBg: 'bg-amber-100',
    accentText: 'text-amber-700',
  },
  {
    id: 'exercise',
    title: '호흡기 안심 운동',
    subtitle: '숨쉬기 편한 러닝·산책 베스트 시간',
    icon: Activity,
    accentBg: 'bg-emerald-100',
    accentText: 'text-emerald-700',
  },
  {
    id: 'style',
    title: '온도 깔맞춤 스타일',
    subtitle: '시간대별 옷차림 · 외출 소품 챙김',
    icon: Shirt,
    accentBg: 'bg-orange-100',
    accentText: 'text-orange-700',
  },
];

interface LayoutProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  city: CityPreset;
  onSelectCity: (city: CityPreset) => void;
  onUseGps: () => void;
  gpsLoading: boolean;
  onRefresh: () => void;
  isLoading: boolean;
  largeText: boolean;
  onToggleLargeText: () => void;
  scenario: ScenarioMode;
  onSelectScenario: (mode: ScenarioMode) => void;
  noticeMessage?: string | null;
  onDismissNotice?: () => void;
  children: ReactNode;
}

export default function Layout({
  activeTab,
  onSelectTab,
  city,
  onSelectCity,
  onUseGps,
  gpsLoading,
  onRefresh,
  isLoading,
  largeText,
  onToggleLargeText,
  scenario,
  onSelectScenario,
  noticeMessage,
  onDismissNotice,
  children,
}: LayoutProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [cityMenuOpen, setCityMenuOpen] = useState(false);
  const cityDropdownRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (
        cityDropdownRef.current &&
        !cityDropdownRef.current.contains(e.target as Node)
      ) {
        setCityMenuOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setCityMenuOpen(false);
        setDrawerOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, []);

  const currentNavMeta = NAV_ITEMS.find((item) => item.id === activeTab) ?? NAV_ITEMS[0];
  const activeScenarioMeta =
    SCENARIO_OPTIONS.find((s) => s.id === scenario) ?? SCENARIO_OPTIONS[0];

  return (
    <div className="min-h-screen bg-[#FFFBF5] text-[#1F2937] flex flex-col">
      {/* Top Sticky Header */}
      <header className="sticky top-0 z-30 bg-[#FFFBF5]/92 backdrop-blur-md border-b border-[#EFE5D8]">
        <div className="max-w-5xl mx-auto px-3 sm:px-5 h-16 flex items-center justify-between gap-2">
          {/* Left: Hamburger + Brand */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="전체 메뉴 열기"
              data-testid="hamburger-button"
              className="w-10 h-10 rounded-2xl bg-white border border-[#EFE5D8] hover:border-amber-300 hover:bg-amber-50/70 flex items-center justify-center text-[#1F2937] transition cursor-pointer shadow-xs"
            >
              <Menu size={21} strokeWidth={2.3} />
            </button>

            <button
              type="button"
              onClick={() => onSelectTab('home')}
              className="flex items-center gap-1.5 px-1.5 py-1 rounded-xl hover:bg-amber-50/70 transition cursor-pointer"
            >
              <span className="w-7 h-7 rounded-xl bg-gradient-to-br from-amber-400 to-orange-400 text-white flex items-center justify-center shadow-xs">
                <Sun size={16} strokeWidth={2.5} />
              </span>
              <span className="font-extrabold tracking-tight text-base sm:text-lg text-[#1F2937] hidden sm:inline">
                다정날씨
              </span>
            </button>
          </div>

          {/* Center: Region Selector + Refresh */}
          <div className="flex items-center gap-1.5 min-w-0" ref={cityDropdownRef}>
            <div className="relative">
              <button
                type="button"
                onClick={() => setCityMenuOpen((prev) => !prev)}
                aria-expanded={cityMenuOpen}
                data-testid="city-selector-button"
                className="flex items-center gap-1.5 px-3 py-2 rounded-2xl bg-white border border-[#EFE5D8] hover:border-amber-300 text-sm font-bold text-[#1F2937] shadow-xs transition cursor-pointer max-w-[175px] sm:max-w-[230px]"
              >
                <MapPin size={15} className="text-amber-500 shrink-0" />
                <span className="truncate">{city.name}</span>
                <ChevronDown
                  size={15}
                  className={`text-gray-500 shrink-0 transition-transform ${
                    cityMenuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {cityMenuOpen && (
                <div className="absolute left-1/2 -translate-x-1/2 mt-2 w-60 rounded-2xl bg-white border border-[#EFE5D8] shadow-xl p-2 z-40">
                  <button
                    type="button"
                    onClick={() => {
                      setCityMenuOpen(false);
                      onUseGps();
                    }}
                    disabled={gpsLoading}
                    className="w-full flex items-center gap-2 px-3 py-2.5 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-800 text-sm font-semibold transition cursor-pointer mb-1.5"
                  >
                    <Crosshair size={16} className={gpsLoading ? 'animate-spin' : ''} />
                    <span>{gpsLoading ? '내 위치 찾는 중...' : '내 위치로 맞추기 (GPS)'}</span>
                  </button>

                  <div className="px-2 py-1 text-xs font-semibold text-gray-500">
                    주요 도시 선택
                  </div>
                  <div className="grid grid-cols-2 gap-1">
                    {CITY_PRESETS.map((preset) => {
                      const active = city.id === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => {
                            onSelectCity(preset);
                            setCityMenuOpen(false);
                          }}
                          className={`px-3 py-2 rounded-xl text-sm font-semibold text-left transition cursor-pointer ${
                            active
                              ? 'bg-amber-500 text-white shadow-xs'
                              : 'hover:bg-amber-50 text-[#1F2937]'
                          }`}
                        >
                          {preset.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={onRefresh}
              aria-label="날씨 새로고침"
              title="날씨 새로고침"
              className="w-9 h-9 rounded-2xl bg-white border border-[#EFE5D8] hover:border-sky-300 hover:bg-sky-50 text-gray-700 flex items-center justify-center transition cursor-pointer shrink-0 shadow-xs"
            >
              <RefreshCw size={16} className={isLoading ? 'animate-spin text-sky-600' : ''} />
            </button>
          </div>

          {/* Right: Large Text Toggle */}
          <button
            type="button"
            onClick={onToggleLargeText}
            aria-pressed={largeText}
            data-testid="large-text-toggle"
            className={`px-3 py-2 rounded-2xl text-xs sm:text-sm font-bold border transition cursor-pointer shrink-0 flex items-center gap-1 shadow-xs ${
              largeText
                ? 'bg-amber-500 text-white border-amber-500 hover:bg-amber-600'
                : 'bg-white text-[#1F2937] border-[#EFE5D8] hover:border-amber-300 hover:bg-amber-50'
            }`}
          >
            <span className="text-sm font-extrabold">가+</span>
            <span>큰 글씨</span>
          </button>
        </div>
      </header>

      {/* Active Test Scenario Banner */}
      {scenario !== 'live' && (
        <div className="bg-amber-100/85 border-b border-amber-200/90">
          <div className="max-w-5xl mx-auto px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
            <div className="flex items-center gap-2 font-semibold text-amber-950">
              <Sparkles size={15} className="text-amber-600 shrink-0" />
              <span>
                현재 <strong>[{activeScenarioMeta.label}]</strong> 체험 모드로 보고 있어요.
              </span>
            </div>
            <button
              type="button"
              onClick={() => onSelectScenario('live')}
              className="px-3 py-1 rounded-full bg-white text-amber-900 border border-amber-300 hover:bg-amber-50 font-bold text-xs transition cursor-pointer"
            >
              실시간 날씨로 돌아가기
            </button>
          </div>
        </div>
      )}

      {/* Soft Fallback / GPS Info Notice */}
      {noticeMessage && (
        <div className="max-w-5xl w-full mx-auto px-4 pt-3">
          <div className="rounded-2xl bg-sky-50 border border-sky-200/80 px-4 py-2.5 flex items-center justify-between gap-3 text-xs sm:text-sm text-sky-900">
            <span>{noticeMessage}</span>
            {onDismissNotice && (
              <button
                type="button"
                onClick={onDismissNotice}
                aria-label="안내 닫기"
                className="p-1 rounded-lg hover:bg-sky-100 text-sky-700 cursor-pointer shrink-0"
              >
                <X size={15} />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Sub-page Back Navigation Bar */}
      {activeTab !== 'home' && (
        <div className="max-w-5xl w-full mx-auto px-4 pt-4">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => onSelectTab('home')}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white border border-[#EFE5D8] hover:border-amber-300 text-sm font-semibold text-gray-700 hover:text-amber-700 transition cursor-pointer shadow-xs"
            >
              <ChevronLeft size={16} />
              <span>오늘의 날씨로</span>
            </button>
            <span className="text-xs sm:text-sm font-semibold text-gray-500">
              {currentNavMeta.title}
            </span>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 py-4 sm:py-6">
        {children}
      </main>

      {/* Warm Footer */}
      <footer className="max-w-5xl w-full mx-auto px-4 py-6 text-center text-xs text-gray-500 border-t border-[#F2E9DD] mt-4">
        다정날씨 · 매일 아침 편안하게 열어보는 우리 동네 생활 기상 비서
      </footer>

      {/* Slide-out Hamburger Navigation Drawer */}
      <div
        className={`fixed inset-0 z-50 transition-opacity duration-200 ${
          drawerOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
        aria-hidden={!drawerOpen}
      >
        {/* Dimmed Backdrop */}
        <div
          className="absolute inset-0 bg-gray-900/35 backdrop-blur-[2px]"
          onClick={() => setDrawerOpen(false)}
        />

        {/* Drawer Panel */}
        <aside
          data-testid="nav-drawer"
          className={`absolute top-0 left-0 h-full w-80 max-w-[86vw] bg-[#FFFBF5] shadow-2xl border-r border-[#EFE5D8] flex flex-col transition-transform duration-250 ease-out ${
            drawerOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          {/* Drawer Header */}
          <div className="px-5 py-4 border-b border-[#EFE5D8] flex items-center justify-between bg-white/80">
            <div className="flex items-center gap-2.5">
              <span className="w-9 h-9 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-400 text-white flex items-center justify-center shadow-sm">
                <Sun size={20} strokeWidth={2.4} />
              </span>
              <div>
                <div className="font-extrabold text-lg leading-tight text-[#1F2937]">
                  다정날씨
                </div>
                <div className="text-xs text-gray-500">{city.regionLabel}</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              aria-label="메뉴 닫기"
              className="w-9 h-9 rounded-xl hover:bg-amber-50 flex items-center justify-center text-gray-600 cursor-pointer"
            >
              <X size={20} />
            </button>
          </div>

          {/* Navigation List */}
          <nav className="flex-1 overflow-y-auto dajeong-scroll px-3 py-4 space-y-1.5">
            {NAV_ITEMS.map((item, idx) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <div key={item.id}>
                  {idx === 1 && (
                    <div className="px-3 pt-3 pb-1.5 text-xs font-bold text-gray-400 tracking-wide">
                      생활 맞춤 가이드 5가지
                    </div>
                  )}
                  <button
                    type="button"
                    data-testid={`nav-item-${item.id}`}
                    onClick={() => {
                      onSelectTab(item.id);
                      setDrawerOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-3 rounded-2xl text-left transition cursor-pointer ${
                      isActive
                        ? 'bg-white border border-amber-300 shadow-sm ring-2 ring-amber-100'
                        : 'hover:bg-white/80 border border-transparent'
                    }`}
                  >
                    <span
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${item.accentBg} ${item.accentText}`}
                    >
                      <Icon size={20} />
                    </span>
                    <div className="min-w-0">
                      <div
                        className={`text-sm font-bold truncate ${
                          isActive ? 'text-amber-700' : 'text-[#1F2937]'
                        }`}
                      >
                        {item.title}
                      </div>
                      <div className="text-xs text-gray-500 truncate">{item.subtitle}</div>
                    </div>
                  </button>
                </div>
              );
            })}
          </nav>

          {/* Bottom Section: Test Weather Scenario Switcher */}
          <div className="p-4 border-t border-[#EFE5D8] bg-white/85">
            <div className="flex items-center gap-1.5 mb-2.5">
              <Sparkles size={14} className="text-amber-500" />
              <span className="text-xs font-bold text-gray-700">
                테스트용 날씨 체험 모드
              </span>
            </div>
            <div className="grid grid-cols-1 gap-1.5">
              {SCENARIO_OPTIONS.map((opt) => {
                const selected = scenario === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    data-testid={`scenario-${opt.id}`}
                    onClick={() => {
                      onSelectScenario(opt.id);
                      setDrawerOpen(false);
                    }}
                    className={`w-full px-3 py-2 rounded-xl text-left text-xs font-semibold flex items-center justify-between transition cursor-pointer border ${
                      selected
                        ? 'bg-amber-500 text-white border-amber-500 shadow-xs'
                        : 'bg-[#FFFBF5] text-gray-700 border-[#EFE5D8] hover:border-amber-300 hover:bg-amber-50'
                    }`}
                  >
                    <span>{opt.label}</span>
                    <span
                      className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${
                        selected
                          ? 'bg-white/25 text-white'
                          : opt.id === 'live'
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {opt.badge}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
