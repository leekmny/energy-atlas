import type { FeatureCollection, LineString, MultiLineString } from 'geojson';
import type { LineLayerSpecification, StyleSpecification } from 'maplibre-gl';
import type { MapView } from '../domain/geometry';

export const LAND_SOURCE = 'natural-earth';
export const BORDERS_SOURCE = 'natural-earth-borders';
export const BORDERS_LAYER = 'country-borders';
export const DISPUTED_BORDERS_LAYER = 'disputed-borders';
export const GRID_SOURCE = 'coordinate-grid';
export const RASTER_SOURCE = 'external-tiles';
export const RASTER_LAYER = 'external-basemap';
export const DISTANCE_SOURCE = 'manual-distance-circles';

type RasterProvider = { tileUrl: string; attribution: string; attributionUrl?: string };

function isAllowedUrl(raw: string) {
  try {
    const url = new URL(raw);
    return url.protocol === 'https:' || (url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname));
  } catch {
    return false;
  }
}

export function getRasterProvider(): RasterProvider | null {
  const tileUrl = import.meta.env.VITE_MAP_TILE_URL?.trim();
  const attribution = import.meta.env.VITE_MAP_TILE_ATTRIBUTION?.trim();
  const attributionUrl = import.meta.env.VITE_MAP_TILE_ATTRIBUTION_URL?.trim();
  if (!tileUrl || !attribution || !isAllowedUrl(tileUrl) || !['{z}', '{x}', '{y}'].every((part) => tileUrl.includes(part))) return null;
  return { tileUrl, attribution, attributionUrl: attributionUrl && isAllowedUrl(attributionUrl) ? attributionUrl : undefined };
}

const colors = {
  space: '#080e16',
  ocean: '#101f2a',
  land: '#2b3a43',
  shoreline: '#63747b',
  grid: '#7b9aa2',
  circleFallback: '#65e9d5',
};

function graticule(): FeatureCollection<LineString> {
  const features: FeatureCollection<LineString>['features'] = [];
  for (let latitude = -80; latitude <= 80; latitude += 10) {
    for (const west of [-180, -90, 0, 90]) {
      const coordinates = Array.from({ length: 19 }, (_, index) => [west + 5 * index, latitude]);
      features.push({ type: 'Feature', properties: { major: latitude % 30 === 0 }, geometry: { type: 'LineString', coordinates } });
    }
  }
  for (let longitude = -180; longitude < 180; longitude += 10) {
    const coordinates = Array.from({ length: 35 }, (_, index) => [longitude, -85 + 5 * index]);
    features.push({ type: 'Feature', properties: { major: longitude % 30 === 0 }, geometry: { type: 'LineString', coordinates } });
  }
  return { type: 'FeatureCollection', features };
}

const grid = graticule();
const internationalBoundary = 'International boundary (verify)';
const boundaryPaint: LineLayerSpecification['paint'] = {
  'line-color': '#b8c4c8',
  'line-opacity': 0.68,
  'line-width': ['interpolate', ['linear'], ['zoom'], 0, 0.55, 6, 1.2, 12, 1.65],
};

export function createMapStyle(view: MapView, landUrl: string, raster: RasterProvider | null): StyleSpecification {
  const empty: FeatureCollection<MultiLineString> = { type: 'FeatureCollection', features: [] };
  const style: StyleSpecification = {
    version: 8,
    projection: { type: view },
    sources: {
      [LAND_SOURCE]: { type: 'geojson', data: landUrl, tolerance: 0.3 },
      [BORDERS_SOURCE]: { type: 'geojson', data: new URL('borders.geojson', landUrl).href, tolerance: 0.3 },
      [GRID_SOURCE]: { type: 'geojson', data: grid },
      [DISTANCE_SOURCE]: { type: 'geojson', data: empty, tolerance: 0, maxzoom: 16 },
    },
    sky: { 'sky-color': colors.space, 'horizon-color': colors.ocean, 'fog-color': colors.ocean, 'fog-ground-blend': 0 },
    layers: [
      { id: 'ocean', type: 'background', paint: { 'background-color': colors.ocean } },
      { id: 'land-fill', type: 'fill', source: LAND_SOURCE, paint: { 'fill-color': colors.land } },
      { id: 'shoreline', type: 'line', source: LAND_SOURCE, paint: { 'line-color': colors.shoreline, 'line-opacity': 0.54, 'line-width': 0.8 } },
      { id: GRID_SOURCE, type: 'line', source: GRID_SOURCE, paint: { 'line-color': colors.grid, 'line-opacity': ['case', ['get', 'major'], 0.25, 0.14], 'line-width': 0.75 } },
      {
        id: BORDERS_LAYER, type: 'line', source: BORDERS_SOURCE,
        filter: ['==', ['get', 'boundaryClass'], internationalBoundary],
        paint: boundaryPaint,
      },
      {
        id: DISPUTED_BORDERS_LAYER, type: 'line', source: BORDERS_SOURCE,
        filter: ['!=', ['get', 'boundaryClass'], internationalBoundary],
        paint: { ...boundaryPaint, 'line-dasharray': [2.5, 2] },
      },
      {
        id: 'distance-halo', type: 'line', source: DISTANCE_SOURCE,
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': ['coalesce', ['get', 'color'], colors.circleFallback], 'line-opacity': 0.21, 'line-width': 6, 'line-blur': 2 },
      },
      {
        id: 'distance-outline', type: 'line', source: DISTANCE_SOURCE,
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': ['coalesce', ['get', 'color'], colors.circleFallback], 'line-opacity': 0.94, 'line-width': 1.6 },
      },
    ],
  };
  if (raster) {
    style.sources[RASTER_SOURCE] = { type: 'raster', tiles: [raster.tileUrl], tileSize: 256, maxzoom: 19 };
    style.layers.splice(3, 0, {
      id: RASTER_LAYER, type: 'raster', source: RASTER_SOURCE,
      paint: { 'raster-opacity': 0.68, 'raster-saturation': -0.6, 'raster-brightness-max': 0.74, 'raster-fade-duration': 0 },
    });
  }
  return style;
}
