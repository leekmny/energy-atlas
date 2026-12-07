import { useEffect, useMemo, useRef, useState } from 'react';
import type { FeatureCollection, MultiLineString } from 'geojson';
import { Map as MapLibre, Marker, ScaleControl, setWorkerUrl, type GeoJSONSource } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import { circleCameraBounds, distanceCircle, MERCATOR_MAX_LATITUDE, type Anchor, type MapView } from '../domain/geometry';
import { createMapStyle, DISTANCE_SOURCE, getRasterProvider, GRID_SOURCE, LAND_SOURCE, RASTER_LAYER, RASTER_SOURCE } from './mapProvider';
import './map.css';

type ManualDistance = { id: string; raw: string; color: string; visible: boolean };

type AtlasMapProps = {
  anchor: Anchor;
  distances: ManualDistance[];
  view: MapView;
  onAnchorChange: (anchor: Anchor) => void;
  onViewChange: (view: MapView) => void;
};

const INITIAL_ZOOM = 3.55;
const rasterProvider = getRasterProvider();
const formatKm = new Intl.NumberFormat('ko-KR', { maximumSignificantDigits: 6 });
setWorkerUrl(workerUrl);

function mapCenter(anchor: Anchor): [number, number] {
  return [anchor.longitude, Math.min(Math.max(anchor.latitude, -MERCATOR_MAX_LATITUDE), MERCATOR_MAX_LATITUDE)];
}

