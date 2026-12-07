# ENERGY ATLAS 디자인

ENERGY ATLAS는 지도에서 관찰점을 고르고, 그 지점의 에너지를 입력해 규모를 비교하는 한국어 학습 도구입니다. 사용자가 입력한 거리와 에너지 비교 결과를 각각 읽을 수 있도록 지도, 입력, 숫자 비교, 설명에 서로 다른 역할을 줍니다. 기존 지도 연구와 기능별 적용 내용은 [지도 인터페이스 참고 조사](REFERENCE-REVIEW.md)에 있습니다.

## 방향 비교

| 방향 | 첫 화면과 조작 순서 | 장점과 제약 |
| --- | --- | --- |
| **지도 중심 작업 화면** | 지도와 관찰점이 가장 넓은 영역을 차지합니다. 데스크톱은 옆에서 에너지와 거리 값을 편집하고, 모바일은 지도에서 위치를 확인한 뒤 입력과 비교로 내려갑니다. | 지도 선택과 수치 입력의 관계를 한눈에 읽을 수 있습니다. 작은 화면에서는 하단 이동과 명확한 입력 라벨이 중요합니다. |
| **정량 비교 중심** | 현재 J 환산값과 로그 차트를 상단에 둡니다. 기준 에너지를 먼저 고르고 지도는 거리 설명이 필요한 경우에 펼칩니다. | 단위 환산을 반복하기 쉽습니다. 여러 관찰점을 만들고 다시 선택하려면 지도까지 이동해야 합니다. |
| **단계별 학습 페이지** | 에너지 단위, 로그, 표면 거리를 서로 다른 화면에 배치합니다. 각 화면에서 예시와 설명을 읽고 해당 입력을 조작합니다. | 개념을 처음 접한 사람이 순서대로 학습하기 쉽습니다. 지도와 수치를 번갈아 다루는 작업에 이동이 반복됩니다. |

첫 번째 방향을 선택했습니다. 지도 클릭, 관찰점 선택, 해당 값 편집이 한 흐름이 되도록 배치하면서 로그 축과 구면 기하에는 각각 읽을 공간을 둡니다.

## 화면 규칙

| 항목 | 적용 |
| --- | --- |
| 배치 | 데스크톱은 왼쪽 입력·거리, 오른쪽 지도·비교로 나눕니다. 모바일은 지도, 입력·거리, 비교, 설명 순서로 두고 하단 메뉴에서 바로 이동합니다. |
| 색 | 어두운 네이비 계열은 배경과 패널을 구분합니다. 청록은 선택과 활성 조작, 오렌지는 거리와 비교 값의 구별에 사용합니다. 오류는 문장과 명확한 입력 상태로 전달합니다. |
| 글자 | 한글 본문과 라벨은 Pretendard Variable과 시스템 대체 글꼴을 사용합니다. 에너지 값, 좌표, 축은 정렬하기 쉬운 숫자 서식을 유지합니다. |
| 조작 | 확대·축소 등 짧은 지도 조작은 아이콘으로 표시하고 키보드와 스크린 리더에서 한국어 버튼 이름을 읽을 수 있게 합니다. 중요한 조작과 오류 복구는 텍스트로 발견할 수 있게 유지합니다. |
| 지도와 차트 | 실제 지도와 계산값을 주요 시각 자료로 사용합니다. 단위와 로그 축의 의미는 값 근처에, 저작자 표기와 거리 범례는 지도에서 함께 읽을 수 있게 둡니다. |
| 움직임 | 현재 선택, 포커스, 펼침이 즉시 눈에 띄게 합니다. 모션 감소 설정에서 버튼, 결과, 지도 전환을 계속 사용할 수 있어야 합니다. |

레이아웃과 색·글자·여백은 [앱 레이아웃](../src/App.tsx)과 [공통 스타일](../src/styles.css), 지도 배경과 레이어는 [지도 스타일](../src/features/mapProvider.ts)에 있습니다.

