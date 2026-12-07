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
export const ENERGY_RANGE_SOURCE = 'energy-scale-circles';
export const SURFACE_RANGE_SOURCE = 'surface-scale-circles';
export const GLOBAL_COVERAGE_LAYER = 'planetary-coverage-overlay';

export type AtlasTheme = 'dark' | 'light';
export type MapBasemap = 'detailed' | 'satellite' | 'minimal';

export type RasterProvider = {
  tileUrl: string;
  tiles?: string[];
  attribution: string;
  attributionUrl?: string;
  kind?: 'custom' | 'detailed' | 'satellite';
};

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
  return {
    tileUrl,
    attribution,
    attributionUrl: attributionUrl && isAllowedUrl(attributionUrl) ? attributionUrl : undefined,
    kind: 'custom',
  };
}

export function resolveBasemapProvider(
  basemap: MapBasemap,
  theme: AtlasTheme,
  customRaster: RasterProvider | null,
): RasterProvider | null {
  if (basemap === 'minimal') return null;
  if (customRaster) return customRaster;
  if (basemap === 'satellite') {
    return {
      tileUrl: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      attribution: 'Tiles © Esri',
      attributionUrl: 'https://www.esri.com/',
      kind: 'satellite',
    };
  }
  const canvasLayer = theme === 'light' ? 'World_Light_Gray_Base' : 'World_Dark_Gray_Base';
  const tileUrl = `https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/${canvasLayer}/MapServer/tile/{z}/{y}/{x}`;
  return {
    tileUrl,
    attribution: 'Tiles © Esri — Esri, HERE, Garmin, OpenStreetMap contributors',
    attributionUrl: 'https://www.esri.com/',
    kind: 'detailed',
  };
}

