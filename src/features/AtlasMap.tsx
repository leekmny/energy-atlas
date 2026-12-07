import { useEffect, useMemo, useRef, useState } from 'react';
import type { FeatureCollection, MultiLineString } from 'geojson';
import { ChevronDown, ChevronUp, Compass, Globe2, Layers, LocateFixed, Map as MapIcon, MapPin, Minus, Plus, Radar, Satellite, Scan, TriangleAlert } from 'lucide-react';
import { Map as MapLibre, ScaleControl, setWorkerUrl, type GeoJSONSource } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import { energyGeographicRadius, energyScaleRegime, nearestEnergyBenchmark } from '../domain/energy';
import { circleCameraBounds, distanceCircle, MERCATOR_MAX_LATITUDE, type Anchor, type MapView } from '../domain/geometry';
import type { EnergyPoint } from '../domain/state';
import {
  BORDERS_LAYER, BORDERS_SOURCE, coordinateLabel, COUNTRY_LABEL_SOURCE, createMapStyle, DISPUTED_BORDERS_LAYER,
  DISTANCE_SOURCE, ENERGY_RANGE_SOURCE, getRasterProvider, GLOBAL_COVERAGE_LAYER, GRID_SOURCE, LAND_SOURCE,
  RASTER_LAYER, RASTER_SOURCE, resolveBasemapProvider, SURFACE_RANGE_SOURCE, type AtlasTheme, type MapBasemap,
} from './mapProvider';
import { acknowledgeObservationMarker, createObservationMarker, updateObservationMarker } from './observationMarker';
import './map.css';

type ManualDistance = { id: string; raw: string; color: string; visible: boolean };

type AtlasMapProps = {
  anchor: Anchor;
  distances: ManualDistance[];
  energyPoints: EnergyPoint[];
  selectedPointId: string | null;
  significantDigits: number;
  view: MapView;
  theme?: AtlasTheme;
  basemap?: MapBasemap;
  showBorders?: boolean;
  showSurfaceScaling?: boolean;
  applyToken?: number;
  onAnchorChange: (anchor: Anchor) => void;
  onPlacePoint: (anchor: Anchor) => void;
  onSelectPoint: (id: string) => void;
  onViewChange: (view: MapView) => void;
  onBasemapChange?: (basemap: MapBasemap) => void;
  onToggleSurfaceScaling?: () => void;
};

const INITIAL_ZOOM = 3.55;
const customRasterProvider = getRasterProvider();
const formatKm = new Intl.NumberFormat('ko-KR', { maximumSignificantDigits: 6 });
const formatEnergyKm = new Intl.NumberFormat('ko-KR', { maximumSignificantDigits: 4 });
const formatPercent = new Intl.NumberFormat('ko-KR', { maximumSignificantDigits: 3 });
const ENERGY_TIERS = [
  { factor: 1, tier: 'outer' as const },
  { factor: 0.62, tier: 'mid' as const },
  { factor: 0.28, tier: 'core' as const },
];
setWorkerUrl(workerUrl);

function mapCenter(anchor: Anchor): [number, number] {
  return [anchor.longitude, Math.min(Math.max(anchor.latitude, -MERCATOR_MAX_LATITUDE), MERCATOR_MAX_LATITUDE)];
}

function sameAnchor(a: Anchor, b: Anchor) {
  return a.latitude === b.latitude && a.longitude === b.longitude;
}

