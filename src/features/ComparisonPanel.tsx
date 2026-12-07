import { useState, type FormEvent } from 'react';
import { Plus, X } from 'lucide-react';
import { displayEnergy, energyLog, energyRatio, parseEnergy, UNITS, type EnergyUnit } from '../domain/energy';
import { MAX_REFERENCES, type AtlasState } from '../domain/state';
import { Scientific } from './EnergyPanel';
import { entryId } from './entryId';

interface Props {
  state: AtlasState;
  onChange: (changes: Partial<AtlasState>) => void;
}

export function ComparisonPanel({ state, onChange }: Props) {
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [raw, setRaw] = useState('');
  const [unit, setUnit] = useState<EnergyUnit>('Mt');
  const [error, setError] = useState('');
  const canonical = state.canonicalEnergyJString;
  const refs = state.referenceEnergyEntries;
  const digits = state.displayPreferences.significantDigits;
  const rows = [
    ...(canonical ? [{ id: 'current', label: '현재 입력', canonical, reference: false as const }] : []),
    ...refs.map((entry) => ({ ...entry, reference: true as const })),
  ].map((entry) => ({ ...entry, log: energyLog(entry.canonical) }));
  const logs = rows.map((row) => row.log);
  const lower = Math.min(...logs);
  const upper = Math.max(...logs);
  const step = Math.max(1, Math.ceil((upper - lower) / 4));
  const start = Math.floor(lower / step) * step;
  const ticks = rows.length ? Array.from({ length: 6 }, (_, index) => start + index * step) : [];
  const end = ticks.at(-1) ?? 0;
  const axisOffset = rows.length && Math.abs(start) > 1_000_000 && Math.abs(start) > 100 * (end - start) ? start : 0;
  const tickFormat = new Intl.NumberFormat('ko-KR', { notation: 'compact', maximumSignificantDigits: 4 });

  function addReference(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = parseEnergy(raw, unit);
    if (parsed.status !== 'available') {
      setError(parsed.message);
      return;
    }
    const entry = { id: entryId(), label: name.trim() || `${displayEnergy(parsed.canonical, unit)} ${unit}`,
      raw, unit, canonical: parsed.canonical };
    onChange({ referenceEnergyEntries: [...refs, entry] });
    setRaw('');
    setName('');
    setError('');
    setAdding(false);
  }

  return (
    <section className="panel atlas-panel comparison-panel" id="comparison" aria-labelledby="comparison-title">
      <header className="section-heading atlas-panel-heading">
        <div><h2 id="comparison-title">에너지 비교</h2><p className="chart-scale">로그 축 <code>log₁₀(E / 1 J)</code></p></div>
        <button type="button" className="atlas-inline-button" aria-expanded={adding} aria-controls="energy-reference-form"
          disabled={refs.length >= MAX_REFERENCES}
          onClick={() => { setAdding((value) => !value); setError(''); }}>
          {adding ? <X aria-hidden="true" /> : <Plus aria-hidden="true" />}
          {adding ? '추가 닫기' : '기준값 추가'}
        </button>
      </header>
      {refs.length >= MAX_REFERENCES && <p className="helper">비교 기준값은 {MAX_REFERENCES}개까지 추가할 수 있습니다.</p>}
      <form className="reference-form" id="energy-reference-form" hidden={!adding} onSubmit={addReference}>
        <label>기준 이름<input value={name} maxLength={60} onChange={(event) => setName(event.target.value)} /></label>
        <label>기준 에너지 값<input value={raw} aria-invalid={Boolean(error)}
          aria-describedby={error ? 'reference-error' : undefined} onChange={(event) => { setRaw(event.target.value); setError(''); }} /></label>
        <label>기준 단위<select value={unit} onChange={(event) => setUnit(event.target.value as EnergyUnit)}>
          {UNITS.map((item) => <option key={item}>{item}</option>)}
        </select></label>
        <button type="submit" className="accent-button">추가</button>
        {error && <p className="error-text" role="alert" id="reference-error">{error}</p>}
      </form>
      {rows.length > 0 ? <div className="log-chart">
        <ul className="chart-legend" aria-label="비교 차트 범례">
          {canonical && <li><i className="chart-key chart-key-current" aria-hidden="true" />현재 입력</li>}
          {refs.length > 0 && <li><i className="chart-key chart-key-reference" aria-hidden="true" />비교 기준값</li>}
        </ul>
        {axisOffset !== 0 && <p className="helper chart-offset">눈금 기준값 {axisOffset.toLocaleString('ko-KR')}. 눈금에 이 값을 더해 읽으세요.</p>}
        <div className="chart-axis" aria-hidden="true">
          <div className="chart-axis-ticks">{ticks.map((tick, index) => <span key={index}
            style={{ left: `${(index / (ticks.length - 1)) * 100}%` }}>{tickFormat.format(tick - axisOffset)}</span>)}</div>
        </div>
        <ol aria-label="로그 축 에너지 비교 목록">
          {rows.map((row) => {
            const ratio = canonical && row.reference ? energyRatio(canonical, row.canonical, digits) : null;
            const joules = displayEnergy(row.canonical, 'J', digits);
            return <li key={row.reference ? `reference-${row.id}` : 'current'} className={row.reference ? '' : 'current-row'}>
              <div className="chart-label"><strong>{row.label}</strong>
                <span className="chart-energy"><Scientific value={joules === '—' ? row.canonical : joules} unit="J" /></span>
                {row.reference && <small title={`${row.raw} ${row.unit}`}><span>{row.id.startsWith('reference-') ? '단위 기준' : '입력값'}</span> {row.raw} {row.unit}</small>}
              </div>
              <div className="chart-track" role="img" aria-label={`로그 위치 ${row.log.toPrecision(7)}`}>
                <div className="chart-point" aria-hidden="true" style={{ left: `${((row.log - start) / (end - start)) * 100}%` }} />
              </div>
              <div className="chart-ratio">
                {row.reference && canonical && (ratio
                  ? <span className="chart-ratio-value"><span className="chart-ratio-label">에너지</span>{' '}
                    <span className="chart-ratio-amount"><Scientific value={ratio} />배</span></span>
                  : <span>비율 표시 범위 밖</span>)}
                {row.reference && <button type="button" className="icon-button atlas-icon-button"
                  aria-label={`${row.label} 기준 삭제`}
                  onClick={() => onChange({ referenceEnergyEntries: refs.filter((entry) => entry.id !== row.id) })}>
                  <X aria-hidden="true" />
                </button>}
              </div>
            </li>;
          })}
        </ol>
      </div> : <p className="helper">에너지를 입력하거나 비교 기준값을 추가하세요.</p>}
      <p className="helper chart-note">축에서 한 칸의 간격은 같은 배율을 나타냅니다. 배율은 현재 에너지를 기준값으로 나눈 값입니다.</p>
    </section>
  );
}
