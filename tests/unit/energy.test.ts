import { describe, expect, it } from 'vitest';
import {
  displayEnergy, energyGeographicRadius, energyLog, energyRatio, energyScaleRegime, energyVisualScale,
  MAX_ENERGY_MAP_RADIUS_KM, MAX_ENERGY_VISUAL_SCALE, MIN_ENERGY_VISUAL_SCALE, nearestEnergyBenchmark,
  parseEnergy, parseInlineEnergyUnit, type EnergyUnit,
} from '../../src/domain/energy';

describe('TNT 에너지 환산', () => {
  it.each<{ raw: string; unit: EnergyUnit; joules: string }>([
    { raw: '1', unit: 't TNT', joules: '4.184e+9' },
    { raw: '1', unit: 'Gt', joules: '4.184e+18' },
    { raw: '1000', unit: 'Mt', joules: '4.184e+18' },
    { raw: '1000000', unit: 'kt', joules: '4.184e+18' },
    { raw: '1e6', unit: 'kt', joules: '4.184e+18' },
    { raw: '4.184e18', unit: 'J', joules: '4.184e+18' },
    { raw: '1', unit: 'Tt', joules: '4.184e+21' },
    { raw: '0.25', unit: 't TNT', joules: '1.046e+9' },
    { raw: '2.5e12', unit: 'J', joules: '2.5e+12' },
    { raw: '1e309', unit: 'J', joules: '1e+309' },
    { raw: '1e-400', unit: 'J', joules: '1e-400' },
  ])('$raw $unit → $joules J', ({ raw, unit, joules }) => {
    expect(parseEnergy(raw, unit)).toEqual({ status: 'available', canonical: joules });
  });

  it('허용된 입력 길이에서 512자리 정수의 환산 결과를 자르지 않는다', () => {
    const raw = '9'.repeat(512);
    const coefficient = (BigInt(raw) * 4184n).toString();
    const canonical = `${coefficient[0]}.${coefficient.slice(1)}e+${coefficient.length + 5}`;
    expect(parseEnergy(raw, 't TNT')).toEqual({ status: 'available', canonical });
  });

  it.each([
    ['', '입력'], ['0', '0'], ['-1', '음수'], ['NaN', 'NaN'], ['Infinity', 'Infinity'],
    ['1e+', '지수'], ['1,2,3', '쉼표'],
  ])('잘못된 입력 %j의 이유를 안내한다', (raw, reason) => {
    expect(parseEnergy(raw || '', 'J')).toEqual({
      status: 'invalid-input', message: expect.stringContaining(reason || ''),
    });
  });

  it.each<{ raw: string; unit: EnergyUnit }>([
    { raw: '1e9000000000000001', unit: 'J' },
    { raw: '1e-9000000000000001', unit: 'J' },
    { raw: '1e9000000000000000', unit: 'Tt' },
    { raw: '1'.repeat(513), unit: 'J' },
  ])('표현할 수 없는 입력을 수치 오류로 구분한다', ({ raw, unit }) => {
    expect(parseEnergy(raw, unit)).toMatchObject({ status: 'numerical-error' });
  });
});

