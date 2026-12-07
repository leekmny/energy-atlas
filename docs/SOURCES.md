# 출처와 사용 조건

아래 원문은 2026-12-07(한국 표준시)에 확인했습니다. 앱에서 사용하는 식과 기호는 [계산식](FORMULAS.md)에, 적용 범위는 [알려진 제한](LIMITATIONS.md)에 정리했습니다. 패키지 버전은 같은 날 `npm ls --depth=0`으로 설치 결과를 확인했습니다.

## 에너지 환산과 수치 처리

| 자료 | 확인한 항목 | 적용과 사용 범위 |
| --- | --- | --- |
| **NIST Guide to the SI**, SP 811, NIST. 웹판 2025-08-18 갱신. [부록 B.8](https://www.nist.gov/pml/special-publication-811/nist-guide-si-appendix-b-conversion-factors/nist-guide-si-appendix-b8) · [부록 B.9](https://www.nist.gov/pml/special-publication-811/nist-guide-si-appendix-b-conversion-factors/nist-guide-si-appendix-b9) · [각주](https://www.nist.gov/pml/special-publication-811/nist-guide-si-footnotes) | B.8의 T 항목 및 B.9의 Energy 항목에 있는 TNT 1톤의 에너지 환산값과 각주 25 | `src/domain/energy/`에서 `1 t TNT = 4.184 × 10⁹ J`를 사용합니다. 각주는 이 값이 정의값임을 명시합니다. 표와 본문은 복제하지 않았습니다. |
| **Metric (SI) Prefixes**, NIST. [원문](https://www.nist.gov/pml/owm/metric-si-prefixes) | Prefixes 표의 kilo, mega, giga, tera | `src/domain/energy/`에서 TNT 환산 에너지에 각각 `10³`, `10⁶`, `10⁹`, `10¹²` 배수를 적용합니다. 참고한 범위는 접두어의 기호와 배수입니다. |
| **decimal.js API**, Michael Mclaughlin, 설치판 10.6.0. [공식 문서](https://mikemcl.github.io/decimal.js/) · [라이선스](https://github.com/MikeMcl/decimal.js/blob/master/LICENCE.md) | 문자열 생성자, `precision`, `rounding`, `minE`, `maxE`, `toExponential` | `src/domain/energy/`에서 십진 입력과 단위를 계산하고 과학적 표기 문자열을 저장합니다. 라이브러리의 지수 설정 한계는 ±9 × 10¹⁵입니다. 프로젝트 설정에 따른 입출력 제한은 [알려진 제한](LIMITATIONS.md)을 참고하세요. 설치본 `LICENCE.md`에서 MIT 라이선스와 고지 보존 조건을 확인했습니다. |

## 지도와 기하

| 자료 | 확인한 항목 | 적용과 사용 범위 |
| --- | --- | --- |
| **MapLibre GL JS**, MapLibre contributors, 설치판 6.21.0. [공식 문서](https://maplibre.org/maplibre-gl-js/docs/) · [지구본 예제](https://maplibre.org/maplibre-gl-js/docs/examples/display-a-globe-with-a-vector-map/) · [Map](https://maplibre.org/maplibre-gl-js/docs/API/classes/Map/) · [Marker](https://maplibre.org/maplibre-gl-js/docs/API/classes/Marker/) · [라이선스](https://github.com/maplibre/maplibre-gl-js/blob/main/LICENSE.txt) | ESM과 CSS, 지구본 투영 예제, `Map.setProjection`, `Map.setRenderWorldCopies`, `Marker`의 드래그 이벤트 | `src/features/AtlasMap.tsx`에서 2D 지도, 지구본, 기준점 조작을 구현합니다. 공식 예제 URL의 데모 타일은 사용하지 않습니다. 설치본 `LICENSE.txt`에서 BSD-3-Clause 및 함께 배포된 코드의 고지문을 확인했습니다. |
| **GeographicLib JavaScript — Examples of use**, Charles F. F. Karney, `geographiclib-geodesic` 2.2.0. [공식 예제](https://geographiclib.sourceforge.io/html/js/tutorial-3-examples.html) · [라이선스](https://github.com/geographiclib/geographiclib-js/blob/main/LICENSE.txt) | Specifying the ellipsoid, Basic geodesic calculations, Measuring areas. `Geodesic.WGS84`, `Direct`, `Inverse`, `Polygon` 예제 | `src/domain/geometry/`에서 위도·경도·방위각·거리를 받아 WGS84 표면의 점과 거리를 구하고, 지원하는 범위에서 표본 경계의 면적을 계산합니다. 설치본 `LICENSE.txt`에서 MIT 라이선스와 고지 보존 조건을 확인했습니다. |
| **RFC 7946 — The GeoJSON Format**, H. Butler, M. Daly, A. Doyle, S. Gillies, S. Hagen, T. Schaub, 2016-08. [RFC Editor](https://www.rfc-editor.org/rfc/rfc7946) · [IETF 원문](https://datatracker.ietf.org/doc/html/rfc7946) | §3.1.1 좌표 순서, §3.1.6 링 방향, §3.1.9 날짜변경선 분할, §4 좌표 기준 | `src/domain/geometry/`에서 `[경도, 위도]` 순서를 사용하고 날짜변경선에 걸치는 지도 도형의 연결을 처리합니다. 표준 원문과 예제 도형은 제품에 재배포하지 않습니다. |
| **Spherical Cap**, Eric W. Weisstein, Wolfram MathWorld. [원문](https://mathworld.wolfram.com/SphericalCap.html) | 식 (16)의 구면 표면적 `A = 2πRh` | `src/domain/geometry/`에서 구면 모형에 사용합니다. `h = R(1 − cos(s/R))`를 대입하고 반각 항등식으로 바꾼 형태를 계산합니다. 구면 모형의 적용 범위는 `0 ≤ s ≤ πR`입니다. 원문의 도판과 설명문은 사용하지 않습니다. |
| **Natural Earth — Land (1:110m)**, Tom Patterson, Nathaniel Vaughn Kelso 및 기여자. [데이터 안내](https://www.naturalearthdata.com/downloads/110m-physical-vectors/110m-land/) · [Terms of Use](https://www.naturalearthdata.com/about/terms-of-use/) · [배포 저장소 v5.1.2](https://github.com/nvkelso/natural-earth-vector/blob/v5.1.2/geojson/ne_110m_land.geojson) | 주요 섬을 포함한 육지 폴리곤 및 공개 도메인 선언. 웹 안내의 개별 레이어 버전은 4.0.0이고, 내려받은 GeoJSON의 저장소 태그는 v5.1.2입니다. | `src/features/AtlasMap.tsx`에서 [기본 배경 데이터](../public/data/land.geojson)를 불러옵니다. 출처 표기는 자율이지만 지도에 “Made with Natural Earth”를 표시합니다. 세계 지도용으로 단순화한 해안선이라 세부 지형에는 한계가 있습니다. |
| **Natural Earth — Admin 0 Boundary Lines (1:110m)**, Natural Earth 기여자. [데이터 안내](https://www.naturalearthdata.com/downloads/110m-cultural-vectors/110m-admin-0-boundary-lines/) · [분쟁 경계 정책](https://www.naturalearthdata.com/about/disputed-boundaries-policy/) · [Terms of Use](https://www.naturalearthdata.com/about/terms-of-use/) · [배포 저장소 v5.1.2](https://github.com/nvkelso/natural-earth-vector/blob/v5.1.2/geojson/ne_110m_admin_0_boundary_lines_land.geojson) | 육상 국가 경계 레이어 버전 5.1.0과 데이터 저장소 태그 v5.1.2, 실효 지배를 기준으로 한 기본 경계 분류와 지역별 표기 선택지, 공개 도메인 선언 | `src/features/mapProvider.ts`에서 [육상 경계선](../public/data/borders.geojson)을 표시합니다. 원본의 기본 경계 분류를 따릅니다. 국제 경계는 실선, 분쟁·통제·청구·미확정 등 기타 경계는 점선으로 표시합니다. 지역별 관점 속성과 해상 경계는 생략합니다. 세계 지도용으로 단순화된 자료이므로 법적 경계는 해당 기관의 공식 지도를 확인하세요. |
| **Natural Earth — Admin 0 Countries (1:110m)**, Natural Earth 기여자. [데이터 안내](https://www.naturalearthdata.com/downloads/110m-cultural-vectors/110m-admin-0-countries/) · [공개 도메인과 Wikidata 이름 자료의 CC0 안내](https://www.naturalearthdata.com/about/terms-of-use/) · [배포 저장소 v5.1.2](https://github.com/nvkelso/natural-earth-vector/blob/v5.1.2/geojson/ne_110m_admin_0_countries.geojson) | 데이터 안내의 개별 레이어 버전은 5.1.1입니다. 저장소 태그 v5.1.2의 GeoJSON에서 `NAME_KO`, `NAME`, `LABEL_X`, `LABEL_Y`, `LABELRANK`, `MIN_LABEL`, `MAX_LABEL`, `ADM0_A3`를 확인했습니다. | `src/features/mapProvider.ts`는 [국가·지역 이름](../public/data/country-labels.geojson)에서 이름 177개를 읽습니다. `NAME_KO`를 사용하고, 빈 경우 원본 `NAME`을 사용하도록 변환했습니다. 이번 배포본에는 빈 한국어 이름이 없습니다. `LABEL_X/Y`를 배치 좌표로 쓰고, 순위·줌 범위와 화면 충돌을 고려해 일부 이름을 생략합니다. 수도·도시·행정구역 세부 표기는 포함하지 않습니다. 이름과 지역 구분은 Natural Earth의 세계 지도 표기를 따릅니다. |
| **Tile Usage Policy**, OpenStreetMap Foundation. [원문](https://operations.osmfoundation.org/policies/tiles/) | §§1–4의 타일 주소, 저작자 표기, 요청 식별과 캐시, 대량 요청·오프라인 사용 금지 | `src/features/mapProvider.ts`에서 외부 지도 제공자를 설정할 수 있습니다. 이 정책의 적용 대상은 OSMF의 표준 래스터 타일 서버입니다. 기본 지도는 이 서버에 요청하지 않습니다. 운영에서 다른 제공자를 선택할 때는 해당 서비스의 정책과 저작자 표기를 따릅니다. |

Natural Earth [다운로드 원본](https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/ne_110m_land.geojson)의 SHA-256은 `9e0729ee253ca7d7a5c4ae9395fb1902264c5377c52e224d13dd85010e2835d9`입니다. 로컬 사본은 기존 좌표를 보존하고 RFC 7946에 맞게 이전 형식의 `crs` 속성을 제거한 뒤 폴리곤 링 방향을 정리했습니다. 배포 파일 SHA-256은 `7008e497a7037ab95d8811b192cdb14b3f46c5fe2f057d650593bfba6d4129ba`입니다.

육상 경계선 [다운로드 원본](https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/ne_110m_admin_0_boundary_lines_land.geojson)의 SHA-256은 `d42479fd79552cca4eec7f85fcdca717a790d29ff06be7676f1af0568c6d3f7c`입니다. 배포 파일은 총 331개 피처의 원본 좌표와 경계 분류(`FEATURECLA`)를 유지하고, 그 밖의 속성과 레거시 `crs`를 덜어냈습니다. 배포 파일 SHA-256은 `3e19d6a2194ab9dec94c1d921093ecdde37289ee80dc9b265ddcd14cb83efa77`입니다.

국가·지역 이름의 [다운로드 원본](https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/ne_110m_admin_0_countries.geojson) SHA-256은 `6866c877d39cba9c357620878839b336d569f8c662d3cfab4cb1dbe2d39c977f`입니다. 배포본은 폴리곤 대신 원본 배치 좌표와 이름·순위·줌 범위만 가진 점 자료이며, SHA-256은 `66fe8b79aa022761b849e98602e1cf8403c69bf27cdf9a152e9035d3a6d25ac3`입니다. MapLibre는 프로젝트의 Pretendard와 시스템 대체 글꼴에서 글자를 그립니다. [MapLibre Glyphs 문서](https://maplibre.org/maplibre-style-spec/glyphs/)

지도 제목 옆 `지도 출처` 버튼은 `출처와 한계` 탭을 열고 초점을 옮깁니다. 이 탭에서 세계 지도용 `1:110m` 축척, 경계 분류와 Natural Earth 원본 자료 링크를 확인할 수 있습니다. [지도 제목과 이동](../src/App.tsx) · [출처 탭](../src/features/LearnPanel.tsx)

## 지도 인터페이스 참고

아래 공식 페이지의 접근일은 모두 2026-12-07(한국 표준시)입니다. 초기 화면과 첫 Tab 위치의 Chromium 관찰은 별도로 정리했습니다. [참고 조사](REFERENCE-REVIEW.md)

| 자료 | 확인한 항목 | 적용과 사용 범위 |
| --- | --- | --- |
| **Nuclear War Simulator — About**, Nuclear War Simulator 공식 사이트. 발행일 미표기. [원문](https://nuclearwarsimulator.com/) | 소개와 공개 영상 링크, `Modding and interfaces`에 설명된 사용자 자료 교환 | [설명 탭](../src/features/LearnPanel.tsx)의 단계별 자료 안내와 [저장 화면](../src/features/StorageControls.tsx)의 교환 방식 설명에 참고했습니다. 공개 웹 소개를 확인했으며 설치형 제품의 동작과 저장 파일 형식은 이 조사에서 확인하지 않았습니다. |
| **Nuclear War Simulator — Screenshots**, Nuclear War Simulator 공식 사이트. 발행일 미표기. [원문](https://nuclearwarsimulator.com/screenshots/) | 주제별 섹션 제목과 공개 화면 자료 | [설명 탭](../src/features/LearnPanel.tsx)의 주제 구성을 검토할 때 참고했습니다. 갤러리 자료는 사용 흐름의 참고이며, 스크린샷을 앱에 포함하지 않았습니다. |
| **Nuke Map**, Micky Dollimore. 발행일 미표기. [원문](https://nukemap.app/) | 지도에 표시할 주제 레이어, 목록과 자료 안내로의 이동 | [지도 레이어](../src/features/PointControls.tsx)와 [지도 제목의 출처 이동](../src/App.tsx)에 참고했습니다. |
| **Nuke Map — About and editorial standards**, Micky Dollimore. 발행일 미표기. [원문](https://nukemap.app/about/) | 공개 교육 목적, 자료 범위, 표현 원칙, 정정 안내, 제작자 표기 | [설명 탭](../src/features/LearnPanel.tsx)의 교육 자료 표현과 출처 접근에 참고했습니다. |
| **Nuke Map — Open data**, Micky Dollimore. 자료 기준일 2026-11-17. [원문](https://nukemap.app/data/) | JSON·CSV 제공, 형식별 누락 표기, 자료별 출처와 라이선스 | 이 문서와 [출처 탭](../src/features/LearnPanel.tsx)에 사용하는 지도 데이터의 원문과 사용 조건을 연결하는 방식을 참고했습니다. |
| **Nuke Map — Methodology**, Micky Dollimore. 자료 기준일 2026-11-17. [원문](https://nukemap.app/methodology/) | 추정값과 누락값 처리, 표에는 남아 있어도 지도에 표시할 좌표가 없는 자료의 처리 | [거리 패널](../src/features/DistancePanel.tsx)의 표시 제한과 대체 수치, [지도](../src/features/AtlasMap.tsx)의 자료 오류 안내를 검토했습니다. |
| **NUKEMAP by Alex Wellerstein**, Alex Wellerstein. [원문](https://nuclearsecrecy.com/nukemap/) | 지도와 입력 패널, 표식 추가·지우기, 지도 레이어, 기준 위치로 이동 | [지도 조작](../src/features/AtlasMap.tsx)과 [관찰점 선택·지우기](../src/features/PointControls.tsx)의 배치에 참고했습니다. ENERGY ATLAS는 지도 빈 곳을 누르면 관찰점을 바로 추가합니다. |
| **NUKEMAP FAQ**, Alex Wellerstein. 발행일 미표기. [원문](https://nuclearsecrecy.com/nukemap/faq/) | `What are the terms of use for the NUKEMAP?`, `Can I host my own mirror of the NUKEMAP?`, `Why was the NUKEMAP created?` | 교육 목적과 근사치 해석의 범위를 [설명 탭](../src/features/LearnPanel.tsx) 및 [알려진 제한](LIMITATIONS.md)에서 안내하는 데 참고했습니다. FAQ는 자체 서버 미러를 호스팅하지 말라고 요청합니다. |

세 사이트는 공개 인터페이스와 문서 구조를 참고했습니다. ENERGY ATLAS의 화면과 계산은 독립 구현이며, 세 사이트의 코드·이미지·데이터를 재배포하지 않습니다.

## 교육 설명과 모델 적용 범위

| 자료 | 확인한 항목 | 적용과 사용 범위 |
| --- | --- | --- |
| **NUKEMAP and the Ukraine–Russia war (so far)**, Alex Wellerstein, 2022-04-09. [원문](https://blog.nuclearsecrecy.com/2022/04/09/nukemap-ukraine-russia-war/) | 본문에서 NUKEMAP Classic과 큰 입력에 관해 설명한 문단 | 저자는 Classic의 초대형 입력으로 얻은 계산을 신뢰하기 어렵다고 썼고, 당시 모델이 100 Mt를 넘으면 작동하지 않으며 100 Mt에서도 부정확할 수 있다는 경고를 제안했습니다. [알려진 제한](LIMITATIONS.md)에서 단위 환산과 물리 모델의 적용 범위를 설명할 때 참고했습니다. |
| **NUKEMAP roadmap**, Alex Wellerstein, 2026-02-10. [원문](https://blog.nuclearsecrecy.com/2026/02/10/nukemap-roadmap/) | 새 라이브러리와 GitHub 공개 계획을 설명한 문단 | 발표된 계획을 확인했습니다. 후속 배포 여부와 실제 배포물의 라이선스는 이 조사에서 확인하지 않았습니다. 프로젝트는 이 라이브러리에 의존하지 않습니다. |
| **Nuclear Blasts: Frequently Asked Questions**, 미국 CDC, 2024-04-10. [원문](https://www.cdc.gov/radiation-emergencies/about/nuclear-blast-faq.html) | What is a nuclear blast, Effects of a nuclear blast | `src/features/LearnPanel.tsx`의 영향 탭에서 충격파, 열과 빛, 초기 방사선, 낙진의 차이를 한국어로 설명하는 데 사용합니다. 현상의 종류와 특성만 참고하고 원문의 도판은 사용하지 않습니다. |
| **Radiation Emergency Preparedness and Response — Background**, 미국 OSHA. 발행일 미표기. [원문](https://www.osha.gov/emergency-preparedness/radiation/background) | What is Radiation?, What is a Radiation Emergency? | `src/features/LearnPanel.tsx`에서 전리 방사선과 초기 방사선의 정성적 설명에 참고합니다. 원문의 도판과 선량 계산은 앱에 포함하지 않습니다. |

## 개발 도구

리디자인에 사용한 Lucide 아이콘과 Pretendard 한글 글꼴의 판본, 사용 조건과 배포 고지는 [라이선스 목록](LICENSES.md)에 있습니다. 공식 디자인 문서와 실제 사례를 확인한 날짜, 채택한 원칙은 [디자인 기록](DESIGN.md)에 정리했습니다.

| 설치 판과 라이선스 | 확인한 기능과 코드 위치 |
| --- | --- |
| React / React DOM 19.3.1 · MIT. [공식 문서](https://react.dev/reference/react-dom/client/createRoot) | `src/main.tsx`의 `createRoot`와 `root.render`. |
| Vite 8.4.1 / React 플러그인 6.3.1 · MIT. [공식 문서](https://vite.dev/guide/) · [배포 고지 설정](https://vite.dev/config/build-options#build-license) | `vite.config.ts`에서 개발 서버와 정적 빌드를 설정합니다. |
| TypeScript 7.0.2 · Apache-2.0. [공식 문서](https://www.typescriptlang.org/tsconfig/noEmit.html) | `tsconfig.json`과 `package.json`에서 빌드 전 타입을 검사합니다. |
| Vitest 5.1.2 · MIT. [공식 문서](https://vitest.dev/guide/) | `tests/unit/`의 수치·기하·상태 테스트를 실행합니다. |
| Playwright Test 1.65.2 · Apache-2.0. [공식 문서](https://playwright.dev/docs/test-configuration) | `playwright.config.ts`의 웹 서버와 기기 설정으로 `tests/e2e/`의 브라우저 흐름을 확인합니다. |

앱에 포함되는 패키지의 라이선스 고지는 프로덕션 빌드의 `dist/third-party-licenses.md`에서 확인할 수 있습니다. 전체 설치 목록은 [lockfile](../package-lock.json)에 있습니다.
