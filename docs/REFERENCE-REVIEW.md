# 지도 인터페이스 참고 조사

ENERGY ATLAS에는 지도에서 관찰점을 만들고 다시 선택하는 흐름, 독립적인 레이어 제어, 데이터 출처와 표시 한계를 가까운 곳에서 확인하는 방식을 반영했습니다. 화면의 관찰점은 사용자가 입력한 에너지 값을 담고, 거리 비교 원은 선택한 기준점과 별도로 입력한 km 목록으로 그립니다. [계산식](FORMULAS.md) · [출처와 사용 조건](SOURCES.md)

## 확인 범위

2026년 12월 7일에 요청받은 세 주소를 Chromium에서 열어 초기 화면과 첫 Tab의 초점 위치를 기록했습니다. 데스크톱 뷰포트는 `1366 × 850`이었고, 비교 가능한 모바일 웹 화면은 Playwright의 Pixel 7 설정(`412 × 839` CSS 픽셀)으로 확인했습니다. 세 진입 주소는 Chromium에서 HTTP 200으로 응답했습니다. 공식 About, Screenshots, Open data, Methodology, FAQ도 확인했습니다. 이 문서의 외부 사이트 관찰은 공개 화면과 설명 자료에 한정됩니다. 상용 데스크톱 프로그램을 설치하거나 사이트의 저장·내보내기, 장시간 사용, 스크린 리더, 실기기별 접근성까지 확인한 기록은 없습니다.

