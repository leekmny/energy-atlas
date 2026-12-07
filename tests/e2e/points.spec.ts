import { expect, test } from '@playwright/test';

test('지점별 에너지 수정, 연속 배치, 선택 지우기와 전체 지우기', async ({ page, isMobile }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  const bordersResponse = page.waitForResponse(response => response.url().endsWith('/data/borders.geojson'));
  await page.goto('/');
  const map = page.locator('.atlas-map');
  await expect(map).toHaveAttribute('data-map-state', 'ready');
  const markers = map.locator('.atlas-map__marker');
  const selected = map.locator('.atlas-map__marker[data-selected="true"] .atlas-map__point-label');
  const input = page.getByLabel('에너지 값', { exact: true });
  await expect(markers).toHaveCount(1);
  await input.fill('10');
  await expect(selected).toContainText('10 Gt');
  expect((await bordersResponse).status()).toBe(200);
  const borderToggle = page.getByLabel('국경선 표시', { exact: true });
  await expect(borderToggle).toBeChecked();
  await borderToggle.uncheck();
  await borderToggle.check();
  const canvas = map.locator('canvas').first();
  const bounds = await canvas.boundingBox();
  if (!bounds) throw new Error('지도 캔버스가 없습니다.');
  for (const [x, y] of [[0.30, 0.4], [0.70, 0.62]] as const) {
    const position = { x: Math.floor(bounds.width * x), y: Math.floor(bounds.height * y) };
    if (isMobile) await canvas.tap({ position });
    else await canvas.click({ position });
  }
  await expect(markers).toHaveCount(3);
  await input.fill('25');
  await expect(selected).toContainText('25 Gt');
  const picker = page.getByLabel('선택한 지점', { exact: true });
  await picker.selectOption({ index: 0 });
  await expect(input).toHaveValue('10');
  await expect(selected).toContainText('10 Gt');
  await markers.nth(1).click();
  await expect(markers).toHaveCount(3);
  await expect(markers.nth(1)).toHaveAttribute('data-selected', 'true');
  await borderToggle.uncheck();
  await page.getByRole('button', { name: '저장 및 공유' }).click();
  await page.getByRole('button', { name: '이 브라우저에 저장' }).click();
  await page.getByRole('button', { name: '전체 지우기' }).click();
  await expect(markers).toHaveCount(0);
  await page.getByRole('button', { name: '저장 및 공유' }).click();
  await page.getByRole('button', { name: '브라우저에서 불러오기' }).click();
  await expect(markers).toHaveCount(3);
  await expect(markers.nth(1)).toHaveAttribute('data-selected', 'true');
  await expect(borderToggle).not.toBeChecked();
  await page.getByRole('button', { name: '선택 지우기' }).click();
  await expect(markers).toHaveCount(2);
  await page.getByRole('button', { name: '전체 지우기' }).click();
  await expect(markers).toHaveCount(0);
  await expect(map).toHaveAttribute('data-ring-count', '0');
  await expect(page.getByRole('button', { name: '선택 지우기' })).toBeDisabled();
  await expect(page.getByRole('button', { name: '전체 지우기' })).toBeDisabled();
  await input.fill('0.25');
  await page.getByRole('button', { name: '새 지점 추가', exact: true }).focus();
  await page.keyboard.press('Enter');
  await expect(selected).toContainText('0.25 Gt');
  await input.fill('NaN');
  await expect(selected).toContainText('입력 확인');
  await expect(selected).not.toContainText('0.25 Gt');
  expect(errors).toEqual([]);
});

