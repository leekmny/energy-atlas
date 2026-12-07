import Decimal from 'decimal.js';

export const UNITS = ['t TNT', 'kt', 'Mt', 'Gt', 'Tt', 'J'] as const;
export type EnergyUnit = (typeof UNITS)[number];

export const JOULES_PER_UNIT: Readonly<Record<EnergyUnit, string>> = {
  't TNT': '4.184e9',
  kt: '4.184e12',
  Mt: '4.184e15',
  Gt: '4.184e18',
  Tt: '4.184e21',
  J: '1',
};

export const MAX_RAW_ENERGY_LENGTH = 512;
export const DISPLAY_DIGITS = 8;
export const MIN_DISPLAY_DIGITS = 3;
export const MAX_DISPLAY_DIGITS = 16;
export const MAX_DECIMAL_EXPONENT = 9_000_000_000_000_000;

// The conversion factor has at most four significant digits. Keep enough
// precision to multiply the longest allowed coefficient without rounding.
const EnergyDecimal = Decimal.clone({
  precision: 560,
  rounding: Decimal.ROUND_HALF_UP,
  minE: -MAX_DECIMAL_EXPONENT,
  maxE: MAX_DECIMAL_EXPONENT,
  toExpNeg: -5,
  toExpPos: 7,
});

const decimalSyntax = /^([+-]?(?:[0-9]+(?:\.[0-9]*)?|\.[0-9]+))(?:[eE][+-]?[0-9]+)?$/;
const exponentPrefix = /^[+-]?(?:[0-9]+(?:\.[0-9]*)?|\.[0-9]+)[eE]/;

export type EnergyResult =
  | { status: 'available'; canonical: string }
  | { status: 'invalid-input' | 'numerical-error'; message: string };

export function isEnergyUnit(value: unknown): value is EnergyUnit {
  return UNITS.some((unit) => unit === value);
}

function invalid(message: string): EnergyResult {
  return { status: 'invalid-input', message };
}

function isPositiveFinite(value: Decimal): boolean {
  return value.isFinite() && value.gt(0);
}

export function parseEnergy(raw: string, unit: EnergyUnit): EnergyResult {
  if (raw.length > MAX_RAW_ENERGY_LENGTH) {
    return { status: 'numerical-error', message: `에너지 입력은 ${MAX_RAW_ENERGY_LENGTH}자까지 계산할 수 있습니다.` };
  }

  const text = raw.trim();
  if (!text) return invalid('에너지를 입력하세요.');
  if (/^[+-]?nan$/i.test(text)) return invalid('NaN은 에너지로 사용할 수 없습니다.');
  if (/^[+-]?(?:infinity|∞)$/i.test(text)) return invalid('Infinity 대신 유한한 값을 입력하세요.');
  if (text.includes(',')) return invalid('쉼표를 빼고 숫자를 입력하세요.');

  const coefficient = decimalSyntax.exec(text)?.[1];
  if (!coefficient) {
    return invalid(exponentPrefix.test(text) ? '지수 표기를 확인하세요. 예: 2.5e12' : '십진수나 과학적 표기법으로 입력하세요.');
  }
  if (!/[1-9]/.test(coefficient)) return invalid('0보다 큰 에너지를 입력하세요.');
  if (coefficient.startsWith('-')) return invalid('음수는 입력할 수 없습니다.');

  const value = new EnergyDecimal(text);
  if (!isPositiveFinite(value)) {
    return { status: 'numerical-error', message: '입력의 지수가 십진수 라이브러리의 표현 범위를 벗어났습니다.' };
  }

  const joules = value.times(JOULES_PER_UNIT[unit]);
  if (!isPositiveFinite(joules)) {
    return { status: 'numerical-error', message: '줄(J)로 환산한 지수가 십진수 라이브러리의 표현 범위를 벗어났습니다.' };
  }
  return { status: 'available', canonical: joules.toExponential() };
}

function formatPositive(value: Decimal, significantDigits: number): string | null {
  if (!isPositiveFinite(value)) return null;
  const rounded = value.toSignificantDigits(significantDigits);
  return isPositiveFinite(rounded) ? rounded.toString() : null;
}

export function displayEnergy(canonical: string, unit: EnergyUnit, significantDigits = DISPLAY_DIGITS): string {
  const value = new EnergyDecimal(canonical).div(JOULES_PER_UNIT[unit]);
  return formatPositive(value, significantDigits) ?? '—';
}

export function energyRatio(canonical: string, reference: string, significantDigits = DISPLAY_DIGITS): string | null {
  const ratio = new EnergyDecimal(canonical).div(reference);
  return formatPositive(ratio, significantDigits);
}

