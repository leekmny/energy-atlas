import { type KeyboardEvent, type RefObject } from 'react';
import { EARTH_RADIUS_KM, sphereCap } from '../domain/geometry';

const tabs = {
  units: '단위',
  geometry: '기하',
  effects: '영향의 종류',
  sources: '출처와 한계',
} as const;

export type LearnTab = keyof typeof tabs;
const tabIds = Object.keys(tabs) as LearnTab[];

const effects = [
  { key: 'pressure', title: '충격파', text: '공기 압력이 급격히 변하며 퍼집니다. 압력 변화와 튀어 오르는 잔해가 부상을 일으킬 수 있습니다.' },
  { key: 'heat', title: '열과 빛', text: '강한 열과 빛이 방출됩니다. 피부에 화상을 입히거나 눈을 손상시킬 수 있습니다.' },
  { key: 'radiation', title: '초기 방사선', text: '폭발 직후 방출되는 전리 방사선입니다. 몸이 흡수한 선량과 방사선의 종류에 따라 영향이 달라집니다.' },
  { key: 'fallout', title: '낙진', text: '방사성 물질이 섞인 입자가 지표에 내려앉는 현상입니다. 입자는 바람에 이동하며 지표와 물을 오염시킬 수 있습니다.' },
] as const;

const sourceLinks = {
  nist: 'https://www.nist.gov/pml/special-publication-811/nist-guide-si-appendix-b-conversion-factors/nist-guide-si-appendix-b8',
  cdc: 'https://www.cdc.gov/radiation-emergencies/about/nuclear-blast-faq.html',
  osha: 'https://www.osha.gov/emergency-preparedness/radiation/background',
  geographiclib: 'https://geographiclib.sourceforge.io/html/js/tutorial-3-examples.html',
  sphere: 'https://mathworld.wolfram.com/SphericalCap.html',
  decimal: 'https://mikemcl.github.io/decimal.js/',
  naturalEarth: 'https://www.naturalearthdata.com/about/terms-of-use/',
  boundaries: 'https://github.com/nvkelso/natural-earth-vector/blob/v5.1.2/geojson/ne_110m_admin_0_boundary_lines_land.geojson',
  countryNames: 'https://www.naturalearthdata.com/downloads/110m-cultural-vectors/110m-admin-0-countries/',
};

const format = new Intl.NumberFormat('ko-KR', { maximumSignificantDigits: 8 });
const spherePresets = [
  { label: '0 km', value: '0' },
  { label: '반구', value: String(Math.PI * EARTH_RADIUS_KM / 2) },
  { label: '구 전체', value: String(Math.PI * EARTH_RADIUS_KM) },
];