test('국경선 자료 장애 중에도 선택 지점과 에너지 환산을 사용', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/data/borders.geojson', route => route.abort());
  await page.goto('/');
  const map = page.locator('.atlas-map');
  await expect(map).toHaveAttribute('data-map-state', 'ready');
  const message = map.getByText('국경선 자료를 불러오지 못했습니다.');
  await expect(message).toBeVisible();
  await page.getByLabel('에너지 값', { exact: true }).fill('10');
  await expect(map.locator('.atlas-map__point-label')).toHaveText('10 Gt');
  await expect(page.getByLabel('줄 환산값').locator('sup')).toHaveText('19');
  await page.getByLabel('국경선 표시').uncheck();
  await expect(message).toHaveCount(0);
  const sources = page.getByRole('button', { name: '지도 출처' });
  await sources.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('tab', { name: '출처와 한계' })).toBeFocused();
  await expect(page.getByRole('link', { name: '육상 경계 원본 데이터' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('에너지 단위 변경 시 지도에 바로 반영되고 적용 버튼으로 지점 반영 및 추가가 동작', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  const map = page.locator('.atlas-map');
  await expect(map).toHaveAttribute('data-map-state', 'ready');
  const selectedMarker = map.locator('.atlas-map__marker[data-selected="true"]');
  const selectedLabel = selectedMarker.locator('.atlas-map__point-label');
  const input = page.getByLabel('에너지 값', { exact: true });
  const unit = page.getByLabel('에너지 단위', { exact: true });
  const applyButton = page.getByRole('button', { name: '지도에 적용', exact: true });

  await expect(input).toHaveValue('1');
  await expect(selectedLabel).toHaveText('1 Gt');
  const gtScale = Number(await selectedMarker.getAttribute('data-energy-scale'));
  expect(gtScale).toBeGreaterThan(0);

  await unit.selectOption('Tt');
  await expect(input).toHaveValue('1');
  await expect(selectedLabel).toHaveText('1 Tt');
  await expect(page.getByLabel('줄 환산값').locator('sup')).toHaveText('21');
  const ttScale = Number(await selectedMarker.getAttribute('data-energy-scale'));
  expect(ttScale).toBeGreaterThan(gtScale);

  await applyButton.click();
  await expect(page.getByRole('status').filter({ hasText: '선택한 관찰점에 1 Tt를 적용했습니다.' })).toBeVisible();

  await page.getByRole('button', { name: '전체 지우기' }).click();
  await expect(map.locator('.atlas-map__marker')).toHaveCount(0);
  await input.fill('5');
  await unit.selectOption('Mt');
  await expect(input).toHaveValue('5');
  await applyButton.click();
  await expect(map.locator('.atlas-map__marker')).toHaveCount(1);
  await expect(selectedLabel).toHaveText('5 Mt');
  await expect(page.getByRole('status').filter({ hasText: '현재 기준점에 새 관찰점을 추가하고 5 Mt를 적용했습니다.' })).toBeVisible();

  await input.fill('NaN');
  await expect(applyButton).toBeDisabled();
  await expect(selectedMarker).toHaveAttribute('data-energy-scale', '0');
  expect(errors).toEqual([]);
});

test('여러 지점의 범위 표시 유지, 프리셋, 화이트 테마와 배경 지도 전환이 동작', async ({ page, isMobile }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  const map = page.locator('.atlas-map');
  await expect(map).toHaveAttribute('data-map-state', 'ready');
  await expect(map).toHaveAttribute('data-persistent-rings', '3');

  await page.getByRole('button', { name: '1 Mt', exact: true }).click();
  await expect(page.getByLabel('에너지 값', { exact: true })).toHaveValue('1');
  await expect(page.getByLabel('에너지 단위', { exact: true })).toHaveValue('Mt');
  const mtRadius = Number(await map.getAttribute('data-energy-radius-km'));
  expect(mtRadius).toBeCloseTo(20, 1);

  await page.getByRole('button', { name: '100 Gt', exact: true }).click();
  await expect(page.getByLabel('에너지 값', { exact: true })).toHaveValue('100');
  await expect(page.getByLabel('에너지 단위', { exact: true })).toHaveValue('Gt');
  const hundredGtRadius = Number(await map.getAttribute('data-energy-radius-km'));
  expect(hundredGtRadius).toBeGreaterThan(mtRadius * 40);
  await expect(map.locator('.atlas-map__marker[data-selected="true"] .atlas-map__point-label')).toHaveText('100 Gt');
  await expect(map).toHaveAttribute('data-energy-rings', '3');

  const canvas = map.locator('canvas').first();
  const bounds = await canvas.boundingBox();
  if (!bounds) throw new Error('지도 캔버스가 없습니다.');
  const position = { x: Math.floor(bounds.width * 0.28), y: Math.floor(bounds.height * 0.42) };
  if (isMobile) await canvas.tap({ position });
  else await canvas.click({ position });

  await expect(map.locator('.atlas-map__marker')).toHaveCount(2);
  await expect(map).toHaveAttribute('data-persistent-rings', '6');
  await expect(map).toHaveAttribute('data-energy-rings', '6');
  await expect(map.locator('.atlas-map__marker[data-selected="false"] .atlas-map__point-label')).toBeVisible();

  await page.getByRole('button', { name: '화이트 테마로 전환' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(map).toHaveAttribute('data-map-theme', 'light');

  await page.getByRole('button', { name: '위성', exact: true }).click();
  await expect(map).toHaveAttribute('data-map-basemap', 'satellite');
  await page.getByRole('button', { name: '벡터', exact: true }).click();
  await expect(map).toHaveAttribute('data-map-basemap', 'minimal');

  await page.getByRole('button', { name: '다크 테마로 전환' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  expect(errors).toEqual([]);
});
