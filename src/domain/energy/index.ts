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
const REFERENCE_MT_LOG10_J = Math.log10(4.184e15);
const REFERENCE_KM_LOG10 = Math.log10(ENERGY_SCALE_REFERENCE_KM);

export type EnergyGeographicRadius = {
  radiusKm: number | null;
  log10Km: number;
  displayRadiusKm: number | null;
  clamped: 'min' | 'max' | null;
};

/**
 * Pure mathematical cube-root geographic scale: R(E) = 20 km * (E / 1 Mt)^(1/3).
 * Used strictly as a proportional geographic indicator on Earth (not a weapon damage radius).
 */
export function energyGeographicRadius(canonical: string | null): EnergyGeographicRadius | null {
  if (!canonical) return null;
  const log10Km = REFERENCE_KM_LOG10 + (energyLog(canonical) - REFERENCE_MT_LOG10_J) / 3;
  const rawKm = Math.abs(log10Km) <= 300 ? 10 ** log10Km : null;
  const radiusKm = rawKm !== null && Number.isFinite(rawKm) && rawKm > 0 ? rawKm : null;

  if (log10Km > Math.log10(MAX_ENERGY_MAP_RADIUS_KM)) {
    return { radiusKm, log10Km, displayRadiusKm: MAX_ENERGY_MAP_RADIUS_KM, clamped: 'max' };
  }
  if (log10Km < Math.log10(MIN_ENERGY_MAP_RADIUS_KM)) {
    return { radiusKm, log10Km, displayRadiusKm: null, clamped: 'min' };
  }
  const displayRadiusKm = 10 ** log10Km;
  return { radiusKm: displayRadiusKm, log10Km, displayRadiusKm, clamped: null };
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