| 참고 화면 | 브라우저에서 확인한 관찰 | 공식 설명 자료에서 확인한 내용 |
| --- | --- | --- |
| [Nuclear War Simulator](https://nuclearwarsimulator.com/?utm_source=chatgpt.com) | 데스크톱 진입 페이지는 소개 화면이었습니다. 지도 캔버스는 없었고 첫 Tab은 사이트 제목 링크에 갔습니다. 별도의 Screenshots 페이지에서 Chromium이 이미지 요소 19개를 확인했습니다. | About은 제품 설명과 공개 동영상에 연결합니다. Screenshots는 주제별 제목으로 시각 자료를 묶습니다. [About](https://nuclearwarsimulator.com/) · [Screenshots](https://nuclearwarsimulator.com/screenshots/) |
| [Nuke Map](https://nukemap.app/?utm_source=chatgpt.com&layer=arsenals) | `NUKE MAP` 제목과 `LAYER` 영역 및 국가 목록이 보였습니다. 데스크톱에서는 지도가 `1366 × 850` 전체를 차지했습니다. 모바일에서도 캔버스와 확대·축소, 지도 보기 재설정, 메뉴, Open data, Methodology, About으로 가는 조작을 확인했습니다. 두 크기에서 첫 Tab은 `Skip to content`였습니다. | 공개 교육 목적과 편집 원칙을 설명합니다. 데이터 페이지는 안정적인 JSON·CSV 주소, 기준일, 자료별 출처와 라이선스를 표시합니다. 방법론은 추정값과 누락값을 구분합니다. [공개 지도](https://nukemap.app/) · [About](https://nukemap.app/about/) · [Open data](https://nukemap.app/data/) · [Methodology](https://nukemap.app/methodology/) |
| [NUKEMAP by Alex Wellerstein](https://nuclearsecrecy.com/nukemap/?utm_source=chatgpt.com) | 데스크톱의 지도 캔버스는 약 `931 × 850`이었습니다. 확대·축소, 지도 레이어, 옵션 접기, 전체 지우기, 기준 위치로 이동, 위치 확인 버튼이 보였으며 첫 Tab은 지도 캔버스에 갔습니다. 모바일 에뮬레이션에서 `innerWidth`는 981px, 캔버스는 약 `980 × 1296`이었습니다. 이 수치는 에뮬레이션한 브라우저의 레이아웃을 보여 줍니다. | FAQ는 교육용이라는 목적, 근사의 한계, 운영자의 사용 조건과 미러 호스팅에 관한 안내를 다룹니다. [공식 FAQ](https://nuclearsecrecy.com/nukemap/faq/) |

Nuke Map의 추적용 매개변수가 붙은 주소는 Chromium에서 확인했습니다. 별도의 원문 조회 도구는 이 주소의 `layer` 쿼리에 응답을 받지 못해, 편집 원칙과 데이터 안내는 위의 매개변수 없는 공식 페이지에서 확인했습니다.

## Nuclear War Simulator에서 참고한 구성

소개 페이지에서 일반적인 제품 소개를 먼저 읽고, 필요할 때 영상이나 Screenshots로 넘어갈 수 있습니다. 갤러리의 제목은 독자가 자료를 모두 훑기 전에 관심 주제를 고르는 데 도움이 됩니다. 웹 소개만으로 설치형 화면의 버튼 위치, 포커스 순서, 지도 제스처나 저장 동작을 판단할 근거는 없었습니다. [About](https://nuclearwarsimulator.com/) · [Screenshots](https://nuclearwarsimulator.com/screenshots/)

공식 소개는 사용자가 만든 시나리오를 외부 공유 서비스에 올리거나 다른 사람이 올린 시나리오를 내려받을 수 있다고 설명합니다. 이번 조사에서 그 동작을 직접 실행하지는 않았습니다. ENERGY ATLAS는 사용자의 현재 관찰점과 설정을 브라우저에서 JSON 파일로 내보냅니다. 다른 브라우저에서 그 파일을 불러오면 같은 상태를 복원할 수 있습니다. [Nuclear War Simulator About](https://nuclearwarsimulator.com/) · [ENERGY ATLAS 저장 화면](../src/features/StorageControls.tsx)

ENERGY ATLAS는 처음부터 작업 지도를 열고 주요 도구를 나란히 둡니다. 단위, 구면 기하, 영향의 종류, 출처와 한계는 별도 탭에서 읽을 수 있습니다. 지도에서 표현이 어려운 거리는 거리 행의 `구면에서 비교`로 해당 탭을 열고 값을 전달합니다. 시각적 표식이 사라져도 어떤 제한에 걸렸는지와 다음에 확인할 수 있는 수치를 같은 흐름에서 볼 수 있습니다. [앱 레이아웃](../src/App.tsx) · [거리 패널](../src/features/DistancePanel.tsx) · [설명 탭](../src/features/LearnPanel.tsx)

## Nuke Map에서 참고한 레이어와 자료 표기

전체 화면 지도를 중심에 두고 메뉴에 레이어와 목록을 배치해, 데이터의 종류를 먼저 찾고 지도와 함께 볼 수 있게 했습니다. 주제별 이동과 별도의 출처 페이지는 화면 하나에 모든 설명을 밀어 넣지 않고도 자료를 다시 찾게 해 줍니다. 첫 Tab에서 본문으로 건너뛰는 링크가 데스크톱과 모바일 모두 나타난 것도 확인했습니다. [공개 지도](https://nukemap.app/)

제작자는 Micky Dollimore이며, Open data에 표시된 자료 기준일은 2026년 11월 17일입니다. Open data는 JSON과 CSV에서 누락을 어떻게 나타내는지 명시하고, 자료마다 출처와 라이선스를 나눕니다. Methodology는 추정과 누락의 표시 원칙을 설명합니다. 예를 들어 지도에 필요한 좌표가 없으면 해당 자료가 표와 다운로드에 남더라도 지도 표식은 표시할 수 없습니다. About의 편집 원칙은 과장된 결과를 연출하기보다 규모를 설명하는 데 초점을 둡니다. [Open data](https://nukemap.app/data/) · [Methodology](https://nukemap.app/methodology/) · [About](https://nukemap.app/about/)

ENERGY ATLAS에서는 2D·지구본 전환, 국경선 표시, 거리 원별 표시 여부를 별도 조작으로 둡니다. 육지와 육상 경계선은 앱에 포함된 Natural Earth 자료를 사용합니다. 지도에는 자료 출처를 표시하고, 경계선의 실선·점선 의미를 텍스트 범례로 씁니다. 데이터 버전, 분류 기준과 사용 조건은 출처 문서에서 확인할 수 있습니다. 화면의 `입력 확인`, `단위 표시 범위 밖`, 지도 자료를 불러오지 못했을 때의 안내도 원인별로 표시합니다. [지도 스타일](../src/features/mapProvider.ts) · [레이어와 범례](../src/features/PointControls.tsx) · [출처와 사용 조건](SOURCES.md#지도와-기하)

지도 제목 옆 `지도 출처` 버튼을 누르면 `출처와 한계` 탭이 열리고 키보드 초점이 그 탭으로 이동합니다. 이곳에서 Natural Earth 기본 지도가 세계 지도용 `1:110m` 축척 자료라는 설명과 육상 경계 원본 데이터 링크를 확인할 수 있습니다. [지도 제목과 이동](../src/App.tsx) · [출처 탭](../src/features/LearnPanel.tsx)

## Alex Wellerstein의 NUKEMAP에서 참고한 지도 작업 흐름

넓은 지도 옆에 입력 패널이 있어 위치와 설정을 같은 화면에서 조작할 수 있습니다. 지도 위 표식과 위치 입력이 함께 제공되고, 객체를 추가하는 조작과 모두 지우는 조작이 따로 보입니다. 지도 레이어, 기준 위치로 이동, 옵션 접기는 시야 확보와 위치 확인에 도움이 되는 구조입니다. 모바일 에뮬레이션에서는 화면의 레이아웃 폭이 기기 뷰포트보다 컸습니다. ENERGY ATLAS의 작은 화면에서는 본문 순서와 조작 영역을 다시 배치했습니다. [공개 지도](https://nuclearsecrecy.com/nukemap/) · [공식 FAQ](https://nuclearsecrecy.com/nukemap/faq/)

원본 NUKEMAP은 옵션을 고르고 실행 버튼을 누르는 단계가 있으며, ENERGY ATLAS는 지도 빈 곳을 누르는 순간 현재 에너지 값으로 관찰점을 추가합니다. [공개 지도](https://nuclearsecrecy.com/nukemap/) · [지도 조작](../src/features/AtlasMap.tsx)

ENERGY ATLAS는 지도 빈 곳에 새 관찰점을 추가하고 기존 마커를 누르면 해당 지점을 선택합니다. 선택한 마커를 끌어서 이동하거나 좌표 입력으로 옮길 수 있습니다. 마커와 선택 목록에 표시되는 에너지 값은 현재 지점의 입력을 반영하고, 다른 지점은 각자의 입력과 표시 단위를 유지합니다. `선택 지우기`와 `전체 지우기`는 지도 객체를 대상으로 합니다. 지점을 모두 지워도 편집 중인 에너지와 거리 설정을 다시 사용할 수 있습니다. [지도 조작](../src/features/AtlasMap.tsx) · [마커 표시](../src/features/observationMarker.ts) · [선택·지우기](../src/features/PointControls.tsx) · [상태 규칙](../src/domain/state/index.ts)

## 반영 순서와 검증 기준

| 우선순위 | 적용 결정 | 확인 기준 |
| --- | --- | --- |
| 1. 관찰점 편집 | 지도, 입력 패널, 현재 선택을 연결하고 새 지점이나 삭제의 영향 범위를 분명히 합니다. | 여러 점을 연속으로 추가한 뒤 한 점의 값을 수정하고 다른 점으로 돌아갑니다. 앞선 값이 유지되고, 선택 삭제와 전체 삭제가 각각 해당 지점에만 적용되는지 확인합니다. [관찰점 브라우저 테스트](../tests/e2e/points.spec.ts) |
| 2. 레이어와 근거 | 지도 보기와 국경선, 거리 원을 각각 제어하고 측지 모델과 지도 데이터의 출처를 명시합니다. | 국경선을 껐다 켜거나 2D·지구본을 바꿔도 기준 에너지와 거리 입력이 그대로인지 확인합니다. 자료 요청에 실패하면 배경 또는 격자 안내를 표시하고 환산·비교 화면은 계속 사용합니다. [지도 테스트](../tests/e2e/atlas.spec.ts) · [지도 제공자 테스트](../tests/unit/mapProvider.test.ts) |
| 3. 작은 화면과 키보드 | 하단 이동 메뉴, 본문 건너뛰기, 좌표 입력, 선택 목록을 제공합니다. 지도 확대·이동에는 스크롤 충돌을 줄이는 협력 제스처를 설정합니다. | 키보드로 지점을 추가·선택하고 설명 탭을 이동합니다. 모바일에서는 하단 메뉴 이동, 한 화면 폭 안에서의 조작, 공유 상태로 다시 열기를 확인합니다. [앱 레이아웃](../src/App.tsx) · [브라우저 테스트](../tests/e2e/atlas.spec.ts) |
| 4. 상태 복원과 오류 안내 | 브라우저 저장, 버전이 있는 JSON, URL 공유를 제공합니다. 공유 주소가 길어지면 JSON을 사용합니다. | 여러 관찰점과 선택·표시 설정의 보존, 이전 버전 복원, 잘못된 파일을 읽었을 때의 현재 상태 유지, 계산 불가 입력의 마커 메시지를 확인합니다. [저장 화면](../src/features/StorageControls.tsx) · [상태 테스트](../tests/unit/state.test.ts) |

위 표는 ENERGY ATLAS의 적용 결정과 테스트 기준입니다. 실제 실행 환경과 확인 결과는 검증 기록에 있습니다. [실행 검증](VERIFICATION.md)
