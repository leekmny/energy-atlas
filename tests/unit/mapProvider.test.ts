import { readFileSync } from 'node:fs';
import type { FeatureCollection, LineString, MultiLineString, Point } from 'geojson';
import { describe, expect, it } from 'vitest';
import { createMapStyle } from '../../src/features/mapProvider';

describe('Natural Earth 국경선', () => {
  it('국제 경계와 기타 경계선에 필요한 원본 선형 좌표를 포함한다', () => {
    const path = new URL('../../public/data/borders.geojson', import.meta.url);
    const data: FeatureCollection<LineString | MultiLineString, { boundaryClass: string }> =
      JSON.parse(readFileSync(path, 'utf8'));

    expect(data.type).toBe('FeatureCollection');
    expect(data.features).toHaveLength(331);
    expect(data.features.filter(({ properties }) =>
      properties.boundaryClass === 'International boundary (verify)')).toHaveLength(300);

    const lines = data.features.flatMap(({ geometry }) =>
      geometry.type === 'LineString' ? [geometry.coordinates] : geometry.coordinates);
    expect(lines.every((line) => line.length >= 2)).toBe(true);
    expect(lines.flat().every(([longitude, latitude]) =>
      longitude !== undefined && latitude !== undefined &&
      Math.abs(longitude) <= 180 && Math.abs(latitude) <= 90)).toBe(true);
    expect(lines.every((line) => line.slice(1).every(([longitude], index) =>
      Math.abs((longitude ?? Infinity) - (line[index]?.[0] ?? Infinity)) <= 180))).toBe(true);
  });

  it.each(['globe', 'mercator'] as const)('%s 투영에서 국경선을 배경 위와 거리 원 아래에 표시한다', (view) => {
    const url = 'https://example.test/energy-atlas/data/';
    const style = createMapStyle(view, url + 'land.geojson', {
      tileUrl: 'https://tiles.example.test/{z}/{x}/{y}.png',
      attribution: 'Test tiles',
    });
    const layers = style.layers.map(({ id }) => id);
    const border = layers.indexOf('country-borders');
    const disputedBorder = layers.indexOf('disputed-borders');

    expect(style.sources['natural-earth-borders']).toMatchObject({ type: 'geojson', data: url + 'borders.geojson' });
    expect(border).toBeGreaterThan(layers.indexOf('external-basemap'));
    expect(disputedBorder).toBeGreaterThan(border);
    expect(disputedBorder).toBeLessThan(layers.indexOf('distance-halo'));
  });
});

describe('Natural Earth 국가 이름', () => {
  it('한국어 이름과 원본 위치·표시 축척을 보존한다', () => {
    const url = new URL('../../public/data/country-labels.geojson', import.meta.url);
    type Label = { name: string; rank: number; minZoom: number; maxZoom: number };
    const data: FeatureCollection<Point, Label> = JSON.parse(readFileSync(url, 'utf8'));
    expect(data.type).toBe('FeatureCollection');
    expect(data.features).toHaveLength(177);
    expect(new Set(data.features.map(({ id }) => id)).size).toBe(177);
    expect(data.features.every(({ geometry, properties: label }) =>
      geometry.type === 'Point' && geometry.coordinates.length === 2 &&
      Math.abs(geometry.coordinates[0] ?? Infinity) <= 180 && Math.abs(geometry.coordinates[1] ?? Infinity) <= 90 &&
      !!label.name && Number.isInteger(label.rank) && Number.isFinite(label.minZoom) && label.minZoom <= label.maxZoom)).toBe(true);

    const find = (id: string) => data.features.find((feature) => feature.id === id);
    expect(find('KOR')).toMatchObject({ properties: { name: '대한민국', rank: 2, minZoom: 2.5, maxZoom: 7 }, geometry: { coordinates: [128.129504, 36.384924] } });
    expect(find('JPN')?.properties.name).toBe('일본');
    expect(find('CHN')?.properties.name).toBe('중화인민공화국');
  });

  it('로컬 파일과 글꼴로 이름을 표시한다', () => {
    const style = createMapStyle('globe', 'https://example.test/atlas/data/land.geojson', null);
    expect(style.sources['natural-earth-country-labels']).toMatchObject({ type: 'geojson', data: 'https://example.test/atlas/data/country-labels.geojson' });
    expect(style.layers.find(({ id }) => id === 'country-labels')).toMatchObject({ type: 'symbol', source: 'natural-earth-country-labels' });
    expect(style.glyphs).toBeUndefined();
  });
});
