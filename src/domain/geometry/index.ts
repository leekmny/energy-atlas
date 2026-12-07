import type { MultiLineString, Position } from 'geojson';
import geodesic from 'geographiclib-geodesic';

export type Anchor = { latitude: number; longitude: number };
export type MapView = 'globe' | 'mercator';

export const EARTH_RADIUS_KM = 6371.0088;
export const MERCATOR_MAX_LATITUDE = 85.0511287798066;
export const MAP_DISTANCE_LIMIT_KM = 9_900;
export const CIRCLE_SAMPLE_COUNT = 180;
const ANTIPODAL_DISTANCE_KM = 19_500;
const MIN_DISTANCE_KM = 1e-6;
const WGS84 = geodesic.Geodesic.WGS84;

type DistanceError = {
  status: 'unsupported' | 'numerical-error' | 'invalid-input';
  message: string;
  distanceKm?: number;
};

export type DistanceCircle = DistanceError | {
  status: 'available';
  distanceKm: number;
  areaKm2: number;
  boundary: MultiLineString;
};

export function geodesicDistanceKm(start: Anchor, end: Anchor): number {
  const inverse = WGS84.Inverse(start.latitude, start.longitude, end.latitude, end.longitude);
  return (inverse.s12 ?? NaN) / 1_000;
}

function normalizeLongitude(longitude: number) {
  return longitude >= -180 && longitude < 180 ? longitude : ((longitude + 180) % 360 + 360) % 360 - 180;
}

type Sample = [longitude: number, latitude: number];

function circlePoint(anchor: Anchor, bearing: number, distanceKm: number): Sample {
  const point = WGS84.Direct(anchor.latitude, anchor.longitude, bearing, distanceKm * 1_000);
  return [normalizeLongitude(point.lon2 ?? NaN), point.lat2 ?? NaN];
}

function seamLatitude(sample: (bearing: number) => Sample, before: number, after: number, seam: number): number {
  const beforeLongitude = sample(before)[0];
  for (let step = 0; step < 30; step += 1) {
    const middle = (before + after) / 2;
    const longitude = sample(middle)[0];
    const unwrapped = beforeLongitude + normalizeLongitude(longitude - beforeLongitude);
    if ((unwrapped < seam) === (beforeLongitude < seam)) before = middle;
    else after = middle;
  }
  return sample((before + after) / 2)[1];
}

function splitAtAntimeridian(points: Sample[], sample: (bearing: number) => Sample): MultiLineString {
  const first = points[0];
  if (!first) return { type: 'MultiLineString', coordinates: [] };
  let segment: Position[] = [first];
  const coordinates: Position[][] = [segment];
  const bearingStep = 360 / points.length;
  let previous = first;

  for (let index = 1; index <= points.length; index += 1) {
    const point = points[index] ?? first;
    const delta = point[0] - previous[0];
    if (Math.abs(delta) > 180) {
      const seam = delta < 0 ? 180 : -180;
      const latitude = seamLatitude(sample, (index - 1) * bearingStep, index * bearingStep, seam);
      segment.push([seam, latitude]);
      segment = [[-seam, latitude]];
      coordinates.push(segment);
    }
    segment.push(point);
    previous = point;
  }

  if (coordinates.length > 1) {
    // Join the two pieces meeting at the original first sample, away from the cut.
    const start = coordinates.shift();
    const end = coordinates.pop();
    if (start && end) coordinates.push([...end, ...start.slice(1)]);
  }
  return { type: 'MultiLineString', coordinates };
}

