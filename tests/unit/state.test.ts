import { describe, expect, it } from 'vitest';
import { displayEnergy } from '../../src/domain/energy';
import { decodeState, initialState, shareState, stateFromUrl, type AtlasState } from '../../src/domain/state';

const appUrl = 'https://example.test/energy-atlas/';

describe('버전이 있는 에너지 상태', () => {
  it('표시 단위를 바꿔도 원래 단위와 J 원본을 유지한다', () => {
    const original: AtlasState = {
      ...initialState, rawEnergyInput: ' 1e-400 ', originalEnergyUnit: 'J',
      selectedEnergyUnit: 't TNT', canonicalEnergyJString: '1e-400',
    };
    let state = original;
    for (const unit of ['Gt', 't TNT', 'Tt', 'J', 't TNT'] as const) {
      state = decodeState(JSON.stringify({ ...state, selectedEnergyUnit: unit }));
      expect(displayEnergy(state.canonicalEnergyJString!, unit)).not.toBe('—');
    }
    expect(state).toEqual(original);
  });

  it('공유 URL로 큰 에너지와 지도 설정을 복원한다', () => {
    const state: AtlasState = {
      ...initialState, rawEnergyInput: '1e309', originalEnergyUnit: 'J',
      selectedEnergyUnit: 'Gt', canonicalEnergyJString: '1e+309', mapView: 'mercator',
      observationAnchor: { latitude: 89, longitude: -179.5 },
    };
    expect(stateFromUrl(shareState(state, appUrl)!)).toEqual(state);
    expect(stateFromUrl(appUrl)).toBeNull();
  });

  it('표현할 수 없어도 오류 원문을 보존한다', () => {
    const state: AtlasState = {
      ...initialState, rawEnergyInput: '1e9000000000000001', originalEnergyUnit: 'J',
      selectedEnergyUnit: 'J', canonicalEnergyJString: null,
    };
    expect(decodeState(JSON.stringify(state))).toEqual(state);
  });

  it('공유 길이를 넘는 상태는 JSON 파일로 복원할 수 있다', () => {
    const state = { ...initialState, rawEnergyInput: '1'.repeat(3000), canonicalEnergyJString: null };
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
