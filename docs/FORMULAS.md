# 계산식

## TNT 환산 에너지

`E`는 에너지(J), `T`는 TNT 환산 톤수(t TNT)입니다. 사용자가 입력한 십진수 `u`에 선택 단위의 환산 계수 `C`를 곱해 내부 기준인 J로 바꿉니다. 출력 단위가 바뀌면 같은 `E`를 그 단위의 계수로 나눕니다.

```text
E[J] = u × C
u = E[J] ÷ C
E[J] = T[t TNT] × 4.184 × 10^9
T[t TNT] = E[J] ÷ (4.184 × 10^9)
```

| 선택 단위 | 1단위의 TNT 환산 톤수 | C (J/선택 단위) |
| --- | ---: | ---: |
| t TNT | 1 | 4.184 × 10⁹ |
| kt | 10³ | 4.184 × 10¹² |
| Mt | 10⁶ | 4.184 × 10¹⁵ |
| Gt | 10⁹ | 4.184 × 10¹⁸ |
| Tt | 10¹² | 4.184 × 10²¹ |
| J | 1 ÷ (4.184 × 10⁹) | 1 |

계수는 문자열로 정의합니다. `parseEnergy`는 십진수 문법과 양의 유한성을 검사한 후 Decimal로 환산하고, 기준 에너지를 `4.184e+18`과 같은 문자열로 직렬화합니다. `displayEnergy`는 결과를 기본 8 유효숫자로 반올림합니다. 단위를 바꾸거나 화면에 무한소수 환산값을 표시해도 기존 기준 에너지와 입력 원문을 그대로 보존합니다. [NIST SP 811 부록 B.8](https://www.nist.gov/pml/special-publication-811/nist-guide-si-appendix-b-conversion-factors/nist-guide-si-appendix-b8) · [NIST SI 접두어](https://www.nist.gov/pml/owm/metric-si-prefixes) · [구현](../src/domain/energy/index.ts)

검증은 `1 Gt = 1,000 Mt = 1,000,000 kt = 4.184 × 10¹⁸ J`, `1 Tt = 4.184 × 10²¹ J`, `1e309 J`와 `1e-400 J`의 직렬화, 512자리 정수의 환산, 표시 단위 반복 변경 및 저장 후 복원을 다룹니다. [에너지 테스트](../tests/unit/energy.test.ts) · [상태 테스트](../tests/unit/state.test.ts)

## 상대 에너지와 로그 축

`E`와 `E_ref`는 J로 표현한 두 양의 에너지입니다. 두 값을 나눈 비율은 단위가 없으며 화면에는 `에너지 N배`로 표시합니다.

```text
energyRatio = E / E_ref
x = log10(E / 1 J)
E = m × 10^e J, 1 ≤ m < 10
x = log10(m) + e
```

`x`는 로그 축의 좌표입니다. 밑이 10인 로그의 성질에 따라 `x`가 1 증가하면 에너지는 10배가 됩니다. 에너지가 `1 J`보다 작으면 `x`는 음수입니다. `energyLog`는 과학적 표기의 가수 `m`과 지수 `e`로 좌표를 만들고, 차트는 이 좌표를 축 구간에 맞춰 점으로 표시합니다. 줄 단위 에너지를 통째로 JavaScript `Number`로 바꾸는 과정은 없습니다. [계산 구현](../src/domain/energy/index.ts) · [차트 구현](../src/features/ComparisonPanel.tsx)

검증은 `1 Gt / 1 Mt = 1,000`, `1e309 J / 1e-400 J = 1e709`, 로그 좌표 `309`와 `−400`을 다룹니다. `4.184e18 J`의 로그 좌표는 Python `decimal`로 계산한 기준값과 대조했습니다. [에너지 테스트](../tests/unit/energy.test.ts)

## WGS84 거리 비교 원

기준점은 위도 `φ₀`와 경도 `λ₀`로 지정합니다. 사용자가 입력한 거리 `d`(km)를 m로 바꾼 뒤, WGS84 타원체에서 정방향 측지 계산으로 방위각 `αᵢ`의 끝점 `(φᵢ, λᵢ)`을 구합니다. 각도 입력은 도 단위입니다.

```text
αᵢ = i × 360° / 180,  i = 0, …, 179
Pᵢ = WGS84.Direct(φ₀, λ₀, αᵢ, 1000 × d)
d(P, Q) [km] = WGS84.Inverse(φₚ, λₚ, φq, λq).s12 / 1000
poly = WGS84.Polygon(false)
poly.AddPoint(φᵢ, λᵢ)  (각 i에 대해)
A [km²] = |poly.Compute(false, true).area [m²]| / 10^6
```

지도의 선은 180개 표본점으로 그린 경계입니다. 면적은 이 표본점들을 측지선으로 이은 다각형과 WGS84 타원체를 기준으로 계산한 근삿값입니다. 역방향 계산은 기준점에서 극점까지의 거리와 테스트에서 표본점까지의 거리를 확인하는 데 사용합니다. GeoJSON 배열은 `[경도, 위도]` 순서입니다. 경계가 날짜변경선을 지날 때 정방향 계산으로 교차 위도를 찾고 `+180°`, `−180°`에서 선을 나눕니다. [GeographicLib 예제](https://geographiclib.sourceforge.io/html/js/tutorial-3-examples.html) · [RFC 7946 §3.1.1](https://www.rfc-editor.org/rfc/rfc7946#section-3.1.1) · [RFC 7946 §3.1.9](https://www.rfc-editor.org/rfc/rfc7946#section-3.1.9) · [구현](../src/domain/geometry/index.ts)

검증은 GeographicLib 공식 예제의 Wellington–Salamanca 거리, 날짜변경선 양쪽의 500 km 표본, 기준점을 옮긴 뒤의 100 km 표본과 면적 범위, 극점·반구·대척점 주변의 표시 제한을 다룹니다. [기하 테스트](../tests/unit/geometry.test.ts)

## 학습용 구면 원판

`R`은 구의 반지름(km), `s`는 기준점에서 구의 표면을 따라 잰 거리(km)입니다. 앱의 기본 학습 반지름은 `6,371.0088 km`입니다. `s`가 `0`부터 `πR`까지인 범위에서 각거리 `θ`(라디안)와 원판 면적 `A`(km²), 구 전체에서 차지하는 비율 `f`를 구합니다.

```text
θ = s / R
f = sin²(θ / 2)
A = 4πR² × f
```

구면 모자 표면적 `2πRh`에 모자 높이 `h = R(1 − cos θ)`를 대입한 뒤 반각 공식으로 바꿉니다. 구현에서 사용하는 `sin²(θ / 2)`는 작은 `θ`에서 `1 − cos θ`를 직접 계산할 때 생기는 유효숫자 손실을 줄입니다. 입력이 `πR`을 넘으면 범위 안내를 표시합니다. 이 패널의 면적은 구면 모형의 값입니다. [MathWorld Spherical Cap 식 (16)](https://mathworld.wolfram.com/SphericalCap.html) · [구현](../src/domain/geometry/index.ts)

검증은 `s = 0`일 때 `A = 0`, `s = πR/2`일 때 `A = 2πR²`, `s = πR`일 때 `A = 4πR²`인 경우를 다룹니다. `1 mm`와 `πR`을 넘는 입력도 테스트합니다. [기하 테스트](../tests/unit/geometry.test.ts)
