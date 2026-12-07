import { describe, expect, it } from 'vitest';
import { displayEnergy } from '../../src/domain/energy';
import {
  decodeState, initialState, MAX_ENERGY_POINTS, placeEnergyPoint, removeAllPoints, removeSelectedPoint, selectEnergyPoint,
  shareState, stateFromUrl, updateAtlasState,
} from '../../src/domain/state';

const appUrl = 'https://example.test/energy-atlas/';

describe('버전이 있는 에너지 상태', () => {
  it('표시 단위를 바꿔도 원래 단위와 J 원본을 유지한다', () => {
    const original = updateAtlasState(initialState, {
      rawEnergyInput: ' 1e-400 ', originalEnergyUnit: 'J', selectedEnergyUnit: 't TNT',
    });
    let state = original;
    for (const unit of ['Gt', 't TNT', 'Tt', 'J', 't TNT'] as const) {
      state = decodeState(JSON.stringify(updateAtlasState(state, { selectedEnergyUnit: unit })));
      expect(displayEnergy(state.canonicalEnergyJString!, unit)).not.toBe('—');
    }
    expect(state).toEqual(original);
  });

  it('공유 URL로 큰 에너지와 지도 설정을 복원한다', () => {
    const state = updateAtlasState(initialState, {
      rawEnergyInput: '1e309', originalEnergyUnit: 'J', selectedEnergyUnit: 'Gt', mapView: 'mercator',
      observationAnchor: { latitude: 89, longitude: -179.5 },
    });
    expect(stateFromUrl(shareState(state, appUrl)!)).toEqual(state);
    expect(stateFromUrl(appUrl)).toBeNull();
  });

  it('표현할 수 없어도 오류 원문을 보존한다', () => {
    const state = updateAtlasState(initialState, {
      rawEnergyInput: '1e9000000000000001', originalEnergyUnit: 'J', selectedEnergyUnit: 'J',
    });
    expect(decodeState(JSON.stringify(state))).toEqual(state);
  });

  it('공유 길이를 넘는 상태는 JSON 파일로 복원할 수 있다', () => {
    const state = updateAtlasState(initialState, { rawEnergyInput: '1'.repeat(3000) });
    expect(shareState(state, appUrl)).toBeNull();
    expect(decodeState(JSON.stringify(state))).toEqual(state);
  });

  it.each([
    { schemaVersion: 8 }, { canonicalEnergyJString: 4.184e18 },
    { canonicalEnergyJString: '9e+18' }, { rawEnergyInput: '' },
    { observationAnchor: { latitude: 91, longitude: 0 } }, { mapView: 'other' },
    { manualReferenceDistances: [{ id: 'distance-1', raw: '1', color: 'url(foo)', visible: true }] },
    { manualReferenceDistances: [initialState?.manualReferenceDistances[0], initialState?.manualReferenceDistances[0]] },
  ])('잘못된 상태를 부분 적용하지 않는다: %j', (change) => {
    expect(() => decodeState(JSON.stringify({ ...initialState, ...change }))).toThrow();
  });

  it('잘못된 JSON과 훼손된 링크를 거부한다', () => {
    expect(() => decodeState('[')).toThrow('JSON');
    expect(() => stateFromUrl(`${appUrl}#state=%XX`)).toThrow();
  });
});

