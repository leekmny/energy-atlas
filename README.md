# ENERGY ATLAS

큰 에너지를 단위별로 환산하고, 로그 축에서 비교하는 한국어 교육용 웹앱입니다. 2D 지도와 지구본에는 사용자가 정한 거리를 WGS84 측지선으로 표시합니다. 구면 면적 계산과 핵폭발 영향의 종류를 설명하는 탭도 제공합니다.

## 설치 및 실행

Node.js 22.12 이상인 22.x, 24.x 또는 26.x 이상이 필요합니다. 실제 검증에 사용한 버전은 [검증 기록](docs/VERIFICATION.md)에 적었습니다.

```sh
npm ci
npm run dev
```

터미널에 표시된 로컬 주소를 브라우저에서 여세요. 다음 명령으로 배포 파일을 만들고 미리 볼 수 있습니다.

```sh
npm run build
npm run preview
```

`dist/`를 정적 서버에 올릴 수 있습니다. 브라우저에서 계산하고 상태를 저장하므로 서버 앱이나 데이터베이스가 필요 없습니다. 번들에 포함된 라이브러리의 라이선스 고지는 `dist/third-party-licenses.md`에 생성됩니다.

## 사용법

1. 에너지 값과 단위를 입력합니다. 예를 들어 `1 Gt`는 `4.184 × 10¹⁸ J`입니다. 단위를 바꿔도 입력 원문과 기준 에너지는 보존됩니다.
2. 비교 기준값을 추가하면 로그 축 위의 위치와 현재 입력 대비 에너지 비율을 볼 수 있습니다.
3. 거리 패널에 km 값을 추가합니다. 지도에서 관찰 기준점을 누르거나 마커를 끌어서 옮길 수 있고, 키보드 사용자는 위도·경도 입력으로 좌표를 적용할 수 있습니다.
4. **저장 및 공유**에서 브라우저 저장, JSON 내보내기·불러오기, 공유 주소 만들기를 사용할 수 있습니다. 공유 주소가 길면 JSON을 사용하세요.

## 지도 설정

기본 지도는 포함된 Natural Earth 1:110m 육지 윤곽과 좌표 격자를 사용합니다. 래스터 타일을 쓰려면 `.env.example`을 `.env.local`로 복사하고 아래 값을 채운 뒤 개발 서버를 다시 시작하거나 재빌드합니다.

| 변수 | 내용 |
| --- | --- |
| `VITE_MAP_TILE_URL` | `{z}`, `{x}`, `{y}`를 포함한 XYZ 타일 URL 템플릿입니다. HTTPS와 로컬 테스트용 HTTP를 지원합니다. |
| `VITE_MAP_TILE_ATTRIBUTION` | 제공자가 요구하는 지도 저작자 표기입니다. URL과 함께 입력해야 합니다. |
| `VITE_MAP_TILE_ATTRIBUTION_URL` | 저작자 표기의 링크 주소입니다. 선택 항목입니다. |

배포 전에 타일 제공자의 라이선스, 사용량, 캐시, 저작자 표기 조건을 확인하세요. 빌드에 들어가는 `VITE_` 설정은 브라우저에서 읽을 수 있습니다. 인증 비밀을 넣지 마세요. 타일을 불러오지 못하면 앱이 포함된 기본 지도로 전환합니다.

## 검증 및 문서

```sh
npm run typecheck
npm test
npx playwright install chromium
npm run build
npm run test:e2e
```

- [실행 결과와 브라우저 화면](docs/VERIFICATION.md)
- [계산식과 검증 사례](docs/FORMULAS.md)
- [공식 출처와 사용 조건](docs/SOURCES.md)
- [수치·지도·공유의 제한](docs/LIMITATIONS.md)
- [개발 요청서](energy_atlas_development_prompt_ko.md)