export function energyLog(canonical: string): number {
  // The scientific coefficient is between 1 and 10. Only the chart
  // coordinates use binary floating point; the energy stays a Decimal.
  const value = new EnergyDecimal(canonical);
  if (!isPositiveFinite(value)) throw new RangeError('로그 축에는 양의 유한한 값만 표시할 수 있습니다.');
  const scientific = value.toExponential();
  const mantissa = scientific.slice(0, scientific.indexOf('e'));
  return value.e + Math.log10(Number(mantissa));
}

export const MIN_ENERGY_VISUAL_SCALE = 0.16;
export const MAX_ENERGY_VISUAL_SCALE = 1;
export const ENERGY_SCALE_REFERENCE_KM = 20;
export const MIN_ENERGY_MAP_RADIUS_KM = 0.001;
export const MAX_ENERGY_MAP_RADIUS_KM = 9850;
export const EARTH_MEAN_RADIUS_KM = 6371.0088;
export const EARTH_HALF_CIRCUMFERENCE_KM = Math.PI * EARTH_MEAN_RADIUS_KM;
const REFERENCE_MT_LOG10_J = Math.log10(4.184e15);
const REFERENCE_KM_LOG10 = Math.log10(ENERGY_SCALE_REFERENCE_KM);
const HUNDRED_MT_LOG10_J = Math.log10(4.184e17);
const HUNDRED_TT_LOG10_J = Math.log10(4.184e23);

const inlineUnitPattern = /^(.+?)\s*(t\s*tnt|kt|mt|gt|tt|j|t)$/i;
const inlineUnitMap: Readonly<Record<string, EnergyUnit>> = {
  t: 't TNT',
  ttnt: 't TNT',
  kt: 'kt',
  mt: 'Mt',
  gt: 'Gt',
  tt: 'Tt',
  j: 'J',
};

/**
 * Detects inline unit suffixes such as "123gt", "32 mt", or "2.5e12j"
 * when the prefix is a valid decimal or scientific number.
 */
export function parseInlineEnergyUnit(raw: string): { raw: string; unit: EnergyUnit } | null {
  const trimmed = raw.trim();
  const match = inlineUnitPattern.exec(trimmed);
  if (!match) return null;
  const numericPart = match[1]?.trim() ?? '';
  const suffixKey = match[2]?.toLowerCase().replace(/\s+/g, '') ?? '';
  const unit = inlineUnitMap[suffixKey];
  if (!unit || !decimalSyntax.test(numericPart)) return null;
  return { raw: numericPart, unit };
}

export type ScalingLaw = 'cube-root' | 'square-root';

export type EnergyGeographicRadius = {
  radiusKm: number | null;
  log10Km: number;
  displayRadiusKm: number | null;
  earthSurfaceFraction: number;
  coversGlobe: boolean;
  clamped: 'min' | 'max' | null;
};

/**
 * Pure mathematical geographic scale anchored at 1 Mt = 20 km:
 * - cube-root (E^(1/3), volume scaling): R(E) = 20 km * (E / 1 Mt)^(1/3)
 * - square-root (E^(1/2), surface-area scaling): R(E) = 20 km * (E / 1 Mt)^(1/2)
 * Used strictly as a proportional geographic indicator on Earth (not a weapon damage radius).
 */
export function energyGeographicRadius(
  canonical: string | null,
  law: ScalingLaw = 'cube-root',
): EnergyGeographicRadius | null {
  if (!canonical) return null;
  const exponentDivisor = law === 'square-root' ? 2 : 3;
  const log10Km = REFERENCE_KM_LOG10 + (energyLog(canonical) - REFERENCE_MT_LOG10_J) / exponentDivisor;
  const rawKm = Math.abs(log10Km) <= 300 ? 10 ** log10Km : null;
  const radiusKm = rawKm !== null && Number.isFinite(rawKm) && rawKm > 0 ? rawKm : null;

  const coversGlobe = log10Km >= Math.log10(EARTH_HALF_CIRCUMFERENCE_KM);
  const earthSurfaceFraction = coversGlobe
    ? 1
    : radiusKm !== null
      ? Math.min(1, Math.max(0, (1 - Math.cos(Math.min(radiusKm / EARTH_MEAN_RADIUS_KM, Math.PI))) / 2))
      : 0;

  if (log10Km > Math.log10(MAX_ENERGY_MAP_RADIUS_KM)) {
    return { radiusKm, log10Km, displayRadiusKm: MAX_ENERGY_MAP_RADIUS_KM, earthSurfaceFraction, coversGlobe, clamped: 'max' };
  }
  if (log10Km < Math.log10(MIN_ENERGY_MAP_RADIUS_KM)) {
    return { radiusKm, log10Km, displayRadiusKm: null, earthSurfaceFraction, coversGlobe: false, clamped: 'min' };
  }
  const displayRadiusKm = 10 ** log10Km;
  return { radiusKm: displayRadiusKm, log10Km, displayRadiusKm, earthSurfaceFraction, coversGlobe, clamped: null };
}