describe('에너지 표시와 비교', () => {
  it('무한소수 환산의 표시를 8자리로 반올림한다', () => {
    expect(displayEnergy('1e+0', 't TNT')).toBe('2.3900574e-10');
    expect(displayEnergy('1e+0', 'J')).toBe('1');
  });

  it('에너지 비를 큰 지수와 함께 표시한다', () => {
    expect(energyRatio('4.184e+18', '4.184e+15')).toBe('1000');
    expect(energyRatio('1e+309', '1e-400')).toBe('1e+709');
    expect(energyRatio('1e+9000000000000000', '1e-3')).toBeNull();
  });

  it('스케일링 전에 전체 에너지를 Number로 바꾸지 않고 로그 좌표를 얻는다', () => {
    expect(energyLog('1e+309')).toBe(309);
    expect(energyLog('1e-400')).toBe(-400);
    expect(energyLog('4.184e+18')).toBeCloseTo(18.621591675859218, 12);
  });

  it('상대 에너지 시각 크기는 단위가 커질수록 단조 증가하고 극단값에서도 유한 범위를 유지한다', () => {
    expect(energyVisualScale(null)).toBeNull();
    const ladder = (['J', 't TNT', 'kt', 'Mt', 'Gt', 'Tt'] as const).map((unit) => {
      const parsed = parseEnergy('1', unit);
      if (parsed.status !== 'available') throw new Error(`unexpected status for ${unit}`);
      return energyVisualScale(parsed.canonical)!;
    });
    for (let index = 1; index < ladder.length; index += 1) {
      expect(ladder[index]).toBeGreaterThan(ladder[index - 1]!);
    }
    const tiny = energyVisualScale('1e-400')!;
    const huge = energyVisualScale('1e+309')!;
    const maxExp = energyVisualScale('1e+9000000000000000')!;
    expect(tiny).toBeGreaterThanOrEqual(MIN_ENERGY_VISUAL_SCALE);
    expect(tiny).toBeLessThan(ladder[0]!);
    expect(huge).toBeLessThanOrEqual(MAX_ENERGY_VISUAL_SCALE);
    expect(huge).toBeGreaterThan(ladder.at(-1)!);
    expect(Number.isFinite(maxExp)).toBe(true);
    expect(maxExp).toBeLessThanOrEqual(MAX_ENERGY_VISUAL_SCALE);
  });

  it('세제곱근 지리 상대 범위는 1 Mt와 100 Gt 사이에서 약 46.4배 차이를 만들고 극단값을 안전하게 제한한다', () => {
    expect(energyGeographicRadius(null)).toBeNull();
    const oneMt = parseEnergy('1', 'Mt');
    const oneGt = parseEnergy('1', 'Gt');
    const hundredGt = parseEnergy('100', 'Gt');
    if (oneMt.status !== 'available' || oneGt.status !== 'available' || hundredGt.status !== 'available') {
      throw new Error('unexpected parse failure');
    }
    const rMt = energyGeographicRadius(oneMt.canonical)!;
    const rGt = energyGeographicRadius(oneGt.canonical)!;
    const r100Gt = energyGeographicRadius(hundredGt.canonical)!;
    expect(rMt.displayRadiusKm).toBeCloseTo(20, 6);
    expect(rGt.displayRadiusKm).toBeCloseTo(200, 6);
    expect(r100Gt.displayRadiusKm).toBeCloseTo(20 * Math.cbrt(100_000), 4);
    expect(r100Gt.displayRadiusKm! / rMt.displayRadiusKm!).toBeCloseTo(Math.cbrt(100_000), 4);

    const huge = energyGeographicRadius('1e+309')!;
    expect(huge.clamped).toBe('max');
    expect(huge.displayRadiusKm).toBe(MAX_ENERGY_MAP_RADIUS_KM);

    const tiny = energyGeographicRadius('1e-400')!;
    expect(tiny.clamped).toBe('min');
    expect(tiny.displayRadiusKm).toBeNull();
  });

  it('123gt, 32mt 같은 단위 결합 입력을 분리하고 일반 숫자나 오류 문자열은 건드리지 않는다', () => {
    expect(parseInlineEnergyUnit('123gt')).toEqual({ raw: '123', unit: 'Gt' });
    expect(parseInlineEnergyUnit('32 mt')).toEqual({ raw: '32', unit: 'Mt' });
    expect(parseInlineEnergyUnit('500KT')).toEqual({ raw: '500', unit: 'kt' });
    expect(parseInlineEnergyUnit('10 t tnt')).toEqual({ raw: '10', unit: 't TNT' });
    expect(parseInlineEnergyUnit('2.5e12j')).toEqual({ raw: '2.5e12', unit: 'J' });
    expect(parseInlineEnergyUnit('1e309')).toBeNull();
    expect(parseInlineEnergyUnit('Infinity')).toBeNull();
    expect(parseInlineEnergyUnit('NaN')).toBeNull();
    expect(parseInlineEnergyUnit('123g')).toBeNull();
  });

  it('E¹/² 표면적 비례, 규모 구간 분류와 근접 자연 기준 매칭을 계산한다', () => {
    const thirtyTwoMt = parseEnergy('32', 'Mt');
    const oneTwentyThreeGt = parseEnergy('123', 'Gt');
    const twoThousandTt = parseEnergy('2000', 'Tt');
    if (thirtyTwoMt.status !== 'available' || oneTwentyThreeGt.status !== 'available' || twoThousandTt.status !== 'available') {
      throw new Error('unexpected parse failure');
    }

    const cube123 = energyGeographicRadius(oneTwentyThreeGt.canonical, 'cube-root')!;
    const sq123 = energyGeographicRadius(oneTwentyThreeGt.canonical, 'square-root')!;
    expect(cube123.displayRadiusKm).toBeCloseTo(20 * Math.cbrt(123_000), 3);
    expect(sq123.displayRadiusKm).toBeCloseTo(20 * Math.sqrt(123_000), 2);
    expect(sq123.displayRadiusKm!).toBeGreaterThan(cube123.displayRadiusKm! * 6);

    const globe2000Tt = energyGeographicRadius(twoThousandTt.canonical, 'cube-root')!;
    expect(globe2000Tt.coversGlobe).toBe(true);
    expect(globe2000Tt.earthSurfaceFraction).toBe(1);

    expect(energyScaleRegime(thirtyTwoMt.canonical)?.id).toBe('local');
    expect(energyScaleRegime(oneTwentyThreeGt.canonical)?.id).toBe('atmospheric-limit');
    expect(energyScaleRegime(twoThousandTt.canonical)?.id).toBe('planetary');

    expect(nearestEnergyBenchmark(thirtyTwoMt.canonical)?.benchmark.id).toBe('tunguska');
    expect(nearestEnergyBenchmark(oneTwentyThreeGt.canonical)?.benchmark.id).toBe('world-annual');
  });
});
