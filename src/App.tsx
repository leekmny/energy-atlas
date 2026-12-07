import { useCallback, useEffect, useRef, useState, type MouseEvent } from 'react';
import { BookOpen, Moon, Orbit, Sun } from 'lucide-react';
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
import { WorkspaceNav } from './features/WorkspaceNav';
import { entryId } from './features/entryId';
import type { AtlasTheme, MapBasemap } from './features/mapProvider';

const THEME_STORAGE_KEY = 'energy-atlas:theme';

function loadInitialTheme(): AtlasTheme {
  try {
    return window.localStorage.getItem(THEME_STORAGE_KEY) === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

function loadInitial() {
  try {
    return { state: stateFromUrl(window.location.href) ?? initialState, message: '' };
  } catch (error) {
    return { state: initialState, message: error instanceof Error ? error.message : '공유 주소를 읽지 못했습니다.' };
  }
}

function preserveSharedAddress(event: MouseEvent<HTMLAnchorElement>) {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const target = document.querySelector<HTMLElement>(event.currentTarget.hash);
  if (!target) return;
  if (window.location.hash.startsWith('#state=')) event.preventDefault();
  target.tabIndex = -1;
  target.focus({ preventScroll: true });
  target.scrollIntoView({ block: 'start' });
}

export function App() {
  const [initial] = useState(loadInitial);
  const [state, setState] = useState(initial.state);
  const [theme, setTheme] = useState<AtlasTheme>(loadInitialTheme);
  const [basemap, setBasemap] = useState<MapBasemap>('detailed');
  const [showSurfaceScaling, setShowSurfaceScaling] = useState(false);
  const [learnTab, setLearnTab] = useState<LearnTab>('units');
  const [sphereDistance, setSphereDistance] = useState('500');
  const [applyToken, setApplyToken] = useState(0);
  const learnSection = useRef<HTMLElement>(null);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage errors in private browsing contexts.
    }
  }, [theme]);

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
  const applyEnergyToMap = useCallback(() => {
    setState(current => current.selectedPointId !== null
      ? current
      : placeEnergyPoint(current, entryId(), current.observationAnchor));
    setApplyToken(token => token + 1);
  }, []);
  const toggleTheme = useCallback(() => {
    setTheme(current => current === 'dark' ? 'light' : 'dark');
  }, []);
  const toggleSurfaceScaling = useCallback(() => {
    setShowSurfaceScaling(current => !current);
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
          <h1 className="brand"><Orbit aria-hidden="true" strokeWidth={2.15} /><span>Energy <b>Atlas</b></span></h1>
          <WorkspaceNav onNavigate={preserveSharedAddress} />
          <div className="header-utilities">
            <button
              type="button"
              className="theme-toggle"
              aria-pressed={theme === 'light'}
              aria-label={theme === 'light' ? '다크 테마로 전환' : '화이트 테마로 전환'}
              onClick={toggleTheme}
            >
              {theme === 'light' ? <Moon aria-hidden="true" /> : <Sun aria-hidden="true" />}
              <span>{theme === 'light' ? '다크 테마' : '화이트 테마'}</span>
            </button>
            <StorageControls state={state} onRestore={setState} initialMessage={initial.message} />
          </div>
        </div>
      </header>
      <main id="main-content" className="workspace" tabIndex={-1}>
        <div className="workspace-title">
          <div>
            <h2 id="map-title">에너지 지도</h2>
            <p>에너지를 입력하고 지도를 눌러 여러 지점의 범위 표시를 비교하세요.</p>
          </div>
          <button type="button" className="map-source" aria-controls="learn-panel-sources"
            onClick={() => openLearnTab('sources')}><BookOpen aria-hidden="true" />지도 출처</button>
        </div>
        <div className="workbench">
          <section className="map-section panel" id="map" aria-labelledby="map-title">
            <div className="map-panel">
              <AtlasMap anchor={state.observationAnchor} distances={state.manualReferenceDistances}
                energyPoints={state.energyPoints} selectedPointId={state.selectedPointId}
                significantDigits={state.displayPreferences.significantDigits} showBorders={state.displayPreferences.showBorders}
                view={state.mapView} theme={theme} basemap={basemap} showSurfaceScaling={showSurfaceScaling}
                applyToken={applyToken} onAnchorChange={changeAnchor} onViewChange={changeView}
                onBasemapChange={setBasemap} onToggleSurfaceScaling={toggleSurfaceScaling}
                onPlacePoint={placePoint} onSelectPoint={selectPoint} />
            </div>
            <PointControls state={state} onSelect={selectPoint}
              onDeleteSelected={() => setState(removeSelectedPoint)} onClear={() => setState(removeAllPoints)}
              onBordersChange={showBorders => update({ displayPreferences: { ...state.displayPreferences, showBorders } })} />
            {state.energyPoints.length === MAX_ENERGY_POINTS &&
              <p className="point-limit" role="status">지점 {MAX_ENERGY_POINTS}개를 모두 사용했습니다. 지점을 지우면 새로 추가할 수 있습니다.</p>}
          </section>
          <div className="instrument-panel" id="energy">
            <EnergyPanel state={state} evaluation={currentEnergy} showSurfaceScaling={showSurfaceScaling}
              onChange={update} onApplyToMap={applyEnergyToMap} />
            <DistancePanel state={state} onChange={update} onGeometry={openGeometry} onPlacePoint={placePoint} />
          </div>
          <ComparisonPanel state={state} onChange={update} />
        </div>
        <LearnPanel sectionRef={learnSection} tab={learnTab} setTab={setLearnTab}
          distance={sphereDistance} setDistance={setSphereDistance} />
      </main>
    </>
  );
}