function readDistance(raw: string): { distanceKm: number } | DistanceError {
  if (raw.length > 128) return { status: 'numerical-error', message: '거리 입력은 128자까지 계산할 수 있습니다.' };
  const match = /^\+?(\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.exec(raw.trim());
  if (!match?.[1]) return { status: 'invalid-input', message: '거리를 0보다 큰 십진수로 입력하세요.' };
  const distanceKm = Number(match[0]);
  if (!Number.isFinite(distanceKm) || (distanceKm === 0 && /[1-9]/.test(match[1]))) {
    return { status: 'numerical-error', message: '이 거리의 숫자 크기는 지도 계산 범위를 벗어납니다.' };
  }
  if (distanceKm === 0) return { status: 'invalid-input', message: '비교 원의 거리는 0보다 커야 합니다.' };
  return { distanceKm };
}

export function distanceCircle(anchor: Anchor, rawDistance: string, view: MapView): DistanceCircle {
  const parsed = readDistance(rawDistance);
  if ('status' in parsed) return parsed;
  const { distanceKm } = parsed;
  function unsupported(message: string): DistanceError {
    return { status: 'unsupported', distanceKm, message };
  }

  if (distanceKm < MIN_DISTANCE_KM) return unsupported('1 mm보다 짧은 거리는 지도 축척과 좌표의 정밀도로 구분하기 어렵습니다.');
  if (distanceKm >= ANTIPODAL_DISTANCE_KM) return unsupported('대척점 부근의 최단 경로는 하나의 거리 원으로 표현하기 어렵습니다.');
  if (distanceKm >= MAP_DISTANCE_LIMIT_KM) return unsupported('반구에 가까운 영역은 원의 안과 밖을 지도에서 안정적으로 구분하기 어렵습니다.');

  const north = { latitude: 90, longitude: anchor.longitude };
  const south = { latitude: -90, longitude: anchor.longitude };
  if (distanceKm >= Math.min(geodesicDistanceKm(anchor, north), geodesicDistanceKm(anchor, south))) {
    return unsupported('극점을 포함하거나 만나는 거리 원은 지도에서 생략됩니다.');
  }

  const sample = (bearing: number) => circlePoint(anchor, bearing, distanceKm);
  const points = Array.from({ length: CIRCLE_SAMPLE_COUNT }, (_, index) => sample(index * 360 / CIRCLE_SAMPLE_COUNT));
  if (points.some((point) => !point.every(Number.isFinite))) {
    return { status: 'numerical-error', distanceKm, message: 'WGS84 좌표를 계산할 수 없습니다.' };
  }
  if (points.some(([, latitude]) => Math.abs(latitude) > MERCATOR_MAX_LATITUDE)) {
    return unsupported(view === 'mercator'
      ? '2D 지도 투영의 위도 범위를 벗어납니다.'
      : '이 구간은 지구본의 지도 타일 위도 범위를 벗어납니다.');
  }

  const polygon = WGS84.Polygon(false);
  for (const [longitude, latitude] of points) polygon.AddPoint(latitude, longitude);
  const areaKm2 = Math.abs(polygon.Compute(false, true).area ?? NaN) / 1_000_000;
  if (!Number.isFinite(areaKm2)) return { status: 'numerical-error', distanceKm, message: 'WGS84 표본 다각형의 면적을 계산할 수 없습니다.' };
  return { status: 'available', distanceKm, areaKm2, boundary: splitAtAntimeridian(points, sample) };
}

export function circleCameraBounds(anchor: Anchor, boundaries: MultiLineString[]): [Sample, Sample] | null {
  if (boundaries.length === 0) return null;
  let west = anchor.longitude;
  let east = anchor.longitude;
  let south = anchor.latitude;
  let north = anchor.latitude;
  for (const boundary of boundaries) {
    for (const [longitude = NaN, latitude = NaN] of boundary.coordinates.flat()) {
      const nearbyLongitude = anchor.longitude + normalizeLongitude(longitude - anchor.longitude);
      west = Math.min(west, nearbyLongitude);
      east = Math.max(east, nearbyLongitude);
      south = Math.min(south, latitude);
      north = Math.max(north, latitude);
    }
  }

  // A wide envelope can straddle the horizon. Keep the current camera in this case.
  return east - west < 160 && north - south < 140 ? [[west, south], [east, north]] : null;
}

type SphereCap = {
  status: 'illustrative';
  theta: number;
  areaKm2: number;
  share: number;
  maxDistanceKm: number;
} | {
  status: 'unsupported';
  message: string;
  maxDistanceKm: number;
};

export function sphereCap(distanceKm: number, radiusKm = EARTH_RADIUS_KM): SphereCap {
  const maxDistanceKm = Math.PI * radiusKm;
  if (!Number.isFinite(radiusKm) || radiusKm <= 0 || !Number.isFinite(distanceKm) || distanceKm < 0 || distanceKm > maxDistanceKm) {
    return { status: 'unsupported', maxDistanceKm, message: '구면 거리는 0 km부터 구의 반 바퀴(π × R)까지 입력할 수 있습니다.' };
  }
  const theta = distanceKm / radiusKm;
  const share = Math.sin(theta / 2) ** 2;
  return { status: 'illustrative', theta, share, maxDistanceKm, areaKm2: 4 * Math.PI * radiusKm ** 2 * share };
}
