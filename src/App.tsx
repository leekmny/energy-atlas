import { useCallback, useRef, useState, type MouseEvent } from 'react';
import { parseEnergy } from './domain/energy';
import {
  initialState, MAX_ENERGY_POINTS, placeEnergyPoint, removeAllPoints, removeSelectedPoint,
  selectEnergyPoint, stateFromUrl, updateAtlasState, type AtlasState, type ObservationAnchor,
} from './domain/state';
import { AtlasMap } from './features/AtlasMap';
import { EnergyPanel } from './features/EnergyPanel';
import { ComparisonPanel } from './features/ComparisonPanel';
import { DistancePanel } from './features/DistancePanel';
import { LearnPanel, type LearnTab } from './features/LearnPanel';
import { StorageControls } from './features/StorageControls';
import { PointControls } from './features/PointControls';
import { entryId } from './features/entryId';

function loadInitial() {
  try {
    return { state: stateFromUrl(window.location.href) ?? initialState, message: '' };
  } catch (error) {
    return { state: initialState, message: error instanceof Error ? error.message : '공유 주소를 읽지 못했습니다.' };
  }
}

function preserveSharedAddress(event: MouseEvent<HTMLAnchorElement>) {
  if (!window.location.hash.startsWith('#state=') || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const target = document.querySelector<HTMLElement>(event.currentTarget.hash);
  if (!target) return;
  event.preventDefault();
  target.tabIndex = -1;
  target.focus({ preventScroll: true });
  target.scrollIntoView({ block: 'start' });
}

export function App() {
  const [initial] = useState(loadInitial);
  const [state, setState] = useState(initial.state);
  const [learnTab, setLearnTab] = useState<LearnTab>('units');
  const [sphereDistance, setSphereDistance] = useState('500');
  const learnSection = useRef<HTMLElement>(null);
  const update = useCallback((changes: Partial<AtlasState>) => {
    setState((current) => updateAtlasState(current, changes));
  }, []);
  const changeAnchor = useCallback((observationAnchor: AtlasState['observationAnchor']) => {
    update({ observationAnchor });
  }, [update]);
  const changeView = useCallback((mapView: AtlasState['mapView']) => {
    update({ mapView });
  }, [update]);
  const placePoint = useCallback((anchor: ObservationAnchor) => {
    const id = entryId();
    setState(current => placeEnergyPoint(current, id, anchor));
  }, []);
  const selectPoint = useCallback((id: string) => {
    setState(current => selectEnergyPoint(current, id));
  }, []);
  const currentEnergy = parseEnergy(state.rawEnergyInput, state.originalEnergyUnit);

  function openLearnTab(tab: LearnTab) {
    setLearnTab(tab);
    document.getElementById(`learn-tab-${tab}`)?.focus({ preventScroll: true });
    learnSection.current?.scrollIntoView({ block: 'start' });
  }

  function openGeometry(distance: number) {
    setSphereDistance(String(distance));
    openLearnTab('geometry');
  }

  return (
    <>
      <a className="skip-link" href="#main-content" onClick={preserveSharedAddress}>본문으로 이동</a>
      <header className="site-header">
        <div className="header-inner">
          <div className="brand">
            <span className="brand-mark" aria-hidden="true"><i /></span>
            <div>
              <h1>ENERGY ATLAS</h1>
              <p>에너지 규모와 지구상의 거리 비교</p>
            </div>
          </div>
          <StorageControls state={state} onRestore={setState} initialMessage={initial.message} />
        </div>
      </header>
      <main id="main-content" className="workspace" tabIndex={-1}>
        <div className="workbench">
          <section className="map-section panel" id="map" aria-labelledby="map-title">
            <div className="map-heading">
              <div>
                <h2 id="map-title">에너지 지도</h2>
                <p>빈 곳을 누르면 지점을 추가합니다. 마커를 선택해 에너지를 수정하세요.</p>
              </div>
              <button type="button" className="map-source" aria-controls="learn-panel-sources"
                onClick={() => openLearnTab('sources')}>지도 출처</button>
            </div>
            <div className="map-panel">
              <AtlasMap anchor={state.observationAnchor} distances={state.manualReferenceDistances}
                energyPoints={state.energyPoints} selectedPointId={state.selectedPointId}
                significantDigits={state.displayPreferences.significantDigits} showBorders={state.displayPreferences.showBorders}
                view={state.mapView} onAnchorChange={changeAnchor} onViewChange={changeView}
                onPlacePoint={placePoint} onSelectPoint={selectPoint} />
            </div>
            <PointControls state={state} onSelect={selectPoint}
              onDeleteSelected={() => setState(removeSelectedPoint)} onClear={() => setState(removeAllPoints)}
              onBordersChange={showBorders => update({ displayPreferences: { ...state.displayPreferences, showBorders } })} />
            {state.energyPoints.length === MAX_ENERGY_POINTS &&
              <p className="point-limit" role="status">지점 {MAX_ENERGY_POINTS}개를 모두 사용했습니다. 지점을 지우면 새로 추가할 수 있습니다.</p>}
          </section>
          <div className="instrument-panel" id="energy">
            <EnergyPanel state={state} evaluation={currentEnergy} onChange={update} />
            <DistancePanel state={state} onChange={update} onGeometry={openGeometry} onPlacePoint={placePoint} />
          </div>
          <ComparisonPanel state={state} onChange={update} />
        </div>
        <LearnPanel sectionRef={learnSection} tab={learnTab} setTab={setLearnTab}
          distance={sphereDistance} setDistance={setSphereDistance} />
      </main>
      <nav className="mobile-nav" aria-label="작업 영역">
        <a href="#map" onClick={preserveSharedAddress}>지도</a>
        <a href="#energy" onClick={preserveSharedAddress}>에너지·거리</a>
        <a href="#comparison" onClick={preserveSharedAddress}>비교</a>
        <a href="#learn" onClick={preserveSharedAddress}>설명</a>
      </nav>
    </>
  );
}