describe('독립적인 관찰점', () => {
  const seoul = initialState.observationAnchor;
  const other = { latitude: 51.5, longitude: -0.12 };
  const third = { latitude: -35.2, longitude: 149.1 };

  it('초기 관찰점 하나는 서울 좌표와 최초 에너지로 선택된다', () => {
    expect(initialState.energyPoints).toEqual([{
      id: initialState.selectedPointId, anchor: seoul, rawEnergyInput: '1',
      originalEnergyUnit: 'Gt', selectedEnergyUnit: 'Gt', canonicalEnergyJString: '4.184e+18',
    }]);
  });

  it('두 관찰점은 각 입력, 표시 단위와 좌표를 독립적으로 유지한다', () => {
    let state = placeEnergyPoint(initialState, 'new-point', other);
    expect(state.selectedPointId).toBe('new-point');
    expect(state.observationAnchor).toEqual(other);
    expect(state.energyPoints[1]?.canonicalEnergyJString).toBe('4.184e+18');
    state = updateAtlasState(state, {
      rawEnergyInput: ' 1e309 ', originalEnergyUnit: 'J', selectedEnergyUnit: 'Tt', observationAnchor: third,
    });
    expect(state).toMatchObject({
      canonicalEnergyJString: '1e+309',
      energyPoints: [{ anchor: seoul, rawEnergyInput: '1' }, { anchor: third, rawEnergyInput: ' 1e309 ' }],
    });
    const first = selectEnergyPoint(state, initialState.selectedPointId!);
    expect(first).toMatchObject({ observationAnchor: seoul, rawEnergyInput: '1', selectedEnergyUnit: 'Gt' });
    expect(first.manualReferenceDistances).toBe(initialState.manualReferenceDistances);
    expect(selectEnergyPoint(first, 'new-point')).toEqual(state);
  });

  it('관찰점마다 계산 불가 입력 원문을 유지하며 JSON으로 복원한다', () => {
    let state = placeEnergyPoint(initialState, 'new-point', other);
    state = updateAtlasState(state, { rawEnergyInput: 'Infinity' });
    expect(state.energyPoints[1]).toMatchObject({ rawEnergyInput: 'Infinity', canonicalEnergyJString: null });
    const restored = decodeState(JSON.stringify(selectEnergyPoint(state, initialState.selectedPointId!)));
    expect(selectEnergyPoint(restored, 'new-point')).toEqual(state);
  });

  it('선택 삭제는 다음 관찰점을 고르고 모두 지워도 에너지와 거리 설정을 유지한다', () => {
    let state = placeEnergyPoint(initialState, 'new-point', other);
    state = placeEnergyPoint(state, 'third-point', third);
    state = removeSelectedPoint(selectEnergyPoint(state, 'new-point'));
    expect(state.selectedPointId).toBe('third-point');
    expect(state.energyPoints.map(({ id }) => id)).toEqual([initialState.selectedPointId, 'third-point']);
    expect(removeSelectedPoint(state).selectedPointId).toBe(initialState.selectedPointId);
    const cleared = removeAllPoints(state);
    expect(cleared).toMatchObject({ selectedPointId: null, energyPoints: [], observationAnchor: third, rawEnergyInput: '1' });
    expect(cleared.manualReferenceDistances).toBe(state.manualReferenceDistances);
    expect(decodeState(JSON.stringify(cleared))).toEqual(cleared);
    expect(stateFromUrl(shareState(cleared, appUrl)!)).toEqual(cleared);
  });

  it('이전 버전의 관찰 기준점과 에너지 입력을 첫 관찰점으로 옮긴다', () => {
    const legacy = {
      ...initialState, schemaVersion: 1, energyPoints: undefined, selectedPointId: undefined,
      displayPreferences: { significantDigits: initialState.displayPreferences.significantDigits },
    };
    const restored = decodeState(JSON.stringify(legacy));
    expect(restored.schemaVersion).toBe(2);
    expect(restored).toEqual(initialState);
    const legacyLink = `${appUrl}#state=${encodeURIComponent(JSON.stringify(legacy))}`;
    expect(stateFromUrl(legacyLink)).toEqual(initialState);
  });

  it('관찰점 ID 중복, 누락된 선택과 불일치한 J 기준값을 거부한다', () => {
    const point = initialState.energyPoints[0]!;
    const invalidStates = [
      { ...initialState, energyPoints: [point, point] },
      { ...initialState, selectedPointId: 'missing' },
      { ...initialState, selectedPointId: null },
      { ...initialState, energyPoints: [{ ...point, canonicalEnergyJString: '9e+18' }] },
      { ...initialState, energyPoints: [{ ...point, anchor: other }] },
    ];
    for (const state of invalidStates) expect(() => decodeState(JSON.stringify(state))).toThrow();
  });

  it('관찰점 두 개와 국경선 표시 설정을 공유 링크로 복원한다', () => {
    const twoPoints = placeEnergyPoint(initialState, '4294967295-4294967295-4294967295-4294967295', other);
    const state = updateAtlasState(twoPoints, { displayPreferences: { significantDigits: 16, showBorders: false } });
    const shared = shareState(state, appUrl);
    expect(shared).not.toBeNull();
    expect(stateFromUrl(shared!)).toEqual(state);
    expect(() => decodeState(JSON.stringify({ ...state, displayPreferences: { significantDigits: 16, showBorders: 'false' } }))).toThrow('국경선');
  });

  it('관찰점 수가 상한에 도달하면 기존 상태를 유지한다', () => {
    let state = initialState;
    for (let i = 1; i < MAX_ENERGY_POINTS; i += 1) state = placeEnergyPoint(state, `point-${i}`, third);
    expect(state.energyPoints).toHaveLength(MAX_ENERGY_POINTS);
    expect(placeEnergyPoint(state, 'one-too-many', third)).toBe(state);
    expect(decodeState(JSON.stringify(state))).toEqual(state);
  });
});
