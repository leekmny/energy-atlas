import { describe, expect, it } from 'vitest';
import { circleCameraBounds, distanceCircle, EARTH_RADIUS_KM, geodesicDistanceKm, sphereCap } from '../../src/domain/geometry';

describe('WGS84 거리 비교 원', () => {
  it('GeographicLib 공식 예제의 Wellington–Salamanca 거리를 재현한다', () => {
    const wellington = { latitude: -41.32, longitude: 174.81 };
    const salamanca = { latitude: 40.96, longitude: -5.5 };
    expect(geodesicDistanceKm(wellington, salamanca)).toBeCloseTo(19_959.679267, 6);
  });

  it('날짜변경선 양쪽의 표본을 끊어 표시하고 요청한 거리를 유지한다', () => {
    const anchor = { latitude: 10, longitude: 179.75 };
    const circle = distanceCircle(anchor, '500', 'mercator');
    expect(circle.status).toBe('available');
    if (circle.status !== 'available') return;

    expect(circle.boundary.coordinates).toHaveLength(2);
    const seam: number[] = [];
    for (const part of circle.boundary.coordinates) {
      for (const [index, position] of part.entries()) {
        const [longitude = NaN, latitude = NaN] = position;
        const previousLongitude = part[index - 1]?.[0];
        expect(Math.abs(longitude)).toBeLessThanOrEqual(180);
        if (previousLongitude !== undefined) expect(Math.abs(longitude - previousLongitude)).toBeLessThan(180);
        if (Math.abs(longitude) === 180) seam.push(longitude);
        expect(geodesicDistanceKm(anchor, { latitude, longitude })).toBeCloseTo(500, 5);
      }
    }
    expect(seam.sort((a, b) => a - b)).toEqual([-180, -180, 180, 180]);
  });

  it('기준점을 옮겨도 요청한 거리의 표본으로 다시 그린다', () => {
    for (const anchor of [{ latitude: 37.5665, longitude: 126.978 }, { latitude: -54, longitude: 35 }]) {
      const circle = distanceCircle(anchor, '100', 'globe');
      expect(circle.status).toBe('available');
      if (circle.status !== 'available') continue;
      expect(circle.areaKm2).toBeGreaterThan(31_000);
      expect(circle.areaKm2).toBeLessThan(32_000);
      for (const [longitude = NaN, latitude = NaN] of circle.boundary.coordinates.flat()) {
        expect(geodesicDistanceKm(anchor, { latitude, longitude })).toBeCloseTo(100, 6);
      }
    }
  });

  it('날짜변경선에 걸친 원을 경도 360도 전체로 확대하지 않는다', () => {
    const anchor = { latitude: 0, longitude: 179.9 };
    const circle = distanceCircle(anchor, '500', 'mercator');
    expect(circle.status).toBe('available');
    if (circle.status !== 'available') return;
    const bounds = circleCameraBounds(anchor, [circle.boundary]);
    expect(bounds).not.toBeNull();
    if (!bounds) return;
    expect(bounds[0][0]).toBeGreaterThan(175);
    expect(bounds[1][0]).toBeGreaterThan(180);
    expect(bounds[1][0] - bounds[0][0]).toBeLessThan(10);
  });

  it('극점 포함, 반구 이상, 대척점 인근은 거리와 별개의 이유를 돌려준다', () => {
    const center = { latitude: 0, longitude: 0 };
    const polar = { latitude: 88, longitude: 179 };
    expect(distanceCircle(polar, '300', 'globe')).toMatchObject({ status: 'unsupported', distanceKm: 300, message: expect.stringContaining('극점') });
    expect(distanceCircle({ latitude: 83, longitude: 0 }, '300', 'mercator')).toMatchObject({ status: 'unsupported', distanceKm: 300, message: expect.stringContaining('투영') });
    expect(distanceCircle(center, '11000', 'globe')).toMatchObject({ status: 'unsupported', distanceKm: 11000, message: expect.stringContaining('반구') });
    expect(distanceCircle(center, '20000', 'globe')).toMatchObject({ status: 'unsupported', distanceKm: 20000, message: expect.stringContaining('대척점') });
    expect(distanceCircle(center, '1e309', 'globe')).toMatchObject({ status: 'numerical-error' });
    expect(distanceCircle(center, '1,2,3', 'globe')).toMatchObject({ status: 'invalid-input' });
  });
});

describe('학습용 구면 원판', () => {
  const fullSurface = 4 * Math.PI * EARTH_RADIUS_KM ** 2;
  const maxDistance = Math.PI * EARTH_RADIUS_KM;

  it.each([[0, 0], [maxDistance / 2, 0.5], [maxDistance, 1]])('표면 거리 %d km의 면적 비율은 %d다', (distance, share) => {
    const result = sphereCap(distance);
    expect(result.status).toBe('illustrative');
    if (result.status !== 'illustrative') return;
    expect(result.share).toBeCloseTo(share, 13);
    expect(result.areaKm2 / fullSurface).toBeCloseTo(share, 13);
  });

  it('아주 작은 거리의 유효숫자를 보존한다', () => {
    const result = sphereCap(0.000001);
    expect(result.status).toBe('illustrative');
    if (result.status !== 'illustrative') return;
    expect(result.areaKm2 / 1e-12).toBeCloseTo(Math.PI, 12);
  });

  it('반 바퀴를 넘은 입력을 삼각 함수로 접어 넣지 않는다', () => {
    expect(sphereCap(maxDistance + 0.01)).toMatchObject({ status: 'unsupported', maxDistanceKm: maxDistance });
  });
});