export function AtlasMap({
  anchor, distances, energyPoints, selectedPointId, significantDigits, view,
  theme = 'dark', basemap = 'detailed', showBorders = true, showSurfaceScaling = false, applyToken = 0,
  onAnchorChange, onPlacePoint, onSelectPoint, onViewChange, onBasemapChange, onToggleSurfaceScaling,
}: AtlasMapProps) {
  const { latitude, longitude } = anchor;
  const hasSelectedPoint = selectedPointId !== null;
  const activeRaster = useMemo(() => resolveBasemapProvider(basemap, theme, customRasterProvider), [basemap, theme]);
  const styleKey = `${theme}:${basemap}`;
  const host = useRef<HTMLDivElement>(null);
  const map = useRef<MapLibre>(null);
  const markers = useRef(new Map<string, ReturnType<typeof createObservationMarker>>());
  const previousPointIds = useRef<Set<string> | null>(null);
  const lastAppliedToken = useRef(0);
  const appliedStyleKey = useRef(styleKey);
  const localSelection = useRef<{ anchor: Anchor } | { id: string } | null>(null);
  const [mapState, setMapState] = useState<'loading' | 'ready' | 'unsupported'>('loading');
  const [landFailed, setLandFailed] = useState(false);
  const [rasterFailed, setRasterFailed] = useState(false);
  const [bordersFailed, setBordersFailed] = useState(false);
  const [countryLabelsFailed, setCountryLabelsFailed] = useState(false);
  const [fitNotice, setFitNotice] = useState('');
  const [legendCollapsed, setLegendCollapsed] = useState(false);

  const circleData = useMemo(() => {
    const collection: FeatureCollection<MultiLineString, { color: string; selected: boolean }> = { type: 'FeatureCollection', features: [] };
    const selectedGeometries: MultiLineString[] = [];
    const legend: { id: string; color: string; distance: string }[] = [];
    if (energyPoints.length === 0) return { collection, selectedGeometries, legend };

    const seenLegend = new Set<string>();
    for (const point of energyPoints) {
      const isSelected = point.id === selectedPointId;
      for (const entry of distances) {
        if (!entry.visible) continue;
        const circle = distanceCircle(point.anchor, entry.raw, view);
        if (circle.status !== 'available') continue;
        collection.features.push({
          type: 'Feature',
          id: `${point.id}-${entry.id}`,
          properties: { color: entry.color, selected: isSelected },
          geometry: circle.boundary,
        });
        if (isSelected) selectedGeometries.push(circle.boundary);
        if (!seenLegend.has(entry.id)) {
          seenLegend.add(entry.id);
          legend.push({ id: entry.id, color: entry.color, distance: formatKm.format(circle.distanceKm) });
        }
      }
    }
    return { collection, selectedGeometries, legend };
  }, [energyPoints, selectedPointId, distances, view]);

  const energyRangeData = useMemo(() => {
    const collection: FeatureCollection<MultiLineString, { color: string; selected: boolean; tier: 'outer' | 'mid' | 'core' }> = {
      type: 'FeatureCollection',
      features: [],
    };
    const surfaceCollection: FeatureCollection<MultiLineString, { color: string; selected: boolean }> = {
      type: 'FeatureCollection',
      features: [],
    };
    const selectedGeometries: MultiLineString[] = [];
    let selectedRadiusKm: number | null = null;
    let selectedClamped: 'min' | 'max' | null = null;
    let selectedEarthFraction = 0;
    let selectedCoversGlobe = false;
    let selectedSurfaceRadiusKm: number | null = null;
    let selectedSurfaceCoversGlobe = false;
    let selectedCanonical: string | null = null;

    const palette = theme === 'light'
      ? {
        selected: { outer: '#0f766e', mid: '#0ea5a0', core: '#f59e0b', surface: '#6d28d9' },
        other: { outer: '#d95f18', mid: '#ea7c35', core: '#f59e0b', surface: '#8b5cf6' },
      }
      : {
        selected: { outer: '#38e8c6', mid: '#7cf5de', core: '#ffd166', surface: '#a78bfa' },
        other: { outer: '#ff9c57', mid: '#ffb87d', core: '#ffe08a', surface: '#c4b5fd' },
      };

    for (const point of energyPoints) {
      const isSelected = point.id === selectedPointId;
      const geo = energyGeographicRadius(point.canonicalEnergyJString, 'cube-root');
      const surfaceGeo = showSurfaceScaling ? energyGeographicRadius(point.canonicalEnergyJString, 'square-root') : null;
      if (isSelected) {
        selectedCanonical = point.canonicalEnergyJString;
        selectedRadiusKm = geo?.displayRadiusKm ?? null;
        selectedClamped = geo?.clamped ?? null;
        selectedEarthFraction = geo?.earthSurfaceFraction ?? 0;
        selectedCoversGlobe = geo?.coversGlobe ?? false;
        selectedSurfaceRadiusKm = surfaceGeo?.displayRadiusKm ?? null;
        selectedSurfaceCoversGlobe = surfaceGeo?.coversGlobe ?? false;
      }
      const colors = isSelected ? palette.selected : palette.other;
      if (geo && geo.displayRadiusKm !== null) {
        for (const { factor, tier } of ENERGY_TIERS) {
          const ringKm = geo.displayRadiusKm * factor;
          const circle = distanceCircle(point.anchor, String(ringKm), view);
          if (circle.status !== 'available') continue;
          collection.features.push({
            type: 'Feature',
            id: `energy-${point.id}-${tier}`,
            properties: { color: colors[tier], selected: isSelected, tier },
            geometry: circle.boundary,
          });
          if (isSelected && tier === 'outer') selectedGeometries.push(circle.boundary);
        }
      }
      if (surfaceGeo && surfaceGeo.displayRadiusKm !== null) {
        const circle = distanceCircle(point.anchor, String(surfaceGeo.displayRadiusKm), view);
        if (circle.status === 'available') {
          surfaceCollection.features.push({
            type: 'Feature',
            id: `surface-${point.id}`,
            properties: { color: colors.surface, selected: isSelected },
            geometry: circle.boundary,
          });
        }
      }
    }

    return {
      collection,
      surfaceCollection,
      selectedGeometries,
      selectedRadiusKm,
      selectedClamped,
      selectedEarthFraction,
      selectedCoversGlobe,
      selectedSurfaceRadiusKm,
      selectedSurfaceCoversGlobe,
      selectedRegime: energyScaleRegime(selectedCanonical),
      selectedBenchmark: nearestEnergyBenchmark(selectedCanonical),
    };
  }, [energyPoints, selectedPointId, showSurfaceScaling, theme, view]);

  const latest = useRef({
    anchor, view, theme, activeRaster, showBorders, selectedPointId,
    circleCollection: circleData.collection,
    energyCollection: energyRangeData.collection,
    surfaceCollection: energyRangeData.surfaceCollection,
    coversGlobe: energyRangeData.selectedCoversGlobe,
    onAnchorChange, onPlacePoint, onSelectPoint,
  });

  useEffect(() => {
    latest.current = {
      anchor, view, theme, activeRaster, showBorders, selectedPointId,
      circleCollection: circleData.collection,
      energyCollection: energyRangeData.collection,
      surfaceCollection: energyRangeData.surfaceCollection,
      coversGlobe: energyRangeData.selectedCoversGlobe,
      onAnchorChange, onPlacePoint, onSelectPoint,
    };
  }, [
    anchor, view, theme, activeRaster, showBorders, selectedPointId,
    circleData.collection, energyRangeData.collection, energyRangeData.surfaceCollection,
    energyRangeData.selectedCoversGlobe, onAnchorChange, onPlacePoint, onSelectPoint,
  ]);

  useEffect(() => {
    if (!host.current) return;

    const starting = latest.current;
    let instance: MapLibre;
    try {
      const landUrl = new URL(`${import.meta.env.BASE_URL}data/land.geojson`, window.location.href).href;
      instance = new MapLibre({
        container: host.current,
        style: createMapStyle(starting.view, landUrl, starting.activeRaster, { theme: starting.theme }),
        center: mapCenter(starting.anchor),
        zoom: INITIAL_ZOOM,
        minZoom: 0,
        maxZoom: 16,
        pitchWithRotate: false,
        dragRotate: false,
        doubleClickZoom: false,
        attributionControl: false,
        cooperativeGestures: true,
        canvasContextAttributes: { antialias: true },
        locale: {
          'Map.Title': '관찰 기준점과 거리 비교 지도',
          'Marker.Title': '관찰 기준점',
          'CooperativeGesturesHandler.WindowsHelpText': 'Ctrl 키를 누른 채 스크롤하면 지도가 확대됩니다.',
          'CooperativeGesturesHandler.MacHelpText': 'Command 키를 누른 채 스크롤하면 지도가 확대됩니다.',
          'CooperativeGesturesHandler.MobileHelpText': '지도를 움직이려면 두 손가락을 사용하세요.',
          'ScaleControl.Kilometers': 'km',
          'ScaleControl.Meters': 'm',
        },
      });
    } catch {
      setMapState('unsupported');
      return;
    }
    map.current = instance;

    let rasterUnavailable = false;
    let active = true;
    let webglReady = true;
    let workerReady = true;
    const completedSources = new Set<string>();

    function updateMapState() {
      if (!webglReady || !workerReady) setMapState('unsupported');
      else if (completedSources.has(GRID_SOURCE) && completedSources.has(LAND_SOURCE)) setMapState('ready');
      else setMapState('loading');
    }

    instance.on('sourcedata', (event) => {
      if (event.isSourceLoaded && (event.sourceId === LAND_SOURCE || event.sourceId === GRID_SOURCE)) {
        completedSources.add(event.sourceId);
        updateMapState();
      }
    });
    instance.on('error', (error) => {
      const { sourceId } = error as typeof error & { sourceId?: string };
      if (sourceId === LAND_SOURCE) {
        setLandFailed(true);
        completedSources.add(LAND_SOURCE);
        updateMapState();
      }
      if (sourceId === BORDERS_SOURCE) setBordersFailed(true);
      if (sourceId === COUNTRY_LABEL_SOURCE) setCountryLabelsFailed(true);
      if (sourceId === GRID_SOURCE || (!sourceId && error.error.message.includes('Worker failed to load'))) {
        workerReady = false;
        updateMapState();
      }
      if (sourceId === RASTER_SOURCE && !rasterUnavailable) {
        rasterUnavailable = true;
        setRasterFailed(true);
        queueMicrotask(() => {
          if (active && instance.getLayer(RASTER_LAYER)) instance.setLayoutProperty(RASTER_LAYER, 'visibility', 'none');
        });
      }
    });
    instance.on('style.load', () => {
      rasterUnavailable = false;
      if (instance.getProjection()?.type !== latest.current.view) {
        instance.setProjection({ type: latest.current.view });
      }
      setBoundaryVisibility(instance, latest.current.showBorders);
      instance.getSource<GeoJSONSource>(DISTANCE_SOURCE)?.setData(latest.current.circleCollection);
      instance.getSource<GeoJSONSource>(ENERGY_RANGE_SOURCE)?.setData(latest.current.energyCollection);
      instance.getSource<GeoJSONSource>(SURFACE_RANGE_SOURCE)?.setData(latest.current.surfaceCollection);
      setGlobalCoverageOverlay(instance, latest.current.coversGlobe);
    });
    instance.on('webglcontextlost', () => { webglReady = false; updateMapState(); });
    instance.on('webglcontextrestored', () => { webglReady = true; updateMapState(); });

    instance.on('click', (event) => {
      if (!webglReady || !workerReady || !completedSources.has(GRID_SOURCE) || !completedSources.has(LAND_SOURCE)) return;
      const target = event.originalEvent.target;
      if (target instanceof Element && target.closest('.atlas-map__marker')) return;
      if (latest.current.view === 'globe') {
        const projected = instance.project(event.lngLat);
        if (projected.dist(event.point) > 4) return;
      }
      const point = event.lngLat.wrap();
      if (!Number.isFinite(point.lat) || !Number.isFinite(point.lng)) return;
      const next = { latitude: point.lat, longitude: point.lng };
      localSelection.current = { anchor: next };
      latest.current.onPlacePoint(next);
    });
    instance.addControl(new ScaleControl({ unit: 'metric', maxWidth: 110 }), 'bottom-right');

    return () => {
      active = false;
      for (const record of markers.current.values()) record.marker.remove();
      markers.current.clear();
      previousPointIds.current = null;
      instance.remove();
      map.current = null;
    };
  }, []);

  useEffect(() => {
    const instance = map.current;
    if (!instance || appliedStyleKey.current === styleKey) return;
    appliedStyleKey.current = styleKey;
    setRasterFailed(false);
    const landUrl = new URL(`${import.meta.env.BASE_URL}data/land.geojson`, window.location.href).href;
    instance.setStyle(createMapStyle(view, landUrl, activeRaster, { theme }));
  }, [styleKey, view, activeRaster, theme]);

  useEffect(() => {
    const instance = map.current;
    if (!instance || mapState !== 'ready' || selectedPointId === null) return;
    const fromMap = localSelection.current;
    localSelection.current = null;
    const center = { latitude: anchor.latitude, longitude: anchor.longitude };
    if (fromMap && ('id' in fromMap ? fromMap.id === selectedPointId : sameAnchor(fromMap.anchor, center))) return;
    instance.jumpTo({ center: mapCenter(center) });
  }, [anchor.latitude, anchor.longitude, mapState, selectedPointId]);

  useEffect(() => {
    const instance = map.current;
    if (!instance || mapState !== 'ready') return;

    const visibleIds = new Set<string>();
    for (const [index, point] of energyPoints.entries()) {
      if (Math.abs(point.anchor.latitude) > MERCATOR_MAX_LATITUDE) continue;
      visibleIds.add(point.id);
      const selected = point.id === selectedPointId;
      let record = markers.current.get(point.id);
      if (!record) {
        const id = point.id;
        const acknowledge = selected && previousPointIds.current !== null && !previousPointIds.current.has(id);
        record = createObservationMarker(point, acknowledge, () => {
          if (id === latest.current.selectedPointId) return;
          localSelection.current = { id };
          latest.current.onSelectPoint(id);
        }, (next) => {
          if (id !== latest.current.selectedPointId) return;
          localSelection.current = { anchor: next };
          latest.current.onAnchorChange(next);
        });
        record.marker.setLngLat(mapCenter(point.anchor)).addTo(instance);
        markers.current.set(id, record);
      } else if (!sameAnchor(record.anchor, point.anchor)) {
        record.marker.setLngLat(mapCenter(point.anchor));
        record.anchor = point.anchor;
      }
      updateObservationMarker(record, point, selected, significantDigits, index + 1);
    }

    for (const [id, record] of markers.current) {
      if (visibleIds.has(id)) continue;
      record.marker.remove();
      markers.current.delete(id);
    }
    previousPointIds.current = new Set(energyPoints.map(({ id }) => id));
  }, [energyPoints, mapState, selectedPointId, significantDigits]);

  useEffect(() => {
    const instance = map.current;
    if (!applyToken || applyToken === lastAppliedToken.current || mapState !== 'ready' || !instance || selectedPointId === null) return;
    lastAppliedToken.current = applyToken;
    const bounds = energyRangeData.selectedGeometries.length > 0
      ? circleCameraBounds(anchor, energyRangeData.selectedGeometries)
      : null;
    if (bounds) {
      instance.fitBounds(bounds, { padding: 76, maxZoom: 9.5, duration: 0 });
    } else if (Math.abs(latitude) <= MERCATOR_MAX_LATITUDE) {
      instance.jumpTo({ center: mapCenter({ latitude, longitude }) });
    }
    const record = markers.current.get(selectedPointId);
    if (record) acknowledgeObservationMarker(record);
  }, [applyToken, anchor, energyRangeData.selectedGeometries, latitude, longitude, mapState, selectedPointId]);

  useEffect(() => {
    const instance = map.current;
    if (mapState !== 'ready' || !instance) return;
    if (instance.getProjection()?.type !== view) instance.setProjection({ type: view });
    setBoundaryVisibility(instance, showBorders);
  }, [view, mapState, showBorders]);

  useEffect(() => {
    if (mapState === 'ready') map.current?.getSource<GeoJSONSource>(DISTANCE_SOURCE)?.setData(circleData.collection);
  }, [circleData, mapState]);

  useEffect(() => {
    const instance = map.current;
    if (mapState !== 'ready' || !instance) return;
    instance.getSource<GeoJSONSource>(ENERGY_RANGE_SOURCE)?.setData(energyRangeData.collection);
    instance.getSource<GeoJSONSource>(SURFACE_RANGE_SOURCE)?.setData(energyRangeData.surfaceCollection);
    setGlobalCoverageOverlay(instance, energyRangeData.selectedCoversGlobe);
  }, [energyRangeData, mapState]);

  function fitCircles() {
    const instance = map.current;
    const geometries = [
      ...energyRangeData.selectedGeometries,
      ...(circleData.selectedGeometries.length > 0
        ? circleData.selectedGeometries
        : circleData.collection.features.map((feature) => feature.geometry)),
    ];
    const bounds = circleCameraBounds(anchor, geometries);
    if (!bounds || !instance) {
      setFitNotice('현재 거리 원을 한 화면에 맞추기 어렵습니다. 지도를 직접 움직여 보세요.');
      return;
    }
    setFitNotice('');
    instance.fitBounds(bounds, { padding: 62, maxZoom: 11, duration: 0 });
  }

  function zoomBy(delta: number) {
    const instance = map.current;
    if (instance) instance.jumpTo({ zoom: instance.getZoom() + delta });
  }

  const notices = [
    landFailed && (rasterFailed ? '지도 타일과 기본 지리 자료를 불러오지 못해 좌표 격자를 표시합니다.' : '기본 지리 자료를 불러오지 못해 좌표 격자를 표시합니다.'),
    rasterFailed && !landFailed && '지도 타일을 불러오지 못해 기본 지도를 표시합니다.',
    bordersFailed && showBorders && '국경선 자료를 불러오지 못했습니다.',
    countryLabelsFailed && '국가·지역 이름을 불러오지 못했습니다.',
    hasSelectedPoint && fitNotice,
    hasSelectedPoint && Math.abs(latitude) > MERCATOR_MAX_LATITUDE && '지도에서 이 기준점의 위도를 표시할 수 없습니다.',
  ].filter((message): message is string => typeof message === 'string' && message !== '');

  return (
    <div
      className="atlas-map"
      data-map-state={mapState}
      data-map-theme={theme}
      data-map-basemap={basemap}
      data-ring-count={circleData.legend.length}
      data-persistent-rings={circleData.collection.features.length}
      data-energy-rings={energyRangeData.collection.features.length}
      data-energy-radius-km={energyRangeData.selectedRadiusKm ? energyRangeData.selectedRadiusKm.toFixed(4) : '0'}
      data-surface-radius-km={energyRangeData.selectedSurfaceRadiusKm ? energyRangeData.selectedSurfaceRadiusKm.toFixed(4) : '0'}
      data-globe-coverage={String(energyRangeData.selectedCoversGlobe)}
      data-ring-segments={circleData.collection.features.reduce((total, feature) => total + feature.geometry.coordinates.length, 0)}
    >
      <div className="atlas-map__viewport">
        <div className="atlas-map__hud-top">
          <div className="atlas-map__projection" role="group" aria-label="지도 보기">
            <button type="button" aria-pressed={view === 'globe'} onClick={() => onViewChange('globe')}><Globe2 aria-hidden="true" />지구본</button>
            <button type="button" aria-pressed={view === 'mercator'} onClick={() => onViewChange('mercator')}><MapIcon aria-hidden="true" />2D 지도</button>
          </div>
          {onBasemapChange && !customRasterProvider && (
            <div className="atlas-map__basemap" role="group" aria-label="배경 지도 스타일">
              <button type="button" aria-pressed={basemap === 'detailed'} onClick={() => onBasemapChange('detailed')}><Layers aria-hidden="true" />상세</button>
              <button type="button" aria-pressed={basemap === 'satellite'} onClick={() => onBasemapChange('satellite')}><Satellite aria-hidden="true" />위성</button>
              <button type="button" aria-pressed={basemap === 'minimal'} onClick={() => onBasemapChange('minimal')}><Compass aria-hidden="true" />벡터</button>
            </div>
          )}
          {onToggleSurfaceScaling && (
            <div className="atlas-map__law-toggle" role="group" aria-label="물리 확산 법칙 비교">
              <button
                type="button"
                aria-pressed={showSurfaceScaling}
                onClick={onToggleSurfaceScaling}
                title="부피 비례(E¹/³)와 표면적 비례(E¹/²) 반경 차이를 함께 표시"
              >
                <Radar aria-hidden="true" />E¹/² 비교
              </button>
            </div>
          )}
        </div>
        <div className="atlas-map__frame">
          <div ref={host} className="atlas-map__surface" />
          <div className="atlas-map__tools" role="group" aria-label="지도 조작">
            <button type="button" disabled={mapState !== 'ready'} onClick={() => zoomBy(1)} aria-label="확대" title="확대"><Plus aria-hidden="true" /></button>
            <button type="button" disabled={mapState !== 'ready'} onClick={() => zoomBy(-1)} aria-label="축소" title="축소"><Minus aria-hidden="true" /></button>
            <button type="button" disabled={mapState !== 'ready' || selectedPointId === null} onClick={() => map.current?.jumpTo({ center: mapCenter(anchor), zoom: INITIAL_ZOOM, bearing: 0, pitch: 0 })} aria-label="기준점으로 이동" title="기준점으로 이동"><LocateFixed aria-hidden="true" /></button>
            <button type="button" disabled={mapState !== 'ready' || circleData.legend.length === 0} onClick={fitCircles} aria-label="거리 원에 맞춤" title="거리 원에 맞춤"><Scan aria-hidden="true" /></button>
          </div>
          {mapState === 'loading' && <div className="atlas-map__fallback" role="status">지도를 불러오는 중입니다.</div>}
          {mapState === 'unsupported' && <div className="atlas-map__fallback" role="status"><strong>지도를 표시할 수 없습니다.</strong><span>거리 패널의 좌표와 숫자 비교를 사용할 수 있습니다.</span></div>}
          {mapState === 'ready' && (
            <div className="atlas-map__notices" role="status">{notices.map((message) => (
              <span key={message}><TriangleAlert aria-hidden="true" />{message}</span>
            ))}</div>
          )}
        </div>
        {mapState === 'ready' && (circleData.legend.length > 0 || energyPoints.length > 0) && (
          <div className="atlas-map__legend" data-collapsed={String(legendCollapsed)} role="group" aria-label="지도 표시 범례">
            <div className="atlas-map__legend-bar">
              {energyPoints.length > 0 ? (
                <span className="atlas-map__energy-note">
                  <i aria-hidden="true" />
                  E¹/³ 상대 범위
                  {energyRangeData.selectedRadiusKm !== null && (
                    <b>
                      {formatEnergyKm.format(energyRangeData.selectedRadiusKm)} km
                      {energyRangeData.selectedCoversGlobe
                        ? ' · 지구 전 표면 100%'
                        : energyRangeData.selectedEarthFraction >= 0.001
                          ? ` · 지구 ${formatPercent.format(energyRangeData.selectedEarthFraction * 100)}%`
                          : ''}
                    </b>
                  )}
                  {energyRangeData.selectedClamped === 'min' && <b>1 m 미만</b>}
                </span>
              ) : (
                <span className="atlas-map__energy-note">직접 지정한 거리 비교 원</span>
              )}
              <button
                type="button"
                className="atlas-map__legend-toggle"
                aria-expanded={!legendCollapsed}
                aria-label={legendCollapsed ? '범례 펼치기' : '범례 접기'}
                onClick={() => setLegendCollapsed((value) => !value)}
              >
                {legendCollapsed ? <ChevronUp aria-hidden="true" /> : <ChevronDown aria-hidden="true" />}
              </button>
            </div>
            {!legendCollapsed && (
              <div className="atlas-map__legend-details">
                {energyPoints.length > 0 && (
                  <div className="atlas-map__energy-legend">
                    {energyRangeData.selectedRegime && (
                      <span className="atlas-map__regime-badge" data-regime={energyRangeData.selectedRegime.id}>
                        {energyRangeData.selectedRegime.label}
                      </span>
                    )}
                    {showSurfaceScaling && energyRangeData.selectedSurfaceRadiusKm !== null && (
                      <span className="atlas-map__surface-note">
                        <i aria-hidden="true" />
                        E¹/² 표면적 비례
                        <b>
                          {formatEnergyKm.format(energyRangeData.selectedSurfaceRadiusKm)} km
                          {energyRangeData.selectedSurfaceCoversGlobe ? ' (전 표면 도달)' : ''}
                        </b>
                      </span>
                    )}
                    {energyRangeData.selectedBenchmark && (
                      <span className="atlas-map__benchmark-note">
                        근접 기준: {energyRangeData.selectedBenchmark.benchmark.name}
                        {energyRangeData.selectedBenchmark.ratio && ` × ${energyRangeData.selectedBenchmark.ratio}배`}
                      </span>
                    )}
                  </div>
                )}
                {!!circleData.legend.length && <div className="atlas-map__distance-legend">
                  <span>직접 지정한 거리 비교 원 (점선)</span>
                  <ul>{circleData.legend.map((entry) => <li key={entry.id}><i aria-hidden="true" style={{ color: entry.color }} />{entry.distance} km</li>)}</ul>
                </div>}
              </div>
            )}
          </div>
        )}
      </div>
      <footer className="atlas-map__footer">
        <div className="atlas-map__coordinates">
          <MapPin aria-hidden="true" />
          {hasSelectedPoint ? <><span>기준점</span><b>{coordinateLabel(Number(latitude.toFixed(2)), 'N', 'S')}&ensp;{coordinateLabel(Number(longitude.toFixed(2)), 'E', 'W')}</b></> : <span>기준점 없음</span>}
        </div>
        <div className="atlas-map__credits">
          <a href="https://www.naturalearthdata.com/about/terms-of-use/">Made with Natural Earth</a>
          {activeRaster && !rasterFailed && (activeRaster.attributionUrl
            ? <a href={activeRaster.attributionUrl}>{activeRaster.attribution}</a>
            : <span>{activeRaster.attribution}</span>)}
        </div>
      </footer>
    </div>
  );
}

function setBoundaryVisibility(instance: MapLibre, showBorders: boolean) {
  for (const layer of [BORDERS_LAYER, DISPUTED_BORDERS_LAYER]) {
    if (instance.getLayer(layer)) instance.setLayoutProperty(layer, 'visibility', showBorders ? 'visible' : 'none');
  }
}

function setGlobalCoverageOverlay(instance: MapLibre, coversGlobe: boolean) {
  if (instance.getLayer(GLOBAL_COVERAGE_LAYER)) {
    instance.setPaintProperty(GLOBAL_COVERAGE_LAYER, 'background-opacity', coversGlobe ? 0.14 : 0);
  }
}