export function LearnPanel({ tab, setTab, distance, setDistance, sectionRef }: {
  tab: LearnTab;
  setTab: (tab: LearnTab) => void;
  distance: string;
  setDistance: (distance: string) => void;
  sectionRef: RefObject<HTMLElement | null>;
}) {
  const sphere = sphereCap(distance.trim() ? Number(distance) : NaN);

  function handleTabs(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const last = tabIds.length - 1;
    let next = index;
    if (event.key === 'ArrowRight') next = (index + 1) % tabIds.length;
    else if (event.key === 'ArrowLeft') next = (index + last) % tabIds.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = last;
    else return;
    event.preventDefault();
    const target = tabIds[next]!;
    setTab(target);
    document.getElementById(`learn-tab-${target}`)?.focus();
  }

  return (
    <section className="panel atlas-panel learn-panel" id="learn" aria-labelledby="learn-title" tabIndex={-1} ref={sectionRef}>
      <header className="atlas-panel-heading"><h2 id="learn-title">계산과 해석</h2></header>
      <div role="tablist" aria-label="계산과 해석 주제" className="learn-tabs">
        {tabIds.map((item, index) => <button type="button" role="tab" key={item} id={`learn-tab-${item}`}
          tabIndex={item === tab ? 0 : -1} aria-selected={item === tab} aria-controls={`learn-panel-${item}`}
          onKeyDown={(event) => handleTabs(event, index)} onClick={() => setTab(item)}>{tabs[item]}</button>)}
      </div>
      {tabIds.map((item) => <div key={item} role="tabpanel" id={`learn-panel-${item}`}
        aria-labelledby={`learn-tab-${item}`} hidden={tab !== item} tabIndex={0} className="learn-content">
        {item === 'units' && <div className="learn-unit-sheet">
          <div className="learn-copy">
            <h3>TNT 환산 에너지</h3>
            <p>kt, Mt, Gt, Tt는 단계마다 1,000배씩 커집니다. 에너지 비율은 두 에너지의 총량을 비교합니다.</p>
            <p>에너지가 같아도 방출되는 매질과 조건에 따라 관찰되는 현상은 달라집니다.</p>
            <p>로그 축에서 1 J는 0, 0.1 J는 −1에 표시됩니다.</p>
          </div>
          <div className="learn-unit-equation">
            <p className="formula">1 t TNT = 4.184 × 10<sup>9</sup> J</p>
            <a href={sourceLinks.nist}>NIST SP 811 부록 B.8</a>
          </div>
        </div>}
        {item === 'geometry' && <>
          <h3>구면 원판의 면적</h3>
          <p>반지름 {EARTH_RADIUS_KM} km인 구에서 중심점으로부터 표면 거리 s 이내인 면적을 구합니다. 지도 거리 원에는 WGS84 타원체를 사용합니다.</p>
          <div className="sphere-workbench">
            <div className="sphere-controls">
              <label>구면 표면 거리 (km)<input type="number" min="0" step="any" value={distance}
                aria-invalid={sphere.status === 'unsupported'} aria-describedby="sphere-result"
                onChange={(event) => setDistance(event.target.value)} /></label>
              <div className="sphere-presets" role="group" aria-label="구면 거리 예시">
                {spherePresets.map(({ label, value }) => <button type="button" key={label}
                  aria-pressed={distance === value} onClick={() => setDistance(value)}>{label}</button>)}
              </div>
            </div>
            <div className="sphere-reading">
              <div id="sphere-result" aria-live="polite" className="sphere-result">
                {sphere.status === 'illustrative' ? <>
                  <strong>{format.format(sphere.areaKm2)} km²</strong>
                  <span>구 전체 면적의 {format.format(sphere.share * 100)}%</span>
                  <span>중심각 {format.format(sphere.theta)} rad</span>
                </> : <p className="error-text">{sphere.message}</p>}
              </div>
              {sphere.status === 'illustrative' && <progress aria-label="구 전체 면적에서 차지하는 비율" max="1" value={sphere.share} />}
            </div>
          </div>
          <p className="formula">θ = s / R　　A = 4πR² sin²(θ/2)</p>
          <p>범위는 0 ≤ s ≤ πR입니다. <a href={sourceLinks.sphere}>MathWorld의 구면 마개 공식</a></p>
        </>}
        {item === 'effects' && <>
          <h3>핵폭발에서 나타나는 현상</h3>
          <p>아래 그림은 현상의 종류를 구분하는 개념도입니다.</p>
          <div className="effects-grid">{effects.map((effect) => <article key={effect.key}>
            <div className={`concept concept-${effect.key}`} aria-hidden="true"><i /><i /><i /></div>
            <h4>{effect.title}</h4><p>{effect.text}</p>
          </article>)}</div>
          <ul className="learn-links" aria-label="관련 출처">
            <li><a href={sourceLinks.cdc}>미국 CDC 핵폭발 FAQ</a></li>
            <li><a href={sourceLinks.osha}>미국 OSHA 방사선 비상 대응 개요</a></li>
          </ul>
        </>}
        {item === 'sources' && <>
          <h3>계산 근거와 적용 범위</h3>
          <div className="learn-source-grid">
            <article>
              <h4>기본 지도</h4>
              <p>Natural Earth의 1억 1천만분의 1 세계 지도 자료는 해안선과 국경의 세부 모양을 단순화합니다. 실선은 국제 경계이며, 점선은 자료가 분쟁·통제선 등으로 분류한 경계입니다.</p>
              <ul className="learn-links" aria-label="기본 지도 출처">
                <li><a href={sourceLinks.boundaries}>육상 경계 원본 데이터</a></li>
                <li><a href={sourceLinks.countryNames}>국가·지역 이름 자료</a></li>
                <li><a href={sourceLinks.naturalEarth}>Natural Earth 사용 조건</a></li>
              </ul>
            </article>
            <article>
              <h4>거리 계산</h4>
              <p>직접 입력한 거리만 WGS84 표본점의 경계로 그립니다. 지도에서 표시하기 어려운 거리는 구면 기하 탭에서 비교할 수 있습니다.</p>
              <a href={sourceLinks.geographiclib}>GeographicLib 예제</a>
            </article>
            <article>
              <h4>에너지 표시</h4>
              <p>에너지는 J 단위의 십진 문자열로 저장합니다. 입력 길이와 지수에는 기술적 범위가 있으며 표시에는 선택한 유효숫자를 적용합니다.</p>
              <a href={sourceLinks.decimal}>Decimal.js 문서</a>
            </article>
          </div>
          <p>영향 탭은 각 현상의 성격을 정성적으로 다룹니다.</p>
        </>}
      </div>)}
    </section>
  );
}
