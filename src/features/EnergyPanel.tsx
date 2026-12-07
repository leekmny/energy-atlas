import { useState } from 'react';
import { displayEnergy, MAX_DECIMAL_EXPONENT, MAX_DISPLAY_DIGITS, MIN_DISPLAY_DIGITS, parseEnergy, UNITS, type EnergyUnit } from '../domain/energy';
import type { AtlasState } from '../domain/state';

export function Scientific({ value, unit }: { value: string; unit?: string }) {
  const parts = /^(.+)e([+-]?\d+)$/i.exec(value);
  return <>{parts ? <>{parts[1]} × 10<sup>{parts[2]?.replace(/^\+/, '')}</sup></> : value}{unit && ` ${unit}`}</>;
}

function plainExponent(value: number) {
  return value.toLocaleString('en-US', { useGrouping: false, maximumFractionDigits: 0 });
}

interface Props {
  state: AtlasState;
  evaluation: ReturnType<typeof parseEnergy>;
  onChange: (changes: Partial<AtlasState>) => void;
}

export function EnergyPanel({ state, evaluation, onChange }: Props) {
  const [exploring, setExploring] = useState(false);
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

  function updateRaw(raw: string, original: EnergyUnit, selected = unit) {
    const next = parseEnergy(raw, original);
    onChange({
      rawEnergyInput: raw,
      originalEnergyUnit: original,
      selectedEnergyUnit: selected,
      canonicalEnergyJString: next.status === 'available' ? next.canonical : null,
    });
  }

  return (
    <section className="panel energy-panel" aria-labelledby="energy-title">
      <h2 id="energy-title">에너지 환산</h2>
      <div className="energy-fields">
        <div className="field">
          <label htmlFor="energy-input">에너지 값</label>
          <input id="energy-input" type="text" autoComplete="off" spellCheck={false}
            aria-describedby={canonical ? 'energy-help' : 'energy-help energy-error'}
            aria-invalid={!canonical} value={inputValue}
            onChange={(event) => updateRaw(event.target.value, unit)} />
        </div>
        <div className="field">
          <label htmlFor="energy-unit">에너지 단위</label>
          <select id="energy-unit" value={unit} onChange={(event) => {
            const selected = event.target.value as EnergyUnit;
            if (canonical) onChange({ selectedEnergyUnit: selected });
            else updateRaw(rawEnergyInput, selected, selected);
          }}>
            {UNITS.map((item) => <option key={item}>{item}</option>)}
          </select>
        </div>
      </div>
      <p id="energy-help" className="helper">소수와 과학적 표기를 사용할 수 있습니다. 예: 0.25, 2.5e12</p>
      {evaluation.status !== 'available' &&
        <p id="energy-error" className="error-text" role="alert">{evaluation.message}</p>}
      {unsupportedConversion && <p className="error-text">선택 단위로 표시할 수 없어 입력 원문을 보여 줍니다. 원본 단위는 {originalEnergyUnit}입니다.</p>}
      <button type="button" className="text-action" aria-expanded={exploring} onClick={() => setExploring((value) => !value)}>
        {exploring ? '로그 슬라이더 접기' : '로그 슬라이더 열기'}
      </button>
      {exploring &&
        <div className="range-guide">
          <label htmlFor="energy-range">로그 탐색 (J)</label>
          <input id="energy-range" type="range" min={min} max={max} step={1}
            value={log} disabled={!canonical} aria-valuetext={`10의 ${plainExponent(log)}승 J`}
            onChange={(event) => updateRaw(`1e${event.target.value}`, 'J')} />
          <div className="range-ends"><span>10<sup>{plainExponent(min)}</sup> J</span><span>10<sup>{plainExponent(max)}</sup> J</span></div>
          <p className="helper">슬라이더를 움직이면 10의 정수 거듭제곱으로 입력합니다.</p>
        </div>}
      {canonical && <>
        <div className="primary-reading" aria-live="polite">
          <span className="reading-label">줄 환산값</span>
          <output aria-label="줄 환산값"><Scientific value={displayJoules === '—' ? canonical : displayJoules!} unit="J" /></output>
          <strong><Scientific value={displayEnergy(canonical, unit, digits)} unit={unit} /></strong>
        </div>
        <dl className="unit-list">
          {UNITS.filter((item) => item !== 'J' && item !== unit).map((item) => (
            <div key={item}><dt>{item}</dt><dd><Scientific value={displayEnergy(canonical, item, digits)} /></dd></div>
          ))}
        </dl>
        <details className="canonical">
          <summary>입력 원문과 표시 정밀도</summary>
          <label>원본 입력 ({originalEnergyUnit})<input readOnly value={rawEnergyInput} onFocus={(event) => event.target.select()} /></label>
          <label>기준 에너지 (J)<input readOnly value={canonical} onFocus={(event) => event.target.select()} /></label>
          <label>표시 유효숫자 <select value={digits}
            onChange={(event) => onChange({ displayPreferences: { ...displayPreferences, significantDigits: Number(event.target.value) } })}>
            {Array.from({ length: MAX_DISPLAY_DIGITS - MIN_DISPLAY_DIGITS + 1 }, (_, index) => index + MIN_DISPLAY_DIGITS)
              .map((count) => <option key={count}>{count}</option>)}
          </select></label>
        </details>
      </>}
    </section>
  );
}
