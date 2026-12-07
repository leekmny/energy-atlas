# 배포 파일의 라이선스

| 배포 항목 | 원본과 조건 | 앱에서 확인할 위치 |
| --- | --- | --- |
| Pretendard Variable 1.3.9 | Kil Hyung-jin의 원본 가변 WOFF2를 사용합니다. SIL Open Font License 1.1에 따라 저작권 및 라이선스 고지를 함께 배포합니다. [공식 배포판](https://github.com/orioncactus/pretendard/tree/v1.3.9/packages/pretendard/dist) | [글꼴](../src/assets/fonts/PretendardVariable.woff2) · [배포 고지](../public/licenses/pretendard.txt). 빌드 후 고지 주소는 `licenses/pretendard.txt`입니다. |
| Lucide React 1.88.0 | Lucide의 ISC 및 Feather에서 유래한 아이콘의 MIT 고지를 포함합니다. [공식 라이선스 안내](https://lucide.dev/license) | [의존성 버전](../package-lock.json). 프로덕션 빌드의 `third-party-licenses.md`에서 `lucide-react` 항목과 두 고지를 확인할 수 있습니다. |
| Natural Earth | 공개 도메인인 1:110m 자료를 가공해 배포합니다. [사용 조건](https://www.naturalearthdata.com/about/terms-of-use/) | 지도 하단에 출처를 표시합니다. 사용한 판본, 원본 데이터와 가공 내용은 [지도 자료](SOURCES.md#지도와-기하)에 기록했습니다. |
| React, MapLibre GL JS, Decimal.js, GeographicLib 등 | 빌드에 포함된 각 패키지의 라이선스가 적용됩니다. [라이브러리별 출처와 고지](SOURCES.md) | [Vite 설정](../vite.config.ts)이 `dist/third-party-licenses.md`를 생성합니다. 배포할 때 이 파일과 `licenses/` 디렉터리를 함께 올리세요. |

디자인 조사에서 확인한 사이트와 라이브러리는 [선정 기록](DESIGN.md)에 정리했습니다. 이 문서와 README의 화면 캡처는 ENERGY ATLAS를 실행해 촬영했습니다.
