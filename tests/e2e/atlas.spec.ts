import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';

test('작업 영역 메뉴가 키보드 이동과 현재 위치를 표시', async ({ page }) => {
  await page.goto('/');
  const nav = page.getByRole('navigation', { name: '작업 영역' });
  const mapLink = nav.getByRole('link', { name: '지도', exact: true });
  await expect(mapLink).toHaveAttribute('aria-current', 'location');
  const learnLink = nav.getByRole('link', { name: '설명', exact: true });
  await learnLink.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#learn')).toBeFocused();
  await expect(learnLink).toHaveAttribute('aria-current', 'location');
  await mapLink.click();
  await expect(page.locator('#map')).toBeFocused();
  await expect(mapLink).toHaveAttribute('aria-current', 'location');
});

test('저장 메뉴에서 Tab으로 벗어나면 다음 조작을 가리지 않는다', async ({ page }) => {
  await page.goto('/');
  const toggle = page.getByRole('button', { name: '저장 및 공유' });
  await toggle.focus();
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: '공유 주소 만들기' }).focus();
  await page.keyboard.press('Tab');
  const next = page.getByRole('button', { name: '지도 출처' });
  await expect(next).toBeFocused();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  expect(await next.evaluate(button => {
    const r = button.getBoundingClientRect();
    return button.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
  })).toBe(true);
});

test('큰 값, 단위 전환, 오류, JSON 왕복과 URL 공유', async ({ page, context }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  const input = page.getByLabel('에너지 값', { exact: true });
  const unit = page.getByLabel('에너지 단위', { exact: true });
  await expect(input).toHaveValue('1');
  await unit.selectOption('J');
  await input.fill('1e309');
  await expect(page.getByLabel('줄 환산값').locator('sup')).toHaveText('309');
  await page.getByRole('button', { name: '로그 슬라이더 열기' }).click();
  await expect(page.getByRole('slider')).toHaveValue('309');
  await expect(input).toHaveValue('1e309');
  await unit.selectOption('Tt');
  await unit.selectOption('kt');
  await unit.selectOption('J');
  await expect(input).toHaveValue('1e309');
  await input.fill('1e-400');
  await expect(page.getByLabel('줄 환산값').locator('sup')).toHaveText('-400');
  await input.fill('Infinity');
  await expect(input).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByLabel('줄 환산값')).toHaveCount(0);
  await unit.selectOption('Tt');
  await input.fill('1e9000000000000000');
  await expect(input).toHaveAttribute('aria-invalid', 'true');
  await unit.selectOption('J');
  await expect(input).toHaveAttribute('aria-invalid', 'false');
  await expect(input).toHaveValue('1e9000000000000000');
  await input.fill('1e309');

  await page.getByRole('button', { name: '저장 및 공유' }).click();
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'JSON 내보내기' }).click();
  const download = await downloadPromise;
  const path = await download.path();
  expect(JSON.parse(await readFile(path, 'utf8')).canonicalEnergyJString).toBe('1e+309');
  await input.fill('4');
  await page.getByRole('button', { name: '저장 및 공유' }).click();
  await page.getByLabel('JSON 상태 파일').setInputFiles({
    name: 'invalid.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{"schemaVersion":999}'),
  });
  await expect(page.getByRole('status').filter({ hasText: /버전|파일/ })).toBeVisible();
  await expect(input).toHaveValue('4');
  await page.getByLabel('JSON 상태 파일').setInputFiles(path);
  await expect(input).toHaveValue('1e309');

  await page.getByRole('button', { name: '이 브라우저에 저장' }).click();
  await input.fill('5');
  await page.getByRole('button', { name: '저장 및 공유' }).click();
  await page.getByRole('button', { name: '브라우저에서 불러오기' }).click();
  await expect(input).toHaveValue('1e309');
  await page.getByRole('button', { name: '공유 주소 만들기' }).click();
  const url = await page.getByLabel('공유 주소', { exact: true }).inputValue();
  const shared = await context.newPage();
  await shared.goto(url);
  await expect(shared.getByLabel('에너지 값', { exact: true })).toHaveValue('1e309');
  const mobileComparison = shared.getByRole('link', { name: '비교', exact: true });
  if (await mobileComparison.isVisible()) {
    await mobileComparison.click();
    await shared.reload();
    await expect(shared.getByLabel('에너지 값', { exact: true })).toHaveValue('1e309');
  }
  await input.fill('2e309');
  await page.getByRole('button', { name: '저장 및 공유' }).click();
  await expect(page.getByLabel('공유 주소', { exact: true })).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('지도와 거리 입력의 독립성, 경계 상황, 키보드', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: '본문으로 이동' })).toBeFocused();
  const first = page.getByLabel('거리 1 (km)', { exact: true });
  const map = page.locator('.atlas-map');
  await expect(map).toHaveAttribute('data-map-state', 'ready');
  await expect(map).toHaveAttribute('data-ring-count', '3');
  await page.getByRole('button', { name: '2D 지도' }).click();
  await expect(page.getByRole('button', { name: '2D 지도' })).toHaveAttribute('aria-pressed', 'true');
  await expect(first).toHaveValue('100');
  await page.getByLabel('에너지 값', { exact: true }).fill('1e19');
  await expect(first).toHaveValue('100');
  await first.fill('600');
  await expect(page.getByLabel('에너지 값', { exact: true })).toHaveValue('1e19');

  const coordinates = page.getByRole('group', { name: '관찰 기준점' });
  await coordinates.getByLabel('경도').fill('179');
  await coordinates.getByRole('button', { name: '좌표 적용' }).click();
  await expect(first).toHaveValue('600');
  await expect(map).not.toHaveAttribute('data-ring-segments', '3');
  await first.fill('19000');
  const geometryLink = page.getByRole('button', { name: '구면에서 비교' }).first();
  await expect(geometryLink).toBeVisible();
  await geometryLink.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByLabel('구면 표면 거리 (km)')).toHaveValue('19000');
  await expect(page.getByRole('heading', { name: '구면 원판의 면적' })).toBeVisible();
  const geometryTab = page.getByRole('tab', { name: '기하' });
  await geometryTab.focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', { name: '영향의 종류' })).toBeFocused();
  await expect(page.getByRole('heading', { name: '핵폭발에서 나타나는 현상' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    await page.evaluate(() => window.innerWidth),
  );
  expect(errors).toEqual([]);
});

