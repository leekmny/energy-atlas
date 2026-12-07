import {
  DISPLAY_DIGITS,
  isEnergyUnit,
  MAX_DISPLAY_DIGITS,
  MIN_DISPLAY_DIGITS,
  parseEnergy,
  type EnergyUnit,
} from '../energy';

export const MAX_REFERENCES = 12;
export const MAX_DISTANCES = 12;
export const MAX_STATE_LENGTH = 1_000_000;
export const SHARE_URL_LIMIT = 2_000;

export type ReferenceEntry = {
  id: string;
  label: string;
  raw: string;
  unit: EnergyUnit;
  canonical: string;
};

export type ObservationAnchor = { latitude: number; longitude: number };
export type ManualDistance = { id: string; raw: string; color: string; visible: boolean };

export type AtlasState = {
  schemaVersion: 1;
  rawEnergyInput: string;
  originalEnergyUnit: EnergyUnit;
  selectedEnergyUnit: EnergyUnit;
  canonicalEnergyJString: string | null;
  referenceEnergyEntries: ReferenceEntry[];
  observationAnchor: ObservationAnchor;
  manualReferenceDistances: ManualDistance[];
  mapView: 'globe' | 'mercator';
  displayPreferences: { significantDigits: number };
};

export const initialState: AtlasState = {
  schemaVersion: 1,
  rawEnergyInput: '1',
  originalEnergyUnit: 'Gt',
  selectedEnergyUnit: 'Gt',
  canonicalEnergyJString: '4.184e+18',
  referenceEnergyEntries: [
    { id: 'reference-mt', label: '1 Mt', raw: '1', unit: 'Mt', canonical: '4.184e+15' },
    { id: 'reference-tt', label: '1 Tt', raw: '1', unit: 'Tt', canonical: '4.184e+21' },
  ],
  observationAnchor: { latitude: 37.5665, longitude: 126.978 },
  manualReferenceDistances: [
    { id: 'distance-100', raw: '100', color: '#39e6cc', visible: true },
    { id: 'distance-250', raw: '250', color: '#ffad6b', visible: true },
    { id: 'distance-500', raw: '500', color: '#8eb4ff', visible: true },
  ],
  mapView: 'globe',
  displayPreferences: { significantDigits: DISPLAY_DIGITS },
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isLabel(value: unknown, maxLength: number): value is string {
  return typeof value === 'string' && value.length <= maxLength && value.trim().length > 0;
}

function isInRange(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
}

function decodeReference(value: unknown): ReferenceEntry {
  if (!isRecord(value) || !isLabel(value.id, 80) || !isLabel(value.label, 80)
    || typeof value.raw !== 'string' || !isEnergyUnit(value.unit) || typeof value.canonical !== 'string') {
    throw new Error('비교 에너지 항목의 형식을 확인하세요.');
  }
  const result = parseEnergy(value.raw, value.unit);
  if (result.status !== 'available' || result.canonical !== value.canonical) {
    throw new Error('비교 에너지의 입력값과 저장된 줄(J) 값이 일치하지 않습니다.');
  }
  return { id: value.id, label: value.label, raw: value.raw, unit: value.unit, canonical: value.canonical };
}

function decodeDistance(value: unknown): ManualDistance {
  if (!isRecord(value) || !isLabel(value.id, 80) || typeof value.raw !== 'string'
    || typeof value.color !== 'string' || !/^#[0-9a-f]{6}$/i.test(value.color) || typeof value.visible !== 'boolean') {
    throw new Error('거리 비교 항목의 형식을 확인하세요.');
  }
  return { id: value.id, raw: value.raw, color: value.color, visible: value.visible };
}

function decodeList<T extends { id: string }>(value: unknown, limit: number, decodeItem: (item: unknown) => T): T[] {
  if (!Array.isArray(value) || value.length > limit) {
    throw new Error(`항목 목록에는 최대 ${limit}개까지 저장할 수 있습니다.`);
  }
  const entries = value.map(decodeItem);
  if (new Set(entries.map(({ id }) => id)).size !== entries.length) {
    throw new Error('저장된 목록에 중복 항목 ID가 있습니다.');
  }
  return entries;
}

export function decodeState(text: string): AtlasState {
  if (text.length > MAX_STATE_LENGTH) throw new Error('상태 파일이 너무 큽니다.');
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw new Error('올바른 JSON 상태 파일을 선택하세요.');
  }
  if (!isRecord(value) || value.schemaVersion !== 1) throw new Error('지원하는 상태 파일 버전은 1입니다.');

  const { rawEnergyInput, originalEnergyUnit, selectedEnergyUnit, mapView } = value;
  if (typeof rawEnergyInput !== 'string' || !isEnergyUnit(originalEnergyUnit) || !isEnergyUnit(selectedEnergyUnit)) {
    throw new Error('저장된 에너지 입력과 단위를 확인하세요.');
  }
  const result = parseEnergy(rawEnergyInput, originalEnergyUnit);
  const canonicalEnergyJString = result.status === 'available' ? result.canonical : null;
  if (canonicalEnergyJString !== value.canonicalEnergyJString) {
    throw new Error('에너지 입력값과 저장된 줄(J) 값이 일치하지 않습니다.');
  }

  const anchor = value.observationAnchor;
  if (!isRecord(anchor) || !isInRange(anchor.latitude, -90, 90) || !isInRange(anchor.longitude, -180, 180)) {
    throw new Error('저장된 관찰 기준점의 위도·경도 범위를 확인하세요.');
  }
  if (mapView !== 'globe' && mapView !== 'mercator') throw new Error('지원하는 지도 보기를 선택하세요.');
  const preferences = value.displayPreferences;
  if (!isRecord(preferences) || !isInRange(preferences.significantDigits, MIN_DISPLAY_DIGITS, MAX_DISPLAY_DIGITS)
    || !Number.isInteger(preferences.significantDigits)) {
    throw new Error('저장된 표시 자릿수를 확인하세요.');
  }

  return {
    schemaVersion: 1,
    rawEnergyInput,
    originalEnergyUnit,
    selectedEnergyUnit,
    canonicalEnergyJString,
    referenceEnergyEntries: decodeList(value.referenceEnergyEntries, MAX_REFERENCES, decodeReference),
    observationAnchor: { latitude: anchor.latitude, longitude: anchor.longitude },
    manualReferenceDistances: decodeList(value.manualReferenceDistances, MAX_DISTANCES, decodeDistance),
    mapView,
    displayPreferences: { significantDigits: preferences.significantDigits },
  };
}

const stateFragment = '#state=';

export function shareState(state: AtlasState, href: string): string | null {
  const url = new URL(href);
  url.hash = stateFragment + encodeURIComponent(JSON.stringify(state));
  const shared = url.toString();
  return shared.length <= SHARE_URL_LIMIT ? shared : null;
}

export function stateFromUrl(href: string): AtlasState | null {
  const { hash } = new URL(href);
  if (!hash.startsWith(stateFragment)) return null;
  let decoded: string;
  try {
    decoded = decodeURIComponent(hash.slice(stateFragment.length));
  } catch {
    throw new Error('공유 링크에 잘못된 상태 정보가 들어 있습니다.');
  }
  return decodeState(decoded);
}