같은 10 Gt 지점과 거리 설정으로 [수정 전](screenshots/before-desktop.png)과 [수정 후](screenshots/desktop.png)를 촬영했습니다. 모바일 전후 화면과 차트·구면 학습 예시는 [검증 기록](VERIFICATION.md#실제-브라우저-화면)에 있습니다.

## GitHub 후보와 적용 범위

2026-12-07에 저장소 설명과 라이선스 원문을 확인했습니다. 앱의 UI 기반은 React와 자체 CSS입니다. 아래에서 외부 라이브러리와 자산을 실제 사용하는 항목을 표시했습니다.

| 저장소 | 역할과 적용 위치 | 라이선스와 사용 경로 |
| --- | --- | --- |
| **MapLibre GL JS** | 기존 지도 엔진을 유지합니다. 2D·지구본 투영, 관찰점, 국경선과 거리의 표시를 담당합니다. | 앱에서 `maplibre-gl` 6.21.0 사용. BSD-3-Clause와 번들에 포함된 코드의 고지문은 빌드 산출물에서 확인할 수 있습니다. [저장소](https://github.com/maplibre/maplibre-gl-js) · [라이선스](https://github.com/maplibre/maplibre-gl-js/blob/main/LICENSE.txt) |
| **Lucide** | 지도 도구와 상태·저장 버튼의 아이콘을 같은 선 굵기와 시각 크기로 표시합니다. 아이콘별 이름으로 정적 가져오기를 사용합니다. [지도 도구](../src/features/AtlasMap.tsx) · [저장 도구](../src/features/StorageControls.tsx) | 앱에 `lucide-react` 1.88.0 도입. 공식 npm 메타데이터에서 React 19 호환 범위를 확인했습니다. 설치본에는 ISC 고지와 Feather 유래 아이콘의 MIT 고지가 모두 들어 있습니다. [저장소](https://github.com/lucide-icons/lucide) · [React 사용법](https://lucide.dev/guide/react/getting-started) · [라이선스](https://github.com/lucide-icons/lucide/blob/main/LICENSE) |
| **Pretendard** | 한국어 라벨과 본문의 글자 폭과 굵기를 일관되게 유지합니다. v1.3.9 [원본 Variable WOFF2 사본](../src/assets/fonts/PretendardVariable.woff2)을 앱에 포함합니다. | SIL Open Font License 1.1. 원본 글꼴을 로컬 경로로 배포하며 [라이선스 고지](../public/licenses/pretendard.txt)를 함께 제공합니다. [저장소](https://github.com/orioncactus/pretendard) · [글꼴 원본](https://github.com/orioncactus/pretendard/blob/v1.3.9/packages/pretendard/dist/web/variable/woff2/PretendardVariable.woff2) · [1.3.9 라이선스](https://github.com/orioncactus/pretendard/blob/v1.3.9/LICENSE) |
| **Carbon Design System** | 데이터 행의 값과 행별 동작을 나누고, 선택된 행에 대한 작업과 목록 전체 작업을 구별하는 주 설계 참고입니다. 관찰점, 거리, 기준 에너지 목록에 맞춰 적용합니다. | Apache-2.0. `@carbon/react` 사용법과 데이터 표의 Inline actions, Batch actions를 확인했습니다. 필요한 패턴만 자체 React·CSS로 구현합니다. [저장소](https://github.com/carbon-design-system/carbon) · [라이선스](https://github.com/carbon-design-system/carbon/blob/main/LICENSE) · [데이터 표 지침](https://www.carbondesignsystem.com/building-blocks/core/components/data-table/guidelines) |
| **Vercel Agent Skills** | 접근성 검토 참고입니다. 입력 라벨, 이름이 있는 아이콘 버튼, 포커스 표시, 모션 감소와 모바일에서 가려지는 영역을 점검하는 데 사용합니다. | 저장소 README의 License는 MIT입니다. 공개 원문 지침을 읽는 방식이라 런타임 의존성이 없습니다. [저장소](https://github.com/vercel-labs/agent-skills#license) · [Web Interface Guidelines 원문](https://raw.githubusercontent.com/vercel-labs/web-interface-guidelines/main/command.md) |
| **Impeccable** | 작은 화면의 정보 위계와 상태 표현을 검토할 수 있는 도구입니다. 원문에서 `critique`, `audit`, CLI의 렌더링 검사 범위를 확인했습니다. | Apache-2.0. 여기서는 문서에 나타난 검토 관점을 참고합니다. 별도 CLI 실행 결과를 이 문서에 포함하지 않습니다. [저장소](https://github.com/pbakaus/impeccable) · [라이선스](https://github.com/pbakaus/impeccable/blob/main/LICENSE) |
| **Tabler Icons** | 짧은 기능 아이콘의 대안입니다. Lucide와 같은 자리에서 쓰는 후보로 비교했습니다. | MIT. React 아이콘 패키지와 SVG가 제공됩니다. 현재 아이콘 세트는 Lucide입니다. [저장소](https://github.com/tabler/tabler-icons) · [라이선스](https://github.com/tabler/tabler-icons/blob/main/LICENSE) |
| **shadcn/ui** | 대화상자, 메뉴, 폼 같은 범용 구성의 후보입니다. 앱의 현재 조작은 자체 컴포넌트와 HTML 컨트롤로 제공됩니다. | MIT. 공식 Vite 설치 안내에서 Tailwind 추가 흐름을 확인했습니다. 이번 변경은 기존 UI 기반을 사용합니다. [저장소](https://github.com/shadcn-ui/ui) · [Vite 안내](https://ui.shadcn.com/docs/installation/vite) · [라이선스](https://github.com/shadcn-ui/ui/blob/main/LICENSE.md) |
| **coss ui** | 업무용 데이터 행과 조밀한 폼의 탐색 후보입니다. | 현재 저장소 전체 MIT. README의 React, Base UI, Tailwind CSS 구성을 확인했습니다. 지금 필요한 목록과 입력은 기존 기반으로 구성합니다. [저장소](https://github.com/cosscom/ui) · [라이선스](https://github.com/cosscom/ui/blob/main/LICENSE) |

## 실제 사례 네 곳

같은 날 Chromium 데스크톱 `1366 × 900` 화면에서 네 페이지가 HTTP 200으로 열린 뒤의 캡처를 확인했습니다. 아래에는 직접 확인한 화면과 공식 문서에서 확인한 범위를 적었습니다.

| 사례 | 관찰과 적용 |
| --- | --- |
| **MapLibre GL JS 지구본 예제** | 실제 지구본이 넓은 사각 영역 안에 표시됐고 플레이 화면 바로 아래에 코드 예시가 있었습니다. 지도에 충분한 공간과 독립적인 범례 위치를 주는 구성을 참고합니다. 현재 앱은 자체 스타일과 로컬 Natural Earth 배경을 사용합니다. [실제 예제](https://maplibre.org/maplibre-gl-js/docs/examples/display-a-globe-with-a-vector-map/) |
| **Kepler.gl 데모** | 초기 화면에서 왼쪽에 Datasets와 Layers, 오른쪽 가장자리에 지도 도구가 있었고 가운데에 데이터 가져오기 창이 열렸습니다. 레이어와 지도 조작의 위치를 안정적으로 구분하는 원칙을 참고합니다. 앱은 첫 화면에서 지도를 바로 열고, 파일 가져오기는 저장 메뉴에서 시작합니다. 소스는 MIT입니다. [실제 데모](https://kepler.gl/demo) · [공식 저장소와 라이선스](https://github.com/keplergl/kepler.gl) |
| **Carbon Data table** | 브라우저에서 명확한 제목과 Guidelines, Specifications, Code, Accessibility 탭, 데모의 테마·형식 선택을 확인했습니다. 행별 동작과 전체 작업의 분리는 공식 문서의 예시를 확인했습니다. 관찰점의 선택 작업과 전체 지우기, 거리와 기준값의 행별 조작에 적용하는 원칙입니다. [데모와 표 지침](https://www.carbondesignsystem.com/building-blocks/core/components/data-table/guidelines) |
| **Our World in Data Energy mix** | 제목·지표·자료 범주가 차트 위에 배치돼 있었습니다. 캡처에서는 차트가 로딩 중이었고, 지표 설명과 자료 안내는 페이지 원문에서 확인했습니다. 차트의 단위와 기준을 조작 영역 가까이에 쓰는 방식에 참고했습니다. Grapher 저장소는 현재 학습·열람 범위로 공개되며, 코드 재사용에는 사전 서면 허가가 필요합니다. [실제 페이지](https://ourworldindata.org/grapher/energy-mix?metric=per_capita&source=total) · [저장소 사용 조건](https://github.com/owid/owid-grapher/blob/master/LICENSE.md) |

이 문서의 외부 사례 확인은 대표 화면과 원문에 한정됩니다. ENERGY ATLAS 자체의 화면과 검증 범위는 [실행 검증](VERIFICATION.md)에 기록합니다.