test('기본 지도 데이터 장애에도 계산과 차트를 사용', async ({ page }) => {
  await page.route('**/data/land.geojson', (route) => route.abort());
  await page.goto('/');
  await expect(page.getByText(/좌표 격자/).first()).toBeVisible();
  await page.getByLabel('에너지 값', { exact: true }).fill('1000');
  await expect(page.getByLabel('줄 환산값').locator('sup')).toHaveText('21');
  await expect(page.getByRole('heading', { name: '에너지 비교' })).toBeVisible();
});

test('외부 래스터 장애 시 기본 지도로 전환', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.route('**/map-test/**', (route) => route.fulfill({ status: 503, body: 'test fixture unavailable' }));
  await page.goto('http://127.0.0.1:4174');
  await expect(page.getByText('지도 타일을 불러오지 못해 기본 지도를 표시합니다.')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Made with Natural Earth' })).toBeVisible();
  await page.getByLabel('에너지 값', { exact: true }).fill('0.25');
  await expect(page.getByLabel('줄 환산값').locator('sup')).toHaveText('18');
  expect(errors).toEqual([]);
});

test('WebGL이 없는 환경에서 숫자 비교를 계속 사용', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...args: unknown[]) {
      if (kind.includes('webgl')) return null;
      return Reflect.apply(original, this, [kind, ...args]);
    } as typeof original;
  });
  await page.goto('/');
  await expect(page.locator('.atlas-map')).toHaveAttribute('data-map-state', 'unsupported');
  await expect(page.getByText('지도를 표시할 수 없습니다.')).toBeVisible();
  await expect(page.getByLabel('줄 환산값').locator('sup')).toHaveText('18');
  await page.getByRole('button', { name: '기준값 추가' }).click();
  await page.getByLabel('기준 에너지 값').fill('1234567890'.repeat(12));
  await page.getByRole('button', { name: '추가', exact: true }).click();
  await expect(page.getByRole('list', { name: '로그 축 에너지 비교 목록' }).getByRole('listitem')).toHaveCount(4);
  await page.getByRole('button', { name: '저장 및 공유' }).click();
  await page.getByRole('button', { name: '이 브라우저에 저장' }).click();
  await page.getByRole('button', { name: '브라우저에서 불러오기' }).click();
  await expect(page.getByRole('status').filter({ hasText: '저장한 상태를 불러왔습니다.' })).toBeVisible();
  expect(errors).toEqual([]);
});
