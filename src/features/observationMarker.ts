import { Marker } from 'maplibre-gl';
import { displayEnergy, energyGeographicRadius, energyVisualScale } from '../domain/energy';
import type { Anchor } from '../domain/geometry';
import type { EnergyPoint } from '../domain/state';

const formatRadius = new Intl.NumberFormat('ko-KR', { maximumSignificantDigits: 4 });

export function acknowledgeObservationMarker(record: { button: HTMLButtonElement }, scale?: number | null) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  record.button.querySelector('.atlas-map__burst')?.remove();
  const burst = document.createElement('span');
  burst.className = 'atlas-map__burst';
  burst.setAttribute('aria-hidden', 'true');
  const activeScale = scale ?? (Number(record.button.dataset.energyScale) || 0.65);
  burst.style.setProperty('--burst-scale', Math.max(0.45, activeScale).toFixed(3));

  const flash = document.createElement('span');
  flash.className = 'atlas-map__burst-flash';
  const primaryWave = document.createElement('span');
  primaryWave.className = 'atlas-map__burst-wave atlas-map__burst-wave--primary';
  const secondaryWave = document.createElement('span');
  secondaryWave.className = 'atlas-map__burst-wave atlas-map__burst-wave--secondary';

  secondaryWave.addEventListener('animationend', () => burst.remove(), { once: true });
  burst.append(flash, primaryWave, secondaryWave);
  record.button.append(burst);
}

export function createObservationMarker(point: EnergyPoint, acknowledgePlacement: boolean, onSelect: () => void, onMove: (anchor: Anchor) => void) {
  const button = document.createElement('button');
  button.type = 'button';
  button.tabIndex = -1; // The observation point list provides keyboard selection.
  button.className = 'atlas-map__marker';
  button.dataset.pointId = point.id;

  const icon = document.createElement('span');
  icon.className = 'atlas-map__point-icon';
  icon.setAttribute('aria-hidden', 'true');
  button.append(icon);

  const label = document.createElement('span');
  label.className = 'atlas-map__point-label';
  label.setAttribute('aria-hidden', 'true');
  button.append(label);

  if (acknowledgePlacement) {
    acknowledgeObservationMarker({ button }, energyVisualScale(point.canonicalEnergyJString));
  }

  const marker = new Marker({ element: button, opacityWhenCovered: '0' });
  button.addEventListener('click', (event) => {
    event.stopPropagation();
    onSelect();
  });
  marker.on('dragend', () => {
    const point = marker.getLngLat().wrap();
    onMove({ latitude: point.lat, longitude: point.lng });
  });
  return { marker, button, label, anchor: point.anchor };
}

export function updateObservationMarker(record: ReturnType<typeof createObservationMarker>, point: EnergyPoint, selected: boolean, significantDigits: number, pointNumber: number) {
  const { marker, button, label } = record;
  if (marker.isDraggable() !== selected) marker.setDraggable(selected);
  const canonical = point.canonicalEnergyJString;
  const value = canonical ? displayEnergy(canonical, point.selectedEnergyUnit, significantDigits) : null;
  const text = value && value !== '—' ? `${value} ${point.selectedEnergyUnit}` : canonical ? `${canonical} J` : '입력 확인';
  const scale = energyVisualScale(canonical);
  const geographic = energyGeographicRadius(canonical);
  const radiusLabel = geographic?.displayRadiusKm !== null && geographic?.displayRadiusKm !== undefined
    ? ` · 상대 범위 ${formatRadius.format(geographic.displayRadiusKm)} km`
    : '';
  const accessibleName = `관찰점 ${pointNumber}, ${text}`;
  if (label.textContent !== text) label.textContent = text;
  button.dataset.energyScale = scale === null ? '0' : scale.toFixed(4);
  button.dataset.energyRadiusKm = geographic?.displayRadiusKm ? geographic.displayRadiusKm.toFixed(4) : '0';
  button.dataset.selected = String(selected);
  button.dataset.valid = String(Boolean(canonical));
  button.setAttribute('aria-label', accessibleName);
  button.setAttribute('aria-pressed', String(selected));
  button.title = selected ? `${accessibleName}${radiusLabel} · 드래그하여 이동` : `${accessibleName}${radiusLabel}`;
}
