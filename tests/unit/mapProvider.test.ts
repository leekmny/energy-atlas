import { readFileSync } from 'node:fs';
import type { FeatureCollection, LineString, MultiLineString } from 'geojson';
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
