import type { FeatureCollection, LineString, MultiLineString } from 'geojson';
import type { LineLayerSpecification, StyleSpecification, SymbolLayerSpecification } from 'maplibre-gl';
import type { MapView } from '../domain/geometry';

export const LAND_SOURCE = 'natural-earth';
export const BORDERS_SOURCE = 'natural-earth-borders';
export const COUNTRY_LABEL_SOURCE = 'natural-earth-country-labels';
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
  space: '#07101b',
  ocean: '#0b1b2b',
  land: '#2b4356',
  shoreline: '#86a4b8',
  grid: '#7296ae',
  gridLabel: '#b1ccdf',
  countryLabel: '#e1ecf4',
  boundary: '#b5cad7',
  circleFallback: '#65e9d5',
};

export function coordinateLabel(degrees: number, positiveHemisphere: string, negativeHemisphere: string): string {
  const hemisphere = degrees === 0 ? '' : degrees > 0 ? positiveHemisphere : negativeHemisphere;
  return `${Math.abs(degrees)}°${hemisphere}`;
}

function graticule(): FeatureCollection<LineString> {
  const features: FeatureCollection<LineString>['features'] = [];
  for (let latitude = -80; latitude <= 80; latitude += 5) {
    for (const west of [-180, -90, 0, 90]) {
      const coordinates = Array.from({ length: 19 }, (_, index) => [west + 5 * index, latitude]);
      features.push({
        type: 'Feature', properties: { major: latitude % 30 === 0, fine: latitude % 10 !== 0, label: coordinateLabel(latitude, 'N', 'S') },
        geometry: { type: 'LineString', coordinates },
      });
    }
  }
  for (let longitude = -180; longitude < 180; longitude += 5) {
    const coordinates = Array.from({ length: 35 }, (_, index) => [longitude, -85 + 5 * index]);
    features.push({
      type: 'Feature', properties: { major: longitude % 30 === 0, fine: longitude % 10 !== 0, label: coordinateLabel(longitude, 'E', 'W') },
      geometry: { type: 'LineString', coordinates },
    });
  }
  return { type: 'FeatureCollection', features };
}

const grid = graticule();
const internationalBoundary = 'International boundary (verify)';
const boundaryPaint: LineLayerSpecification['paint'] = {
  'line-color': colors.boundary,
  'line-opacity': 0.65,
  'line-width': ['interpolate', ['linear'], ['zoom'], 0, 0.55, 3.5, 0.85, 8, 1.25, 12, 1.65],
};

const gridLabelLayout: SymbolLayerSpecification['layout'] = {
  'symbol-placement': 'line',
  'symbol-spacing': 290,
  'text-field': ['get', 'label'],
  'text-font': ['monospace'],
  'text-rotation-alignment': 'viewport',
  'text-offset': [0, -0.65],
  'text-size': 11,
  'text-padding': 12,
};

const gridLabelPaint: SymbolLayerSpecification['paint'] = {
  'text-color': colors.gridLabel,
  'text-opacity': 0.9,
  'text-halo-color': colors.ocean,
  'text-halo-width': 1.4,
};

export function createMapStyle(view: MapView, landUrl: string, raster: RasterProvider | null): StyleSpecification {
  const empty: FeatureCollection<MultiLineString> = { type: 'FeatureCollection', features: [] };
  const style: StyleSpecification = {
    version: 8,
    projection: { type: view },
    sources: {
      [LAND_SOURCE]: { type: 'geojson', data: landUrl, tolerance: 0.3 },
      [BORDERS_SOURCE]: { type: 'geojson', data: new URL('borders.geojson', landUrl).href, tolerance: 0.3 },
      [COUNTRY_LABEL_SOURCE]: { type: 'geojson', data: new URL('country-labels.geojson', landUrl).href },
      [GRID_SOURCE]: { type: 'geojson', data: grid },
      [DISTANCE_SOURCE]: { type: 'geojson', data: empty, tolerance: 0, maxzoom: 16 },
    },
    sky: { 'sky-color': colors.space, 'horizon-color': colors.ocean, 'fog-color': colors.ocean, 'fog-ground-blend': 0 },
    layers: [
      { id: 'ocean', type: 'background', paint: { 'background-color': colors.ocean } },
      { id: 'land-fill', type: 'fill', source: LAND_SOURCE, paint: { 'fill-color': colors.land } },
      { id: 'shoreline', type: 'line', source: LAND_SOURCE, paint: { 'line-color': colors.shoreline, 'line-opacity': 0.74, 'line-width': ['interpolate', ['linear'], ['zoom'], 0, 0.6, 5, 1, 12, 1.25] } },
      { id: GRID_SOURCE, type: 'line', source: GRID_SOURCE, filter: ['!', ['get', 'fine']], paint: { 'line-color': colors.grid, 'line-opacity': ['case', ['get', 'major'], 0.39, 0.25], 'line-width': 0.75 } },
      { id: 'coordinate-grid-detail', type: 'line', source: GRID_SOURCE, minzoom: 4.5, filter: ['get', 'fine'], paint: { 'line-color': colors.grid, 'line-opacity': 0.15, 'line-width': 0.75 } },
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
      { id: 'coordinate-label-overview', type: 'symbol', source: GRID_SOURCE, maxzoom: 2.8, filter: ['get', 'major'], layout: gridLabelLayout, paint: gridLabelPaint },
      { id: 'coordinate-label-local', type: 'symbol', source: GRID_SOURCE, minzoom: 2.8, maxzoom: 9.5, filter: ['!', ['get', 'fine']], layout: gridLabelLayout, paint: gridLabelPaint },
      {
        id: 'country-labels', type: 'symbol', source: COUNTRY_LABEL_SOURCE,
        filter: ['all', ['>=', ['zoom'], ['get', 'minZoom']], ['<=', ['zoom'], ['get', 'maxZoom']]],
        layout: {
          'symbol-sort-key': ['get', 'rank'],
          'text-field': ['get', 'name'],
          'text-font': ['Pretendard Variable', 'Malgun Gothic', 'Apple SD Gothic Neo', 'sans-serif'],
          'text-size': ['interpolate', ['linear'], ['zoom'], 0, 10, 3.5, 14, 8, 15],
          'text-variable-anchor': ['left', 'right', 'bottom', 'top'],
          'text-radial-offset': 0.5,
          'text-max-width': 12,
          'text-padding': 4,
        },
        paint: { 'text-color': colors.countryLabel, 'text-halo-color': colors.ocean, 'text-halo-width': 1.5 },
      },
      {
        id: 'distance-halo', type: 'line', source: DISTANCE_SOURCE,
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': ['coalesce', ['get', 'color'], colors.circleFallback], 'line-opacity': 0.13, 'line-width': 4, 'line-blur': 1.5 },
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
