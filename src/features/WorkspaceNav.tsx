import { useEffect, useState, type MouseEventHandler } from 'react';
import { BookOpen, ChartNoAxesColumn, Map as MapIcon, SlidersHorizontal } from 'lucide-react';

const destinations = [
  { id: 'map', label: '지도', Icon: MapIcon },
  { id: 'energy', label: '에너지·거리', Icon: SlidersHorizontal },
  { id: 'comparison', label: '비교', Icon: ChartNoAxesColumn },
  { id: 'learn', label: '설명', Icon: BookOpen },
] as const;
type Section = typeof destinations[number]['id'];

export function WorkspaceNav({ onNavigate }: { onNavigate: MouseEventHandler<HTMLAnchorElement> }) {
  const [current, setCurrent] = useState<Section>('map');

  useEffect(() => {
    const sections = destinations.flatMap(({ id }) => {
      const element = document.getElementById(id);
      return element ? [{ id, element }] : [];
    });
    let frame = 0;
    function syncScroll() {
      frame = 0;
      if (window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2) {
        setCurrent('learn');
        return;
      }
      const line = Math.min(window.innerHeight * 0.25, 165);
      const visible = sections.map(({ id, element }) => ({ id, rect: element.getBoundingClientRect() }))
        .filter(({ rect }) => rect.top <= line && rect.bottom > line)
        .sort((a, b) => b.rect.top - a.rect.top);
      const first = visible[0];
      if (!first) return;
      // The map and input panel start on the same row in the desktop layout.
      setCurrent(previous => visible.some(item => item.id === previous && Math.abs(item.rect.top - first.rect.top) < 2) ? previous : first.id);
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(syncScroll);
    }
    function syncFocus(event: FocusEvent) {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const section = sections.find(({ element }) => element.contains(target));
      if (section) setCurrent(section.id);
    }
    schedule();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    document.addEventListener('focusin', syncFocus);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      document.removeEventListener('focusin', syncFocus);
    };
  }, []);

  return <nav className="workspace-nav" aria-label="작업 영역">
    {destinations.map(({ id, label, Icon }) =>
      <a key={id} href={`#${id}`} aria-current={current === id ? 'location' : undefined} onClick={onNavigate}>
        <Icon aria-hidden="true" />{label}
      </a>)}
  </nav>;
}
