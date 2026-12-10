import L from 'leaflet';
import {
  Check,
  Compass,
  Crosshair,
  Footprints,
  MapPin,
  RotateCcw,
  Search,
  Sun,
  Trees,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  fetchNearbyParks,
  fetchWalkingRoute,
  searchPlaces,
} from '../services/mapApi';
import type {
  LatLng,
  ParkSpot,
  PlaceSuggestion,
  WalkRoute,
  WeatherDataset,
} from '../types/weather';
import { analyzeWalkingShade, parseKstDate } from '../utils/solar';

interface ShadeWalkViewProps {
  dataset: WeatherDataset;
}

function makePinIcon(label: string, bgColor: string, borderColor: string): L.DivIcon {
  return L.divIcon({
    className: 'dajeong-div-icon',
    html: `<div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-92%);">
      <div style="background:${bgColor};color:#ffffff;font-weight:800;font-size:12px;padding:5px 10px;border-radius:999px;border:2px solid ${borderColor};box-shadow:0 4px 12px rgba(31,41,55,0.22);white-space:nowrap;">${label}</div>
      <div style="width:0;height:0;border-left:6px solid transparent;border-right:6px solid transparent;border-top:8px solid ${bgColor};margin-top:-1px;"></div>
    </div>`,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

function makeParkIcon(name: string, selected: boolean): L.DivIcon {
  const bg = selected ? '#059669' : '#10B981';
  const ring = selected ? '0 0 0 4px rgba(16,185,129,0.35)' : '0 3px 10px rgba(31,41,55,0.18)';
  const safeName = name.length > 9 ? `${name.slice(0, 8)}…` : name;
  return L.divIcon({
    className: 'dajeong-div-icon',
    html: `<div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-80%);cursor:pointer;">
      <div style="background:${bg};color:#fff;width:${selected ? 34 : 28}px;height:${selected ? 34 : 28}px;border-radius:999px;display:flex;align-items:center;justify-content:center;font-size:${selected ? 16 : 14}px;border:2px solid #ffffff;box-shadow:${ring};">🌳</div>
      <div style="margin-top:2px;background:rgba(255,255,255,0.94);color:#065F46;font-weight:700;font-size:10px;padding:1px 6px;border-radius:999px;border:1px solid #A7F3D0;white-space:nowrap;">${safeName}</div>
    </div>`,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

function formatDistance(meters: number): string {
  if (meters >= 1000) {
    return `${(meters / 1000).toFixed(2)}km`;
  }
  return `${Math.round(meters)}m`;
}

export default function ShadeWalkView({ dataset }: ShadeWalkViewProps) {
  const { location, current } = dataset;

  // Initialize with a friendly nearby stroll in the active city so users immediately see shade & parks
  const [startPoint, setStartPoint] = useState<LatLng | null>({
    lat: location.lat,
    lon: location.lon,
  });
  const [endPoint, setEndPoint] = useState<LatLng | null>({
    lat: location.lat + 0.0052,
    lon: location.lon + 0.0032,
  });
  const [startLabel, setStartLabel] = useState(`${location.name} 중심`);
  const [endLabel, setEndLabel] = useState('인근 산책 도착지');

  const [parks, setParks] = useState<ParkSpot[]>([]);
  const [selectedPark, setSelectedPark] = useState<ParkSpot | null>(null);
  const [parksLoading, setParksLoading] = useState(false);

  const [baseRoute, setBaseRoute] = useState<WalkRoute | null>(null);
  const [detourRoute, setDetourRoute] = useState<WalkRoute | null>(null);
  const [routeLoading, setRouteLoading] = useState(false);

  // Search box state
  const [searchTarget, setSearchTarget] = useState<'start' | 'end'>('end');
  const [searchQuery, setSearchQuery] = useState('');
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [searching, setSearching] = useState(false);
  const [gpsStatus, setGpsStatus] = useState<string | null>(null);

  // Leaflet refs
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const startPointRef = useRef<LatLng | null>(startPoint);
  const endPointRef = useRef<LatLng | null>(endPoint);

  startPointRef.current = startPoint;
  endPointRef.current = endPoint;

  // Reset route pins smoothly when selected city changes
  useEffect(() => {
    const nextStart = { lat: location.lat, lon: location.lon };
    const nextEnd = { lat: location.lat + 0.0052, lon: location.lon + 0.0032 };
    setStartPoint(nextStart);
    setEndPoint(nextEnd);
    setStartLabel(`${location.name} 중심`);
    setEndLabel('인근 산책 도착지');
    setSelectedPark(null);
    if (mapInstanceRef.current) {
      mapInstanceRef.current.setView([location.lat, location.lon], 15);
    }
  }, [location.id, location.lat, location.lon, location.name]);

  // Initialize Leaflet Map once + ResizeObserver for rock-solid invalidateSize
  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container || mapInstanceRef.current) return;

    const map = L.map(container, {
      center: [location.lat, location.lon],
      zoom: 15,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 19,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapInstanceRef.current = map;
    layerGroupRef.current = group;

    // Default interaction: tap map for Start pin -> End pin
    map.on('click', (evt: L.LeafletMouseEvent) => {
      const clicked: LatLng = { lat: evt.latlng.lat, lon: evt.latlng.lng };
      const curStart = startPointRef.current;
      const curEnd = endPointRef.current;

      if (!curStart || (curStart && curEnd)) {
        setStartPoint(clicked);
        setEndPoint(null);
        setStartLabel('지도에서 찍은 출발지');
        setEndLabel('');
        setSelectedPark(null);
        setBaseRoute(null);
        setDetourRoute(null);
      } else {
        setEndPoint(clicked);
        setEndLabel('지도에서 찍은 도착지');
      }
    });

    const fixSize = () => {
      map.invalidateSize({ animate: false });
    };
    const rafId = window.requestAnimationFrame(fixSize);
    const t1 = window.setTimeout(fixSize, 180);
    const t2 = window.setTimeout(fixSize, 500);

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => fixSize());
      observer.observe(container);
    }

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      observer?.disconnect();
      map.remove();
      mapInstanceRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  // Fetch nearby parks whenever start/end midpoint updates
  useEffect(() => {
    const center: LatLng =
      startPoint && endPoint
        ? {
            lat: (startPoint.lat + endPoint.lat) / 2,
            lon: (startPoint.lon + endPoint.lon) / 2,
          }
        : startPoint ?? { lat: location.lat, lon: location.lon };

    let cancelled = false;
    setParksLoading(true);
    fetchNearbyParks(center, 1200).then(({ parks: found }) => {
      if (!cancelled) {
        setParks(found);
        setParksLoading(false);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [startPoint?.lat, startPoint?.lon, endPoint?.lat, endPoint?.lon, location.lat, location.lon]);

  // Fetch walking routes (direct + optional park detour)
  useEffect(() => {
    if (!startPoint || !endPoint) {
      setBaseRoute(null);
      setDetourRoute(null);
      return;
    }

    let cancelled = false;
    setRouteLoading(true);

    const directPromise = fetchWalkingRoute([startPoint, endPoint]);
    const detourPromise = selectedPark
      ? fetchWalkingRoute([
          startPoint,
          { lat: selectedPark.lat, lon: selectedPark.lon },
          endPoint,
        ])
      : Promise.resolve(null);

    Promise.all([directPromise, detourPromise]).then(([direct, detour]) => {
      if (!cancelled) {
        setBaseRoute(direct);
        setDetourRoute(detour);
        setRouteLoading(false);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [startPoint, endPoint, selectedPark]);

  // Render markers and polylines onto Leaflet LayerGroup
  useEffect(() => {
    const map = mapInstanceRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    const boundsPoints: [number, number][] = [];

    if (baseRoute && baseRoute.coordinates.length >= 2) {
      L.polyline(baseRoute.coordinates, {
        color: selectedPark ? '#64748B' : '#0EA5E9',
        weight: selectedPark ? 4 : 5,
        opacity: selectedPark ? 0.72 : 0.9,
        dashArray: '8, 8',
      }).addTo(group);
      for (const c of baseRoute.coordinates) boundsPoints.push(c);
    }

    if (detourRoute && detourRoute.coordinates.length >= 2) {
      L.polyline(detourRoute.coordinates, {
        color: '#10B981',
        weight: 6,
        opacity: 0.92,
      }).addTo(group);
      for (const c of detourRoute.coordinates) boundsPoints.push(c);
    }

    for (const park of parks) {
      const isSelected = selectedPark?.id === park.id;
      const marker = L.marker([park.lat, park.lon], {
        icon: makeParkIcon(park.name, isSelected),
      });
      marker.on('click', (evt) => {
        L.DomEvent.stopPropagation(evt);
        setSelectedPark((prev) => (prev?.id === park.id ? null : park));
      });
      marker.addTo(group);
    }

    if (startPoint) {
      L.marker([startPoint.lat, startPoint.lon], {
        icon: makePinIcon('출발', '#0EA5E9', '#E0F2FE'),
        zIndexOffset: 500,
      }).addTo(group);
      boundsPoints.push([startPoint.lat, startPoint.lon]);
    }

    if (endPoint) {
      L.marker([endPoint.lat, endPoint.lon], {
        icon: makePinIcon('도착', '#F59E0B', '#FEF3C7'),
        zIndexOffset: 500,
      }).addTo(group);
      boundsPoints.push([endPoint.lat, endPoint.lon]);
    }

    if (boundsPoints.length >= 2) {
      const bounds = L.latLngBounds(boundsPoints);
      map.fitBounds(bounds, { padding: [46, 46], maxZoom: 16 });
    } else if (startPoint) {
      map.setView([startPoint.lat, startPoint.lon], 15);
    }
  }, [startPoint, endPoint, parks, selectedPark, baseRoute, detourRoute]);

  const shadeGuide = useMemo(() => {
    if (!startPoint || !endPoint) return null;
    return analyzeWalkingShade({
      from: startPoint,
      to: endPoint,
      date: parseKstDate(current.time),
      weatherCode: current.weatherCode,
      shortwaveRadiation: current.shortwaveRadiation,
      precipitation: current.precipitation,
      precipitationProbability: current.precipitationProbability,
    });
  }, [startPoint, endPoint, current]);

  const handleSearchPlace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setSearching(true);
    const results = await searchPlaces(searchQuery);
    setSuggestions(results);
    setSearching(false);
  };

  const handlePickSuggestion = (place: PlaceSuggestion) => {
    const pt: LatLng = { lat: place.lat, lon: place.lon };
    if (searchTarget === 'start') {
      setStartPoint(pt);
      setStartLabel(place.shortName);
    } else {
      setEndPoint(pt);
      setEndLabel(place.shortName);
    }
    setSuggestions([]);
    setSearchQuery('');
  };

  const handleSetCurrentStart = () => {
    setGpsStatus('현재 위치를 확인하는 중...');
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setStartPoint({ lat: location.lat, lon: location.lon });
      setStartLabel(`${location.name} 중심`);
      setGpsStatus('위치 기능을 쓸 수 없어 선택한 도시 중심으로 맞췄어요.');
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setStartPoint({ lat: pos.coords.latitude, lon: pos.coords.longitude });
        setStartLabel('내 현재 위치');
        setGpsStatus('현재 위치로 출발지를 맞췄어요.');
      },
      () => {
        setStartPoint({ lat: location.lat, lon: location.lon });
        setStartLabel(`${location.name} 중심`);
        setGpsStatus('위치 권한이 없어 현재 선택 지역 중심으로 맞췄어요.');
      },
      { timeout: 4500 },
    );
  };

  const handleResetPins = () => {
    setStartPoint(null);
    setEndPoint(null);
    setStartLabel('');
    setEndLabel('');
    setSelectedPark(null);
    setBaseRoute(null);
    setDetourRoute(null);
    setGpsStatus(null);
  };

  const isAnyFallbackRoute = Boolean(baseRoute?.isFallback || detourRoute?.isFallback);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1F2937] flex items-center gap-2">
            <span className="w-10 h-10 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <Trees size={22} />
            </span>
            <span>그늘 &amp; 미기후 산책로</span>
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            지도를 터치해 출발·도착을 찍으면 시원한 그늘 보도와 공원 우회길을 찾아드려요.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleSetCurrentStart}
            className="px-3.5 py-2 rounded-2xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-800 text-xs sm:text-sm font-bold flex items-center gap-1.5 cursor-pointer transition"
          >
            <Crosshair size={15} />
            <span>현재 위치로 출발지 설정</span>
          </button>
          <button
            type="button"
            data-testid="shade-reset-pins"
            onClick={handleResetPins}
            className="px-3.5 py-2 rounded-2xl bg-white hover:bg-amber-50 border border-[#EFE5D8] text-gray-700 text-xs sm:text-sm font-bold flex items-center gap-1.5 cursor-pointer transition"
          >
            <RotateCcw size={15} />
            <span>핀 초기화</span>
          </button>
        </div>
      </div>

      {/* Place Search Bar */}
      <section className="dajeong-card rounded-3xl p-4 space-y-3">
        <form onSubmit={handleSearchPlace} className="flex flex-col sm:flex-row gap-2">
          <div className="inline-flex rounded-2xl bg-[#FFFBF5] border border-[#EFE5D8] p-1 shrink-0">
            <button
              type="button"
              onClick={() => setSearchTarget('start')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition ${
                searchTarget === 'start'
                  ? 'bg-sky-500 text-white'
                  : 'text-gray-600 hover:bg-white'
              }`}
            >
              출발지 검색
            </button>
            <button
              type="button"
              onClick={() => setSearchTarget('end')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition ${
                searchTarget === 'end'
                  ? 'bg-amber-500 text-white'
                  : 'text-gray-600 hover:bg-white'
              }`}
            >
              도착지 검색
            </button>
          </div>

          <div className="flex-1 flex gap-2">
            <div className="relative flex-1">
              <Search
                size={16}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  searchTarget === 'start'
                    ? '출발할 장소·역·공원 이름을 입력하세요 (예: 광화문)'
                    : '도착할 장소·역·공원 이름을 입력하세요 (예: 덕수궁)'
                }
                className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-[#FFFBF5] border border-[#EFE5D8] focus:border-amber-400 focus:outline-none text-sm text-[#1F2937]"
              />
            </div>
            <button
              type="submit"
              disabled={searching}
              className="px-4 py-2.5 rounded-2xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-sm cursor-pointer shrink-0 transition"
            >
              {searching ? '찾는 중...' : '찾기'}
            </button>
          </div>
        </form>

        {suggestions.length > 0 && (
          <div className="rounded-2xl bg-[#FFFBF5] border border-[#EFE5D8] divide-y divide-[#F3EAE0] overflow-hidden">
            {suggestions.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => handlePickSuggestion(s)}
                className="w-full px-4 py-2.5 text-left hover:bg-amber-50 flex items-center justify-between gap-2 cursor-pointer"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <MapPin size={15} className="text-amber-500 shrink-0" />
                  <span className="font-bold text-sm text-[#1F2937] truncate">
                    {s.shortName}
                  </span>
                  <span className="text-xs text-gray-500 truncate hidden sm:inline">
                    {s.name}
                  </span>
                </div>
                <span className="text-xs font-bold text-amber-600 shrink-0">선택</span>
              </button>
            ))}
          </div>
        )}

        {/* Current Pin Status Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-gray-600">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-sky-50 text-sky-800 font-bold border border-sky-200">
              출발: {startPoint ? startLabel || '설정됨' : '지도에서 터치하세요'}
            </span>
            <span className="text-gray-400">→</span>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 text-amber-900 font-bold border border-amber-200">
              도착: {endPoint ? endLabel || '설정됨' : '지도에서 터치하세요'}
            </span>
          </div>
          {gpsStatus && <span className="text-sky-700 font-semibold">{gpsStatus}</span>}
        </div>
      </section>

      {/* Main Split: Leaflet Map + Shade Guidance & Parks */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Map Column */}
        <div className="lg:col-span-7 space-y-3">
          <div className="dajeong-card rounded-3xl overflow-hidden isolate relative">
            {/* Helper Overlay Pill */}
            <div className="px-4 py-2.5 bg-white/95 border-b border-[#F3EAE0] flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-gray-600">
              <span>
                {!startPoint
                  ? '👆 지도 위를 터치해 출발 핀을 먼저 찍어주세요.'
                  : !endPoint
                    ? '👆 이제 도착할 곳을 지도에서 터치해 주세요.'
                    : '💡 지도를 다시 누르면 새 출발지를 찍을 수 있어요. 초록 나무 핀을 누르면 공원 우회가 켜져요.'}
              </span>
              {routeLoading && (
                <span className="text-emerald-700 font-bold">경로 계산 중...</span>
              )}
            </div>

            <div
              ref={mapContainerRef}
              data-testid="shade-leaflet-map"
              className="w-full h-[360px] sm:h-[430px]"
            />

            {/* Map Legend Footer */}
            <div className="px-4 py-2.5 bg-[#FFFBF5] border-t border-[#F3EAE0] flex flex-wrap items-center justify-between gap-2 text-xs text-gray-600">
              <div className="flex flex-wrap items-center gap-3 font-semibold">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-5 border-t-2 border-dashed border-sky-500" />
                  기본 도보길
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-5 border-t-4 border-emerald-500 rounded-full" />
                  공원 쾌적 우회길
                </span>
                <span className="inline-flex items-center gap-1">🌳 주변 공원·녹지</span>
              </div>
              {isAnyFallbackRoute && (
                <span className="text-amber-800 bg-amber-100/80 px-2.5 py-0.5 rounded-full font-bold">
                  실시간 도로 서버가 혼잡해 간이 경로로 안내 중이에요
                </span>
              )}
            </div>
          </div>

          {/* Route Distance & Duration Comparison Card */}
          {baseRoute && (
            <div className="dajeong-card rounded-3xl p-4 sm:p-5 space-y-3">
              <div className="flex items-center gap-2 text-sm font-extrabold text-[#1F2937]">
                <Footprints size={18} className="text-emerald-600" />
                <span>예상 도보 거리 · 소요 시간 비교</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-2xl bg-[#FFFBF5] border border-[#EFE5D8] p-3.5">
                  <div className="text-xs font-bold text-gray-500">기본 직행 길 (점선)</div>
                  <div className="mt-1 flex items-baseline gap-2">
                    <span className="text-xl font-extrabold text-[#1F2937]">
                      약 {baseRoute.durationMinutes}분
                    </span>
                    <span className="text-sm font-semibold text-gray-600">
                      {formatDistance(baseRoute.distanceMeters)}
                    </span>
                  </div>
                </div>

                {detourRoute && selectedPark ? (
                  <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-3.5">
                    <div className="text-xs font-bold text-emerald-800">
                      🌳 {selectedPark.name} 우회 길 (초록 실선)
                    </div>
                    <div className="mt-1 flex items-baseline gap-2">
                      <span className="text-xl font-extrabold text-emerald-900">
                        약 {detourRoute.durationMinutes}분
                      </span>
                      <span className="text-sm font-semibold text-emerald-800">
                        {formatDistance(detourRoute.distanceMeters)}
                      </span>
                      {detourRoute.durationMinutes > baseRoute.durationMinutes && (
                        <span className="text-xs font-bold text-emerald-700 bg-white px-2 py-0.5 rounded-full">
                          +{detourRoute.durationMinutes - baseRoute.durationMinutes}분 여유
                        </span>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="rounded-2xl bg-emerald-50/50 border border-dashed border-emerald-300 p-3.5 flex items-center text-xs sm:text-sm text-emerald-800 font-semibold">
                    오른쪽 공원 목록에서 [이 공원 거쳐가기]를 누르면 녹지 우회 경로를 비교해 드려요!
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Sidewalk Shade Advice + Nearby Park List */}
        <div className="lg:col-span-5 space-y-4">
          {/* Solar Building-Shade Direction Card */}
          <section className="dajeong-card rounded-3xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-extrabold text-base text-[#1F2937]">
                <Compass size={19} className="text-amber-500" />
                <span>보행 그늘 방향 안내</span>
              </div>
              {shadeGuide && (
                <span className="px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-900 text-xs font-extrabold">
                  {shadeGuide.shadeBadge}
                </span>
              )}
            </div>

            {shadeGuide ? (
              <>
                <div className="rounded-2xl bg-gradient-to-br from-amber-50/80 to-emerald-50/60 border border-[#F3EAE0] p-4 space-y-2">
                  <h3 className="text-base sm:text-lg font-extrabold text-[#1F2937] leading-snug">
                    {shadeGuide.headline}
                  </h3>
                  <p className="text-xs sm:text-sm text-gray-700 leading-relaxed">
                    {shadeGuide.detail}
                  </p>
                </div>

                {/* Friendly Visual Sidewalk Diagram (No Degree Numbers!) */}
                <div className="rounded-2xl bg-[#FFFBF5] border border-[#EFE5D8] p-4">
                  <div className="text-xs font-bold text-gray-500 mb-2.5 text-center">
                    진행 방향 기준 보도 그늘 모습 (앞으로 걸어갈 때)
                  </div>
                  <div className="grid grid-cols-3 gap-2 items-center text-center">
                    <div
                      className={`rounded-xl py-3 px-2 border text-xs font-extrabold transition ${
                        shadeGuide.recommendedSide === 'left'
                          ? 'bg-emerald-100 border-emerald-400 text-emerald-900 shadow-xs'
                          : shadeGuide.relativeSunSide === 'right'
                            ? 'bg-amber-100/70 border-amber-300 text-amber-900'
                            : 'bg-white border-[#EFE5D8] text-gray-600'
                      }`}
                    >
                      <div>왼쪽 인도</div>
                      <div className="mt-1 text-[11px] font-bold">
                        {shadeGuide.recommendedSide === 'left'
                          ? '🌿 시원한 그늘'
                          : shadeGuide.relativeSunSide === 'right'
                            ? '☀️ 햇볕 드는 쪽'
                            : '편안함'}
                      </div>
                    </div>

                    <div className="flex flex-col items-center justify-center gap-1 py-2">
                      <span className="text-lg">⬆️</span>
                      <span className="text-[11px] font-bold text-gray-500">진행 방향</span>
                      {shadeGuide.sunVisible && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-700 bg-amber-100 px-2 py-0.5 rounded-full">
                          <Sun size={11} />
                          {shadeGuide.relativeSunSide === 'left'
                            ? '왼쪽 햇살'
                            : shadeGuide.relativeSunSide === 'right'
                              ? '오른쪽 햇살'
                              : shadeGuide.relativeSunSide === 'overhead'
                                ? '머리 위 해'
                                : shadeGuide.relativeSunSide === 'front'
                                  ? '앞쪽 햇살'
                                  : '뒤쪽 햇살'}
                        </span>
                      )}
                    </div>

                    <div
                      className={`rounded-xl py-3 px-2 border text-xs font-extrabold transition ${
                        shadeGuide.recommendedSide === 'right'
                          ? 'bg-emerald-100 border-emerald-400 text-emerald-900 shadow-xs'
                          : shadeGuide.relativeSunSide === 'left'
                            ? 'bg-amber-100/70 border-amber-300 text-amber-900'
                            : 'bg-white border-[#EFE5D8] text-gray-600'
                      }`}
                    >
                      <div>오른쪽 인도</div>
                      <div className="mt-1 text-[11px] font-bold">
                        {shadeGuide.recommendedSide === 'right'
                          ? '🌿 시원한 그늘'
                          : shadeGuide.relativeSunSide === 'left'
                            ? '☀️ 햇볕 드는 쪽'
                            : '편안함'}
                      </div>
                    </div>
                  </div>
                </div>
              </>
            ) : (
              <div className="rounded-2xl bg-[#FFFBF5] border border-dashed border-[#E6DACB] p-5 text-center text-sm text-gray-500">
                지도에서 출발지와 도착지 핀을 찍으면 어느 쪽 인도에 그늘이 지는지 바로 알려드려요.
              </div>
            )}
          </section>

          {/* Nearby Parks & Green Spaces List */}
          <section className="dajeong-card rounded-3xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-base text-[#1F2937] flex items-center gap-1.5">
                <Trees size={18} className="text-emerald-600" />
                <span>주변 공원·녹지 우회 추천</span>
              </h3>
              {parksLoading && (
                <span className="text-xs text-emerald-700 font-semibold">탐색 중...</span>
              )}
            </div>

            {parks.length === 0 ? (
              <p className="text-xs text-gray-500 py-2">
                주변 공원을 찾고 있어요.
              </p>
            ) : (
              <div className="space-y-2">
                {parks.map((park) => {
                  const active = selectedPark?.id === park.id;
                  return (
                    <div
                      key={park.id}
                      className={`rounded-2xl border p-3 flex items-center justify-between gap-2.5 transition ${
                        active
                          ? 'bg-emerald-50 border-emerald-400 shadow-xs'
                          : 'bg-[#FFFBF5] border-[#F0E6D9]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-sm text-[#1F2937] truncate">
                          🌳 {park.name}
                        </div>
                        <div className="text-xs text-gray-500 mt-0.5">
                          {park.typeLabel} · 경로 인근 약 {formatDistance(park.distanceFromMidMeters)}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedPark(active ? null : park)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-extrabold shrink-0 cursor-pointer transition flex items-center gap-1 ${
                          active
                            ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                            : 'bg-white border border-emerald-300 text-emerald-800 hover:bg-emerald-50'
                        }`}
                      >
                        {active && <Check size={13} />}
                        <span>{active ? '경유 중' : '이 공원 거쳐가기'}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
