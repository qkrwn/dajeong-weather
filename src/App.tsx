import { Sun } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import ExerciseView from './components/ExerciseView';
import LaundryView from './components/LaundryView';
import Layout from './components/Layout';
import MainWeatherView from './components/MainWeatherView';
import ShadeWalkView from './components/ShadeWalkView';
import StyleGuideView from './components/StyleGuideView';
import VentilationView from './components/VentilationView';
import {
  DEFAULT_CITY,
  detectUserCity,
  fetchLiveWeather,
  generateFallbackPleasantDataset,
  generateScenarioDataset,
} from './services/weatherApi';
import type {
  CityPreset,
  NavTab,
  ScenarioMode,
  WeatherDataset,
} from './types/weather';

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [city, setCity] = useState<CityPreset>(DEFAULT_CITY);
  const [scenario, setScenario] = useState<ScenarioMode>('live');
  const [largeText, setLargeText] = useState(false);

  // Start immediately with a safe initial dataset so the user NEVER sees a blank screen
  const [dataset, setDataset] = useState<WeatherDataset>(() =>
    generateFallbackPleasantDataset(DEFAULT_CITY),
  );
  const [isLoading, setIsLoading] = useState(true);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [noticeMessage, setNoticeMessage] = useState<string | null>(null);

  // Sync [큰 글씨] mode onto root <html> element for instant app-wide scaling
  useEffect(() => {
    const root = document.documentElement;
    if (largeText) {
      root.classList.add('large-text');
    } else {
      root.classList.remove('large-text');
    }
    return () => root.classList.remove('large-text');
  }, [largeText]);

  const loadWeather = useCallback(
    async (targetCity: CityPreset, targetScenario: ScenarioMode) => {
      if (targetScenario !== 'live') {
        setDataset(generateScenarioDataset(targetCity, targetScenario));
        setIsLoading(false);
        setNoticeMessage(null);
        return;
      }

      setIsLoading(true);
      const result = await fetchLiveWeather(targetCity);
      setDataset(result);
      setIsLoading(false);
      if (result.isFallback && result.fallbackMessage) {
        setNoticeMessage(result.fallbackMessage);
      } else {
        setNoticeMessage(null);
      }
    },
    [],
  );

  // Fetch live weather when city or scenario changes
  useEffect(() => {
    void loadWeather(city, scenario);
  }, [city, scenario, loadWeather]);

  const handleSelectCity = (nextCity: CityPreset) => {
    setCity(nextCity);
  };

  const handleUseGps = async () => {
    setGpsLoading(true);
    const result = await detectUserCity();
    setGpsLoading(false);
    setCity(result.city);
    if (result.notice) {
      setNoticeMessage(result.notice);
    }
  };

  const handleRefresh = () => {
    void loadWeather(city, scenario);
  };

  const handleSelectTab = (tab: NavTab) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <Layout
      activeTab={activeTab}
      onSelectTab={handleSelectTab}
      city={city}
      onSelectCity={handleSelectCity}
      onUseGps={handleUseGps}
      gpsLoading={gpsLoading}
      onRefresh={handleRefresh}
      isLoading={isLoading}
      largeText={largeText}
      onToggleLargeText={() => setLargeText((prev) => !prev)}
      scenario={scenario}
      onSelectScenario={setScenario}
      noticeMessage={noticeMessage}
      onDismissNotice={() => setNoticeMessage(null)}
    >
      {isLoading && scenario === 'live' && dataset.isFallback ? (
        <div className="dajeong-card rounded-3xl p-10 flex flex-col items-center justify-center gap-3 text-center">
          <div className="w-14 h-14 rounded-3xl bg-amber-100 text-amber-500 flex items-center justify-center animate-bounce">
            <Sun size={28} />
          </div>
          <div className="text-base font-extrabold text-[#1F2937]">
            {city.name}의 따뜻한 오늘 날씨를 불러오고 있어요...
          </div>
          <div className="text-xs text-gray-500">
            잠시만 기다려 주세요. 곧 다정한 하루 안내가 열려요.
          </div>
        </div>
      ) : (
        <>
          {activeTab === 'home' && (
            <MainWeatherView dataset={dataset} onNavigate={handleSelectTab} />
          )}
          {activeTab === 'ventilation' && <VentilationView dataset={dataset} />}
          {activeTab === 'shade' && <ShadeWalkView dataset={dataset} />}
          {activeTab === 'laundry' && <LaundryView dataset={dataset} />}
          {activeTab === 'exercise' && <ExerciseView dataset={dataset} />}
          {activeTab === 'style' && <StyleGuideView dataset={dataset} />}
        </>
      )}
    </Layout>
  );
}