export type EnergyRegime = {
  id: 'local' | 'atmospheric-limit' | 'planetary';
  label: string;
  detail: string;
};

export function energyScaleRegime(canonical: string | null): EnergyRegime | null {
  if (!canonical) return null;
  const log = energyLog(canonical);
  if (log <= HUNDRED_MT_LOG10_J) {
    return {
      id: 'local',
      label: '국지·광역 규모 (100 Mt 이하)',
      detail: '도시·광역 스케일 비교 구간입니다. E¹/³(부피)와 E¹/²(표면적) 확산 차이를 비교할 수 있습니다.',
    };
  }
  if (log < HUNDRED_TT_LOG10_J) {
    return {
      id: 'atmospheric-limit',
      label: '100 Mt 초과 · 대기권 단일 모델 밖',
      detail: '대기권 두께와 지구 곡률 때문에 대기권 폭발 경험식이 성립하지 않아 수학적 비례·자연계 기준과 비교합니다.',
    };
  }
  return {
    id: 'planetary',
    label: '행성·구면 규모 (100 Tt 이상)',
    detail: '지구 반구 또는 전 표면에 걸치는 규모입니다. 구면 면적 비율과 지구본 전체에서 크기를 확인하세요.',
  };
}

export type EnergyBenchmark = {
  id: string;
  name: string;
  canonical: string;
  display: string;
};

export const NATURAL_ENERGY_BENCHMARKS: ReadonlyArray<EnergyBenchmark> = [
  { id: 'lightning', name: '번개 1회 방전', canonical: '1e+9', display: '약 1 GJ' },
  { id: 'chelyabinsk', name: '2013 첼랴빈스크 유성', canonical: '2.092e+15', display: '약 500 kt' },
  { id: 'tunguska', name: '1908 퉁구스카 유성', canonical: '5.0208e+16', display: '약 12 Mt' },
  { id: 'krakatoa', name: '1883 크라카토아 화산 분화', canonical: '8.368e+17', display: '약 200 Mt' },
  { id: 'hurricane-day', name: '대형 태풍 1일 방출 에너지', canonical: '5.2e+19', display: '약 12.4 Gt' },
  { id: 'world-annual', name: '인류 연간 총 에너지 소비', canonical: '6.2e+20', display: '약 148 Gt' },
  { id: 'earth-solar-day', name: '지구 1일 태양 복사 입사', canonical: '1.5e+22', display: '약 3.6 Tt' },
  { id: 'chicxulub', name: '칙술루브 소행성 충돌', canonical: '4.184e+23', display: '약 100 Tt' },
  { id: 'sun-second', name: '태양 1초 총 방출 에너지', canonical: '3.828e+26', display: '약 91,500 Tt' },
];

export type BenchmarkMatch = {
  benchmark: EnergyBenchmark;
  ratio: string | null;
};

export function nearestEnergyBenchmark(canonical: string | null): BenchmarkMatch | null {
  if (!canonical) return null;
  const targetLog = energyLog(canonical);
  let closest = NATURAL_ENERGY_BENCHMARKS[0]!;
  let minDistance = Infinity;
  for (const candidate of NATURAL_ENERGY_BENCHMARKS) {
    const distance = Math.abs(targetLog - energyLog(candidate.canonical));
    if (distance < minDistance) {
      minDistance = distance;
      closest = candidate;
    }
  }
  return {
    benchmark: closest,
    ratio: energyRatio(canonical, closest.canonical, 3),
  };
}

/**
 * Maps canonical energy (J) to a normalized relative symbol scale in
 * [MIN_ENERGY_VISUAL_SCALE, MAX_ENERGY_VISUAL_SCALE] on a log10 curve.
 * Used for relative burst animation sizing on screen.
 */
export function energyVisualScale(canonical: string | null): number | null {
  if (!canonical) return null;
  const log = energyLog(canonical);
  const ratio = 1 / (1 + Math.exp(-(log - 16.5) * 0.21));
  return MIN_ENERGY_VISUAL_SCALE + (MAX_ENERGY_VISUAL_SCALE - MIN_ENERGY_VISUAL_SCALE) * ratio;
}
