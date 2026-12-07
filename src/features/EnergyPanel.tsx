import { useState, type FormEvent } from 'react';
import { ChevronDown, MapPin, SlidersHorizontal } from 'lucide-react';
import {
  displayEnergy, energyGeographicRadius, energyScaleRegime, MAX_DECIMAL_EXPONENT, MAX_DISPLAY_DIGITS,
  MIN_DISPLAY_DIGITS, nearestEnergyBenchmark, parseEnergy, parseInlineEnergyUnit, UNITS, type EnergyUnit,
} from '../domain/energy';
import type { AtlasState } from '../domain/state';

export function Scientific({ value, unit }: { value: string; unit?: string }) {
  const parts = /^(.+)e([+-]?\d+)$/i.exec(value);
  return <>{parts ? <>{parts[1]}<span className="scientific-power"> × 10<sup>{parts[2]?.replace(/^\+/, '')}</sup></span></> : value}
    {unit && <span className="scientific-unit"> {unit}</span>}</>;
}

function plainExponent(value: number) {
  return value.toLocaleString('en-US', { useGrouping: false, maximumFractionDigits: 0 });
}

const ENERGY_PRESETS: ReadonlyArray<{ label: string; raw: string; unit: EnergyUnit; title: string }> = [
  { label: '15 kt', raw: '15', unit: 'kt', title: '15 kt (6.276 × 10¹³ J · 상대 범위 4.93 km)' },
  { label: '1 Mt', raw: '1', unit: 'Mt', title: '1 Mt (4.184 × 10¹⁵ J · 상대 범위 20 km)' },
  { label: '50 Mt', raw: '50', unit: 'Mt', title: '50 Mt (2.092 × 10¹⁷ J · 상대 범위 73.7 km)' },
  { label: '1 Gt', raw: '1', unit: 'Gt', title: '1 Gt (4.184 × 10¹⁸ J · 상대 범위 200 km)' },
  { label: '100 Gt', raw: '100', unit: 'Gt', title: '100 Gt (4.184 × 10²⁰ J · 상대 범위 928 km)' },
  { label: '100 Tt', raw: '100', unit: 'Tt', title: '100 Tt (4.184 × 10²³ J · 상대 범위 9,283 km)' },
];
const formatRadius = new Intl.NumberFormat('ko-KR', { maximumSignificantDigits: 4 });
const formatPercent = new Intl.NumberFormat('ko-KR', { maximumSignificantDigits: 3 });

interface Props {
  state: AtlasState;
  evaluation: ReturnType<typeof parseEnergy>;
  showSurfaceScaling?: boolean;
  onChange: (changes: Partial<AtlasState>) => void;
  onApplyToMap: () => void;
}