const palettes: Record<AtlasTheme, {
  space: string;
  horizon: string;
  ocean: string;
  land: string;
  shoreline: string;
  grid: string;
  gridLabel: string;
  countryLabel: string;
  countryHalo: string;
  boundary: string;
  circleFallback: string;
}> = {
  dark: {
    space: '#04080f',
    horizon: '#174463',
    ocean: '#081320',
    land: '#1c2d3d',
    shoreline: '#5f87a3',
    grid: '#4f7a96',
    gridLabel: '#8fb4ce',
    countryLabel: '#dceaf6',
    countryHalo: '#07111d',
    boundary: '#7da2ba',
    circleFallback: '#38e8c6',
  },
  light: {
    space: '#dbe6f2',
    horizon: '#f7fbff',
    ocean: '#d7e5f2',
    land: '#f3f6f9',
    shoreline: '#647c93',
    grid: '#647b91',
    gridLabel: '#3b5268',
    countryLabel: '#0f172a',
    countryHalo: '#f8fafc',
    boundary: '#475569',
    circleFallback: '#0d9488',
  },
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

export function createMapStyle(
  view: MapView,
  landUrl: string,
  raster: RasterProvider | null,
  options?: { theme?: AtlasTheme },
): StyleSpecification {
  const theme = options?.theme ?? 'dark';
  const colors = palettes[theme];
  const empty: FeatureCollection<MultiLineString> = { type: 'FeatureCollection', features: [] };
  const isSatellite = raster?.kind === 'satellite';
  const labelColor = isSatellite ? '#f1f5f9' : colors.countryLabel;
  const labelHalo = isSatellite ? '#07111d' : colors.countryHalo;
  const gridColor = isSatellite ? '#9ec5df' : colors.grid;
  const boundaryColor = isSatellite ? '#d4e6f5' : colors.boundary;

  const boundaryPaint: LineLayerSpecification['paint'] = {
    'line-color': boundaryColor,
    'line-opacity': raster ? 0.56 : 0.72,
    'line-width': ['interpolate', ['linear'], ['zoom'], 0, 0.55, 3.5, 0.9, 8, 1.3, 12, 1.7],
  };

  const gridLabelPaint: SymbolLayerSpecification['paint'] = {
    'text-color': isSatellite ? '#d5e7f5' : colors.gridLabel,
    'text-opacity': raster ? 0.78 : 0.9,
    'text-halo-color': labelHalo,
    'text-halo-width': 1.5,
  };

  const style: StyleSpecification = {
    version: 8,
    projection: { type: view },
    sources: {
      [LAND_SOURCE]: { type: 'geojson', data: landUrl, tolerance: 0.3 },
      [BORDERS_SOURCE]: { type: 'geojson', data: new URL('borders.geojson', landUrl).href, tolerance: 0.3 },
      [COUNTRY_LABEL_SOURCE]: { type: 'geojson', data: new URL('country-labels.geojson', landUrl).href },
      [GRID_SOURCE]: { type: 'geojson', data: grid },
      [DISTANCE_SOURCE]: { type: 'geojson', data: empty, tolerance: 0, maxzoom: 16 },
      [ENERGY_RANGE_SOURCE]: { type: 'geojson', data: empty, tolerance: 0, maxzoom: 16 },
      [SURFACE_RANGE_SOURCE]: { type: 'geojson', data: empty, tolerance: 0, maxzoom: 16 },
    },
    sky: {
      'sky-color': colors.space,
      'horizon-color': colors.horizon,
      'fog-color': colors.ocean,
      'fog-ground-blend': 0,
      'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, theme === 'dark' ? 0.85 : 0.65, 5, 0],
    },
    layers: [
      { id: 'ocean', type: 'background', paint: { 'background-color': colors.ocean } },
      { id: 'land-fill', type: 'fill', source: LAND_SOURCE, paint: { 'fill-color': colors.land } },
      { id: 'shoreline', type: 'line', source: LAND_SOURCE, paint: { 'line-color': colors.shoreline, 'line-opacity': 0.74, 'line-width': ['interpolate', ['linear'], ['zoom'], 0, 0.6, 5, 1, 12, 1.25] } },
      { id: GRID_SOURCE, type: 'line', source: GRID_SOURCE, filter: ['!', ['get', 'fine']], paint: { 'line-color': gridColor, 'line-opacity': ['case', ['get', 'major'], raster ? 0.28 : 0.4, raster ? 0.16 : 0.25], 'line-width': 0.75 } },
      { id: 'coordinate-grid-detail', type: 'line', source: GRID_SOURCE, minzoom: 4.5, filter: ['get', 'fine'], paint: { 'line-color': gridColor, 'line-opacity': raster ? 0.1 : 0.16, 'line-width': 0.75 } },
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
          'text-size': ['interpolate', ['linear'], ['zoom'], 0, 10, 3.5, 13.5, 8, 15],
          'text-variable-anchor': ['left', 'right', 'bottom', 'top'],
          'text-radial-offset': 0.5,
          'text-max-width': 12,
          'text-padding': 4,
        },
        paint: { 'text-color': labelColor, 'text-halo-color': labelHalo, 'text-halo-width': 1.6 },
      },
      {
        id: GLOBAL_COVERAGE_LAYER,
        type: 'background',
        paint: {
          'background-color': colors.circleFallback,
          'background-opacity': 0,
        },
      },
      {
        id: 'distance-halo', type: 'line', source: DISTANCE_SOURCE,
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': ['coalesce', ['get', 'color'], colors.circleFallback],
          'line-opacity': ['case', ['==', ['get', 'selected'], false], 0.06, 0.11],
          'line-width': 3.5,
          'line-blur': 1.5,
        },
      },
      {
        id: 'distance-outline', type: 'line', source: DISTANCE_SOURCE,
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': ['coalesce', ['get', 'color'], colors.circleFallback],
          'line-opacity': ['case', ['==', ['get', 'selected'], false], 0.34, 0.62],
          'line-width': ['case', ['==', ['get', 'selected'], false], 1.1, 1.35],
          'line-dasharray': [5, 4],
        },
      },
      {
        id: 'energy-range-glow', type: 'line', source: ENERGY_RANGE_SOURCE,
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': ['coalesce', ['get', 'color'], colors.circleFallback],
          'line-opacity': ['case', ['==', ['get', 'selected'], false], 0.24, 0.38],
          'line-width': ['case', ['==', ['get', 'tier'], 'outer'], 14, 9],
          'line-blur': 6,
        },
      },
      {
        id: 'energy-range-band', type: 'line', source: ENERGY_RANGE_SOURCE,
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': ['coalesce', ['get', 'color'], colors.circleFallback],
          'line-opacity': ['case', ['==', ['get', 'selected'], false], 0.38, 0.56],
          'line-width': ['case', ['==', ['get', 'tier'], 'outer'], 4.2, 2.6],
          'line-blur': 1,
        },
      },
      {
        id: 'energy-range-outline', type: 'line', source: ENERGY_RANGE_SOURCE,
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': ['coalesce', ['get', 'color'], colors.circleFallback],
          'line-opacity': ['case', ['==', ['get', 'selected'], false], 0.84, 0.98],
          'line-width': ['case', ['==', ['get', 'tier'], 'outer'], 2.4, 1.5],
        },
      },
      {
        id: 'surface-range-glow', type: 'line', source: SURFACE_RANGE_SOURCE,
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': ['coalesce', ['get', 'color'], '#a78bfa'],
          'line-opacity': ['case', ['==', ['get', 'selected'], false], 0.18, 0.3],
          'line-width': 10,
          'line-blur': 5,
        },
      },
      {
        id: 'surface-range-outline', type: 'line', source: SURFACE_RANGE_SOURCE,
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': ['coalesce', ['get', 'color'], '#a78bfa'],
          'line-opacity': ['case', ['==', ['get', 'selected'], false], 0.65, 0.94],
          'line-width': ['case', ['==', ['get', 'selected'], false], 1.5, 2.2],
          'line-dasharray': [8, 5],
        },
      },
    ],
  };

  if (raster) {
    style.sources[RASTER_SOURCE] = {
      type: 'raster',
      tiles: raster.tiles ?? [raster.tileUrl],
      tileSize: 256,
      maxzoom: 19,
    };
    const rasterPaint = raster.kind === 'detailed'
      ? { 'raster-opacity': 0.94, 'raster-fade-duration': 120 }
      : raster.kind === 'satellite'
        ? { 'raster-opacity': 0.96, 'raster-saturation': -0.15, 'raster-contrast': 0.06, 'raster-fade-duration': 120 }
        : { 'raster-opacity': 0.72, 'raster-saturation': -0.5, 'raster-brightness-max': 0.78, 'raster-fade-duration': 0 };
    style.layers.splice(3, 0, {
      id: RASTER_LAYER,
      type: 'raster',
      source: RASTER_SOURCE,
      paint: rasterPaint,
    });
  }
  return style;
}
