import { Marker } from 'maplibre-gl';
import { displayEnergy } from '../domain/energy';
import type { Anchor } from '../domain/geometry';
import type { EnergyPoint } from '../domain/state';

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

  if (acknowledgePlacement) {
    const stamp = document.createElement('span');
    stamp.className = 'atlas-map__point-stamp';
    stamp.setAttribute('aria-hidden', 'true');
    stamp.addEventListener('animationend', () => stamp.remove(), { once: true });
    button.append(stamp);
  }

  const label = document.createElement('span');
  label.className = 'atlas-map__point-label';
  label.setAttribute('aria-hidden', 'true');
  button.append(label);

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
  const accessibleName = `관찰점 ${pointNumber}, ${text}`;
  if (label.textContent !== text) label.textContent = text;
  button.dataset.selected = String(selected);
  button.dataset.valid = String(Boolean(canonical));
  button.setAttribute('aria-label', accessibleName);
  button.setAttribute('aria-pressed', String(selected));
  button.title = selected ? `${accessibleName} · 드래그하여 이동` : accessibleName;
}