export function EnergyPanel({ state, evaluation, showSurfaceScaling = false, onChange, onApplyToMap }: Props) {
  const [exploring, setExploring] = useState(false);
  const [appliedNotice, setAppliedNotice] = useState<{ canonical: string; unit: EnergyUnit; text: string } | null>(null);
  const { selectedEnergyUnit: unit, rawEnergyInput, originalEnergyUnit, displayPreferences } = state;
  const canonical = evaluation.status === 'available' ? evaluation.canonical : null;
  const digits = displayPreferences.significantDigits;
  const converted = canonical && unit !== originalEnergyUnit
    ? displayEnergy(canonical, unit, digits)
    : null;
  const inputValue = converted && converted !== '—' ? converted : rawEnergyInput;
  const unsupportedConversion = converted === '—';
  const log = canonical ? Number(canonical.split('e')[1]) : 0;
  const outsideGuide = log < 0 || log > 24;
  const min = outsideGuide ? Math.max(-MAX_DECIMAL_EXPONENT, log - 12) : 0;
  const max = outsideGuide ? Math.min(MAX_DECIMAL_EXPONENT, log + 12) : 24;
  const displayJoules = canonical ? displayEnergy(canonical, 'J', digits) : null;
  const geographicRadius = energyGeographicRadius(canonical, 'cube-root');
  const surfaceRadius = showSurfaceScaling ? energyGeographicRadius(canonical, 'square-root') : null;
  const regime = energyScaleRegime(canonical);
  const benchmark = nearestEnergyBenchmark(canonical);
  const visibleNotice = appliedNotice && appliedNotice.canonical === canonical && appliedNotice.unit === unit
    ? appliedNotice.text
    : '';

  function updateRaw(raw: string, original: EnergyUnit, selected = unit) {
    const next = parseEnergy(raw, original);
    setAppliedNotice(null);
    onChange({
      rawEnergyInput: raw,
      originalEnergyUnit: original,
      selectedEnergyUnit: selected,
      canonicalEnergyJString: next.status === 'available' ? next.canonical : null,
    });
  }

  function handleEnergyInput(rawValue: string) {
    const inline = parseInlineEnergyUnit(rawValue);
    if (inline) {
      updateRaw(inline.raw, inline.unit, inline.unit);
      return;
    }
    updateRaw(rawValue, unit);
  }

  function applyCurrentEnergy(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canonical) return;
    const shown = displayEnergy(canonical, unit, digits);
    const reading = shown && shown !== '—' ? `${shown} ${unit}` : `${canonical} J`;
    const creating = state.selectedPointId === null;
    onApplyToMap();
    setAppliedNotice({
      canonical,
      unit,
      text: creating
        ? `현재 기준점에 새 관찰점을 추가하고 ${reading}를 적용했습니다.`
        : `선택한 관찰점에 ${reading}를 적용했습니다.`,
    });
  }

  return (
    <section className="panel atlas-panel energy-panel" aria-labelledby="energy-title">
      <header className="atlas-panel-heading"><h2 id="energy-title">에너지 환산</h2></header>
      <form className="energy-form" onSubmit={applyCurrentEnergy}>
        <div className="energy-fields">
          <div className="field">
            <label htmlFor="energy-input">에너지 값</label>
            <input id="energy-input" type="text" autoComplete="off" spellCheck={false}
              aria-describedby={canonical ? 'energy-help' : 'energy-help energy-error'}
              aria-invalid={!canonical} value={inputValue}
              onChange={(event) => handleEnergyInput(event.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="energy-unit">에너지 단위</label>
            <select id="energy-unit" value={unit} onChange={(event) => {
              const selected = event.target.value as EnergyUnit;
              updateRaw(inputValue, selected, selected);
            }}>
              {UNITS.map((item) => <option key={item}>{item}</option>)}
            </select>
          </div>
        </div>
        <div className="energy-presets" role="group" aria-label="에너지 규모 프리셋">
          {ENERGY_PRESETS.map((preset) => {
            const active = inputValue.trim() === preset.raw && unit === preset.unit;
            return (
              <button
                key={preset.label}
                type="button"
                className="energy-preset-chip"
                title={preset.title}
                aria-pressed={active}
                onClick={() => {
                  updateRaw(preset.raw, preset.unit, preset.unit);
                  onApplyToMap();
                }}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
        <div className="energy-actions">
          <button type="submit" className="accent-button atlas-inline-button energy-apply-button" disabled={!canonical}>
            <MapPin aria-hidden="true" />지도에 적용
          </button>
          <p id="energy-help" className="helper energy-input-help">예: <code>0.25</code>, <code>2.5e12</code>, <code>32mt</code>, <code>123gt</code> (단위 붙여 입력 가능)</p>
        </div>
      </form>
      {visibleNotice && <p className="helper energy-apply-status" role="status">{visibleNotice}</p>}
      {evaluation.status !== 'available' &&
        <p id="energy-error" className="error-text" role="alert">{evaluation.message}</p>}
      {unsupportedConversion && <p className="error-text">선택 단위로 표시할 수 없어 입력 원문을 보여 줍니다. 원본 단위는 {originalEnergyUnit}입니다.</p>}
      <button type="button" className="text-action atlas-inline-button energy-explorer" aria-expanded={exploring}
        aria-controls="energy-range-guide" onClick={() => setExploring((value) => !value)}>
        <SlidersHorizontal aria-hidden="true" />{exploring ? '로그 슬라이더 접기' : '로그 슬라이더 열기'}
      </button>
        <div className="range-guide" id="energy-range-guide" hidden={!exploring}>
          <label htmlFor="energy-range">로그 탐색 (J)</label>
          <input id="energy-range" type="range" min={min} max={max} step={1}
            value={log} disabled={!canonical} aria-valuetext={`10의 ${plainExponent(log)}승 J`}
            onChange={(event) => updateRaw(`1e${event.target.value}`, 'J')} />
          <div className="range-ends"><span>10<sup>{plainExponent(min)}</sup> J</span><span>10<sup>{plainExponent(max)}</sup> J</span></div>
          <p className="helper">슬라이더를 움직이면 10의 정수 거듭제곱으로 입력합니다.</p>
        </div>
      {canonical && <>
        <div className="primary-reading" aria-live="polite">
          <span className="reading-label">줄 환산값</span>
          <output aria-label="줄 환산값"><Scientific value={displayJoules === '—' ? canonical : displayJoules!} unit="J" /></output>
          {unit !== 'J' && <strong><Scientific value={displayEnergy(canonical, unit, digits)} unit={unit} /></strong>}
          {geographicRadius && (
            <div className="energy-map-radius">
              <div className="energy-radius-row">
                <span>지도 상대 범위 (E¹/³)</span>
                <strong>
                  {geographicRadius.displayRadiusKm !== null
                    ? `${formatRadius.format(geographicRadius.displayRadiusKm)} km${geographicRadius.coversGlobe ? ' · 전 표면 100%' : geographicRadius.earthSurfaceFraction >= 0.001 ? ` · 지구 ${formatPercent.format(geographicRadius.earthSurfaceFraction * 100)}%` : ''}`
                    : '1 m 미만'}
                </strong>
              </div>
              {surfaceRadius && (
                <div className="energy-radius-row energy-radius-surface">
                  <span>표면적 비례 (E¹/²)</span>
                  <strong>
                    {surfaceRadius.displayRadiusKm !== null
                      ? `${formatRadius.format(surfaceRadius.displayRadiusKm)} km${surfaceRadius.coversGlobe ? ' (전 표면 도달)' : ''}`
                      : '1 m 미만'}
                  </strong>
                </div>
              )}
              {benchmark && (
                <div className="energy-benchmark-row">
                  <span>근접 자연 기준</span>
                  <b>{benchmark.benchmark.name} ({benchmark.benchmark.display}){benchmark.ratio ? `의 ${benchmark.ratio}배` : ''}</b>
                </div>
              )}
              {regime && (
                <small className="energy-regime-note" data-regime={regime.id}>
                  {regime.label} · {regime.detail}
                </small>
              )}
            </div>
          )}
        </div>
        <dl className="unit-list" aria-label="다른 단위로 환산한 값">
          {UNITS.filter((item) => item !== 'J' && item !== unit).map((item) => (
            <div key={item}><dt>{item}</dt><dd><Scientific value={displayEnergy(canonical, item, digits)} /></dd></div>
          ))}
        </dl>
        <details className="canonical">
          <summary>입력 원문과 표시 정밀도<ChevronDown aria-hidden="true" /></summary>
          <div className="energy-precision-fields">
            <label>원본 입력 ({originalEnergyUnit})<input readOnly value={rawEnergyInput} onFocus={(event) => event.target.select()} /></label>
            <label>기준 에너지 (J)<input readOnly value={canonical} onFocus={(event) => event.target.select()} /></label>
            <label>표시 유효숫자 <select value={digits}
              onChange={(event) => onChange({ displayPreferences: { ...displayPreferences, significantDigits: Number(event.target.value) } })}>
              {Array.from({ length: MAX_DISPLAY_DIGITS - MIN_DISPLAY_DIGITS + 1 }, (_, index) => index + MIN_DISPLAY_DIGITS)
                .map((count) => <option key={count}>{count}</option>)}
            </select></label>
          </div>
        </details>
      </>}
    </section>
  );
}
