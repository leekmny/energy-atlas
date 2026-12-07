import { useMemo, useState, type FormEvent } from 'react';
import { LocateFixed, Plus, X } from 'lucide-react';
import { distanceCircle } from '../domain/geometry';
import { MAX_DISTANCES, MAX_ENERGY_POINTS, type AtlasState, type ObservationAnchor } from '../domain/state';
import { entryId } from './entryId';

const colors = ['#5de3ca', '#ffb178', '#91b7f9'];
const areaFormatter = new Intl.NumberFormat('ko-KR', { maximumSignificantDigits: 5 });

interface Props {
  state: AtlasState;
  onChange: (changes: Partial<AtlasState>) => void;
  onGeometry: (distance: number) => void;
  onPlacePoint: (anchor: ObservationAnchor) => void;
}

export function DistancePanel({ state, onChange, onGeometry, onPlacePoint }: Props) {
  const { observationAnchor: anchor, manualReferenceDistances: distances, mapView } = state;
  const [draft, setDraft] = useState<{ latitude: string; longitude: string; source: AtlasState['observationAnchor'] } | null>(null);
  const [error, setError] = useState('');
  const coordinates = draft?.source === anchor ? draft : { latitude: String(anchor.latitude), longitude: String(anchor.longitude) };
  const results = useMemo(() => distances.map((entry) => distanceCircle(anchor, entry.raw, mapView)), [anchor, distances, mapView]);

  function applyCoordinates(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const latitude = Number(coordinates.latitude);
    const longitude = Number(coordinates.longitude);
    if (!coordinates.latitude.trim() || !coordinates.longitude.trim() ||
        !Number.isFinite(latitude) || !Number.isFinite(longitude) ||
        Math.abs(latitude) > 90 || Math.abs(longitude) > 180) {
      setError('위도는 −90~90°, 경도는 −180~180°로 입력하세요.');
      return;
    }
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    if (state.selectedPointId === null || (submitter instanceof HTMLButtonElement && submitter.value === 'add')) {
      onPlacePoint({ latitude, longitude });
    } else {
      onChange({ observationAnchor: { latitude, longitude } });
    }
    setDraft(null);
    setError('');
  }

  function updateDistance(id: string, fields: Partial<AtlasState['manualReferenceDistances'][number]>) {
    onChange({ manualReferenceDistances: distances.map((entry) => entry.id === id ? { ...entry, ...fields } : entry) });
  }

  return (
    <section className="panel atlas-panel distance-panel" aria-labelledby="distance-title">
      <header className="section-heading atlas-panel-heading">
        <div><h2 id="distance-title">거리 비교</h2><p>직접 지정한 거리 비교 원</p></div>
        <button type="button" className="atlas-inline-button" disabled={distances.length >= MAX_DISTANCES} onClick={() =>
          onChange({ manualReferenceDistances: [...distances, {
            id: entryId(), raw: '1000', color: colors[distances.length % colors.length]!, visible: true,
          }] })}><Plus aria-hidden="true" />거리 추가</button>
      </header>
      <form onSubmit={applyCoordinates}>
        <fieldset className="coordinates">
          <legend><LocateFixed aria-hidden="true" />관찰 기준점</legend>
          <label>위도<input type="number" min="-90" max="90" step="any" required value={coordinates.latitude}
            onChange={(event) => { setDraft({ ...coordinates, latitude: event.target.value, source: anchor }); setError(''); }} /></label>
          <label>경도<input type="number" min="-180" max="180" step="any" required value={coordinates.longitude}
            onChange={(event) => { setDraft({ ...coordinates, longitude: event.target.value, source: anchor }); setError(''); }} /></label>
          <div className="coordinate-actions">
            <button type="submit" disabled={!state.selectedPointId}>좌표 적용</button>
            <button type="submit" value="add" className="atlas-inline-button" disabled={state.energyPoints.length >= MAX_ENERGY_POINTS}>
              <Plus aria-hidden="true" />새 지점 추가
            </button>
          </div>
          {error && draft?.source === anchor && <p className="error-text" role="alert">{error}</p>}
        </fieldset>
      </form>
      {!state.selectedPointId && distances.length > 0 && <p className="helper">지점을 추가하면 이 거리로 비교 원을 그립니다.</p>}
      <ul className="distance-list" aria-label="직접 지정한 거리 비교 원">
        {distances.map((entry, index) => {
          const result = results[index];
          const errorId = `distance-status-${index}`;
          return <li key={entry.id} className="distance-row">
            <div className="distance-fields">
              <input type="checkbox" aria-label={`거리 ${index + 1} 지도에 표시`} checked={entry.visible}
                onChange={(event) => updateDistance(entry.id, { visible: event.target.checked })} />
              <input type="color" aria-label={`거리 ${index + 1} 원 색상`} value={entry.color}
                onChange={(event) => updateDistance(entry.id, { color: event.target.value })} />
              <label className="distance-value">
                <input type="text" inputMode="decimal" aria-label={`거리 ${index + 1} (km)`}
                  aria-invalid={result?.status === 'invalid-input' || result?.status === 'numerical-error'}
                  aria-describedby={result?.status === 'available' && !state.selectedPointId ? undefined : errorId} value={entry.raw}
                  onChange={(event) => updateDistance(entry.id, { raw: event.target.value })} />
                <span aria-hidden="true">km</span>
              </label>
              <button type="button" className="icon-button atlas-icon-button" aria-label={`거리 ${index + 1} 삭제`}
                onClick={() => onChange({ manualReferenceDistances: distances.filter((item) => item.id !== entry.id) })}>
                <X aria-hidden="true" />
              </button>
            </div>
            {result?.status === 'available'
              ? state.selectedPointId && <div id={errorId} className="helper distance-detail distance-measure">
                <span>WGS84 표본 면적</span><strong>≈ {areaFormatter.format(result.areaKm2)} km²</strong>
                {!entry.visible && <span>지도에서 숨김</span>}
              </div>
              : <div id={errorId} className="distance-detail distance-error">
                <span>{result?.message}</span>
                {result?.distanceKm !== undefined && <button type="button" className="text-action"
                  onClick={() => onGeometry(result.distanceKm!)}>구면에서 비교</button>}
              </div>}
          </li>;
        })}
      </ul>
      {distances.length === 0 && <p className="helper">지도에 비교할 거리를 추가하세요.</p>}
      {distances.length >= MAX_DISTANCES && <p className="helper">비교 거리는 {MAX_DISTANCES}개까지 추가할 수 있습니다.</p>}
    </section>
  );
}
