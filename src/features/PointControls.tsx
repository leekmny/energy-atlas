import { displayEnergy } from '../domain/energy';
import { Eraser, Layers, MapPin, Trash2 } from 'lucide-react';
import type { AtlasState } from '../domain/state';

interface Props {
  state: AtlasState;
  onSelect: (id: string) => void;
  onDeleteSelected: () => void;
  onClear: () => void;
  onBordersChange: (visible: boolean) => void;
}

export function PointControls({ state, onSelect, onDeleteSelected, onClear, onBordersChange }: Props) {
  const { energyPoints, selectedPointId, displayPreferences } = state;
  return <div className="point-controls">
    <div className="point-actions">
      <div className="point-picker">
        <label htmlFor="energy-point-select"><MapPin aria-hidden="true" />선택한 지점</label>
        <select id="energy-point-select" value={selectedPointId ?? ''} disabled={!energyPoints.length} onChange={event => onSelect(event.target.value)}>
          {!energyPoints.length && <option value="">지도가 비어 있습니다</option>}
          {energyPoints.map((point, index) => {
            const value = point.canonicalEnergyJString && displayEnergy(point.canonicalEnergyJString, point.selectedEnergyUnit, displayPreferences.significantDigits);
            const reading = !value ? '입력 확인' : value === '—' ? '단위 표시 범위 밖' : `${value} ${point.selectedEnergyUnit}`;
            return <option key={point.id} value={point.id}>
              {index + 1}번 · {reading} · {point.anchor.latitude.toFixed(2)}°, {point.anchor.longitude.toFixed(2)}°
            </option>;
          })}
        </select>
      </div>
      <div className="point-delete">
        <button type="button" disabled={selectedPointId === null} onClick={onDeleteSelected}><Eraser aria-hidden="true" />선택 지우기</button>
        <button type="button" disabled={!energyPoints.length} onClick={onClear}><Trash2 aria-hidden="true" />전체 지우기</button>
      </div>
    </div>
    <div className="point-layers">
      <label><Layers aria-hidden="true" /><input type="checkbox" checked={displayPreferences.showBorders} onChange={event => onBordersChange(event.target.checked)} />국경선 표시</label>
      {displayPreferences.showBorders && <span className="border-key"><i />국경 <i className="border-other" />분쟁·기타 경계</span>}
      <span role="status" className="point-count">관찰 지점 {energyPoints.length}개</span>
    </div>
  </div>;
}