export function AtlasMap({ anchor, distances, view, onAnchorChange, onViewChange }: AtlasMapProps) {
  const host = useRef<HTMLDivElement>(null);
  const map = useRef<MapLibre>(null);
  const marker = useRef<Marker>(null);
  const localSelection = useRef<Anchor>(null);
  const latest = useRef({ anchor, view, onAnchorChange });
  const [mapState, setMapState] = useState<'loading' | 'ready' | 'unsupported'>('loading');
  const [landFailed, setLandFailed] = useState(false);
  const [rasterFailed, setRasterFailed] = useState(false);
  const [fitNotice, setFitNotice] = useState('');

  useEffect(() => {
    latest.current = { anchor, view, onAnchorChange };
  }, [anchor, view, onAnchorChange]);

  useEffect(() => {
    if (!host.current) return;

    const starting = latest.current;
    let instance: MapLibre;
    try {
      const landUrl = new URL(`${import.meta.env.BASE_URL}data/land.geojson`, window.location.href).href;
      instance = new MapLibre({
        container: host.current,
        style: createMapStyle(starting.view, landUrl, rasterProvider),
        center: mapCenter(starting.anchor),
        zoom: INITIAL_ZOOM,
        minZoom: 0,
        maxZoom: 16,
        pitchWithRotate: false,
        dragRotate: false,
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

    const pin = document.createElement('div');
    pin.className = 'atlas-map__marker';
    pin.title = '관찰 기준점 · 드래그하여 이동';
    pin.setAttribute('aria-label', '관찰 기준점');
    const mapMarker = new Marker({ element: pin, draggable: true });
    marker.current = mapMarker;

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
      if (rasterUnavailable && instance.getLayer(RASTER_LAYER)) instance.setLayoutProperty(RASTER_LAYER, 'visibility', 'none');
    });
    instance.on('webglcontextlost', () => { webglReady = false; updateMapState(); });
    instance.on('webglcontextrestored', () => { webglReady = true; updateMapState(); });

    function changeAnchor(latitude: number, longitude: number) {
      if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return;
      const next = { latitude, longitude };
      localSelection.current = next;
      latest.current.onAnchorChange(next);
    }

    instance.on('click', (event) => {
      if (latest.current.view === 'globe') {
        const projected = instance.project(event.lngLat);
        if (projected.dist(event.point) > 4) return;
      }
      const point = event.lngLat.wrap();
      changeAnchor(point.lat, point.lng);
    });
    mapMarker.on('dragend', () => {
      const point = mapMarker.getLngLat().wrap();
      changeAnchor(point.lat, point.lng);
    });
    instance.addControl(new ScaleControl({ unit: 'metric', maxWidth: 110 }), 'bottom-right');

    return () => {
      active = false;
      mapMarker.remove();
      instance.remove();
      map.current = null;
      marker.current = null;
    };
  }, []);

  const circleData = useMemo(() => {
    const collection: FeatureCollection<MultiLineString, { color: string }> = { type: 'FeatureCollection', features: [] };
    const legend: { id: string; color: string; distance: string }[] = [];
    for (const entry of distances) {
      if (!entry.visible) continue;
      const circle = distanceCircle(anchor, entry.raw, view);
      if (circle.status !== 'available') continue;
      collection.features.push({ type: 'Feature', id: entry.id, properties: { color: entry.color }, geometry: circle.boundary });
      legend.push({ id: entry.id, color: entry.color, distance: formatKm.format(circle.distanceKm) });
    }
    return { collection, legend };
  }, [anchor, distances, view]);

  useEffect(() => {
    const instance = map.current;
    const mapMarker = marker.current;
    if (!instance || !mapMarker || mapState !== 'ready') return;
    if (Math.abs(anchor.latitude) <= MERCATOR_MAX_LATITUDE) mapMarker.setLngLat(mapCenter(anchor)).addTo(instance);
    else mapMarker.remove();

    const fromMap = localSelection.current;
    if (fromMap?.latitude !== anchor.latitude || fromMap?.longitude !== anchor.longitude) instance.jumpTo({ center: mapCenter(anchor) });
    localSelection.current = null;
  }, [anchor, mapState]);

  useEffect(() => {
    if (mapState === 'ready') map.current?.setProjection({ type: view });
  }, [view, mapState]);

  useEffect(() => {
    if (mapState === 'ready') map.current?.getSource<GeoJSONSource>(DISTANCE_SOURCE)?.setData(circleData.collection);
  }, [circleData, mapState]);

  function fitCircles() {
    const instance = map.current;
    const bounds = circleCameraBounds(anchor, circleData.collection.features.map((feature) => feature.geometry));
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

  return (
    <div className="atlas-map" data-map-state={mapState} data-ring-count={circleData.legend.length} data-ring-segments={circleData.collection.features.reduce((total, feature) => total + feature.geometry.coordinates.length, 0)}>
      <div ref={host} className="atlas-map__surface" />
      <div className="atlas-map__projection" role="group" aria-label="지도 보기">
        <button type="button" aria-pressed={view === 'globe'} onClick={() => onViewChange('globe')}>지구본</button>
        <button type="button" aria-pressed={view === 'mercator'} onClick={() => onViewChange('mercator')}>2D 지도</button>
      </div>
      <div className="atlas-map__tools" role="group" aria-label="지도 조작">
        <button type="button" disabled={mapState !== 'ready'} onClick={() => zoomBy(1)} aria-label="확대" title="확대">+</button>
        <button type="button" disabled={mapState !== 'ready'} onClick={() => zoomBy(-1)} aria-label="축소" title="축소">−</button>
        <button type="button" disabled={mapState !== 'ready'} onClick={() => map.current?.jumpTo({ center: mapCenter(anchor), zoom: INITIAL_ZOOM, bearing: 0, pitch: 0 })} aria-label="기준점으로 이동" title="기준점으로 이동">⌖</button>
        <button type="button" disabled={mapState !== 'ready' || circleData.legend.length === 0} onClick={fitCircles} aria-label="거리 원에 맞춤" title="거리 원에 맞춤">⛶</button>
      </div>
      {mapState === 'loading' && <div className="atlas-map__fallback" role="status">지도를 불러오는 중입니다.</div>}
      {mapState === 'unsupported' && <div className="atlas-map__fallback" role="status"><strong>지도를 표시할 수 없습니다.</strong><span>거리 패널의 좌표와 숫자 비교를 사용할 수 있습니다.</span></div>}
      {mapState === 'ready' && (
        <>
          <div className="atlas-map__notices" role="status">
            {landFailed && <span>{rasterFailed ? '지도 타일과 기본 지리 자료를 불러오지 못해 좌표 격자를 표시합니다.' : '기본 지리 자료를 불러오지 못해 좌표 격자를 표시합니다.'}</span>}
            {rasterFailed && !landFailed && <span>지도 타일을 불러오지 못해 기본 지도를 표시합니다.</span>}
            {fitNotice && <span>{fitNotice}</span>}
            {Math.abs(anchor.latitude) > MERCATOR_MAX_LATITUDE && <span>지도에서 이 기준점의 위도를 표시할 수 없습니다.</span>}
          </div>
          {!!circleData.legend.length && <div className="atlas-map__legend" aria-label="거리 원 범례">
            <span>직접 지정한 거리 비교 원</span>
            <ul>{circleData.legend.map((entry) => <li key={entry.id}><i aria-hidden="true" style={{ color: entry.color }} />{entry.distance} km</li>)}</ul>
          </div>}
        </>
      )}
      <div className="atlas-map__credits">
        <a href="https://www.naturalearthdata.com/about/terms-of-use/">Made with Natural Earth</a>
        {rasterProvider && !rasterFailed && (rasterProvider.attributionUrl
          ? <a href={rasterProvider.attributionUrl}>{rasterProvider.attribution}</a>
          : <span>{rasterProvider.attribution}</span>)}
      </div>
    </div>
  );
}
