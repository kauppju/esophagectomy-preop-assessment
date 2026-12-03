import assert from 'node:assert/strict';
import { once } from 'node:events';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright-core';
import { createStaticServer } from './serve.js';

let server;
let browser;
let baseURL;
const prefix = '/esophagectomy-preop-assessment/';
const browserName = process.env.ESTA_BROWSER_EXECUTABLE;

before(async () => {
  browser = await chromium.launch({ executablePath: browserName });
  server = createStaticServer(prefix);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  baseURL = `http://127.0.0.1:${server.address().port}${prefix}`;
});

after(async () => {
  await browser?.close();
  if (server?.listening) await new Promise((resolve) => server.close(resolve));
});

async function session(options, run) {
  const context = await browser.newContext(options);
  try {
    await run(await context.newPage(), context);
  } finally {
    await context.close();
  }
}

async function open(page) {
  const response = await page.goto(baseURL);
  assert.equal(response.status(), 200);
  await page.getByRole('heading', { name: 'Preoperative assessment' }).waitFor();
}

function option(page, domain, state) {
  return page.locator(`[data-domain="${domain}"] .options`).getByText(state, { exact: true });
}

async function expectCount(page, state, value) {
  assert.equal(await page.locator(`[data-count="${state}"]`).textContent(), String(value));
}

test('browser defaults, live summary, unresolved list, full completion, reset and reload', async () => {
  await session({}, async (page) => {
    await open(page);
    assert.equal(await page.locator('input[value="unknown"]:checked').count(), 9);
    for (const [domain, state] of [['cardiac', 'Amber'], ['pulmonary', 'Green'], ['functional', 'Red']]) {
      await option(page, domain, state).click();
      await expectCount(page, state.toLowerCase(), 1);
    }
    await expectCount(page, 'unknown', 6);
    assert.match(await page.locator('#unresolved').textContent(), /^6 unresolved · Nutrition/);
    assert.match(await page.locator('#selections li').first().textContent(), /CardiacAmber/);
    for (const domain of ['nutrition', 'liver', 'renal', 'cognition', 'systemic', 'vascular']) {
      await option(page, domain, 'Green').click();
    }
    assert.equal(await page.locator('#unresolved').textContent(), 'All domains have a selection.');
    await page.getByRole('button', { name: 'Reset' }).click();
    await expectCount(page, 'unknown', 9);
    await option(page, 'cardiac', 'Red').click();
    await page.reload();
    await page.locator('[data-count="unknown"]').waitFor();
    await expectCount(page, 'unknown', 9);
  });
});

test('mobile layout at 320px and 390px reflows expanded content and has touch targets', async () => {
  await session({ viewport: { width: 320, height: 750 }, isMobile: true, hasTouch: true }, async (page) => {
    await open(page);
    for (const width of [320, 390]) {
      await page.setViewportSize({ width, height: 750 });
      await page.getByRole('button', { name: 'View summary' }).click();
      assert.equal(await page.evaluate(() => document.activeElement.id), 'assessment-summary');
      const overflow = () => page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
      assert.equal(await overflow(), false);
      const hit = await option(page, 'cardiac', 'Unknown / not assessed').boundingBox();
      assert.ok(hit.height >= 44);
      await page.locator('[data-domain="cardiac"] summary').click();
      assert.equal(await overflow(), false);
      await page.locator('[data-domain="cardiac"] summary').click();
      await page.getByRole('link', { name: 'Evidence', exact: true }).click();
      await page.getByLabel('Filter by domain').selectOption('renal');
      assert.equal(await overflow(), false);
      await page.getByRole('link', { name: 'Assessment', exact: true }).click();
      await page.getByRole('heading', { name: 'Preoperative assessment' }).waitFor();
    }
  });
});

test('keyboard-only navigation, native radio groups and expandable evidence', async () => {
  await session({}, async (page) => {
    await open(page);
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Skip to content');
    await page.keyboard.press('Enter');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'main');
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.activeElement.value), 'unknown');
    await page.keyboard.press('ArrowLeft');
    await expectCount(page, 'red', 1);
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.activeElement.tagName), 'SUMMARY');
    await page.keyboard.press('Space');
    assert.equal(await page.locator('[data-domain="cardiac"] details').getAttribute('open'), '');
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.activeElement.tagName), 'A');
  });
});

test('the loaded assessment, evidence and about views operate offline without writes or outbound requests', async () => {
  await session({}, async (page, context) => {
    const requests = [];
    const issues = [];
    page.on('request', (request) => requests.push([request.method(), request.url(), request.postData()]));
    page.on('pageerror', (error) => issues.push(error.message));
    page.on('console', (entry) => {
      if (entry.type() === 'error') issues.push(entry.text());
    });
    await open(page);
    await page.waitForLoadState('networkidle');
    const initialRequestCount = requests.length;
    const assetNames = new Set(['', 'css/style.css', 'favicon.svg', 'js/app.js', 'js/assessment.js',
      'data/domains.json', 'data/references.json', 'data/evidence-map.json']);
    assert.ok(initialRequestCount >= 7);
    for (const [method, url, data] of requests) {
      assert.equal(method, 'GET');
      assert.ok(url.startsWith(baseURL), url);
      assert.ok(assetNames.has(url.slice(baseURL.length)), url);
      assert.equal(data, null);
    }

    await option(page, 'vascular', 'Red').click();
    await page.getByRole('link', { name: 'Evidence', exact: true }).click();
    await page.getByLabel('Filter by domain').selectOption('vascular');
    await page.getByRole('link', { name: 'Assessment', exact: true }).click();
    await page.getByRole('heading', { name: 'Preoperative assessment' }).waitFor();
    assert.equal(requests.length, initialRequestCount);
    await context.setOffline(true);
    await option(page, 'cardiac', 'Amber').click();
    await expectCount(page, 'amber', 1);
    await page.getByRole('link', { name: 'Evidence', exact: true }).click();
    await page.getByLabel('Filter by domain').selectOption('systemic');
    await page.locator('#audit-results > details:visible').getByText('No supporting reference linked.').first().waitFor();
    await page.getByRole('link', { name: /About/ }).click();
    await page.getByRole('heading', { name: 'About & methodology' }).waitFor();
    await page.getByRole('link', { name: 'Assessment', exact: true }).click();
    await page.getByRole('heading', { name: 'Preoperative assessment' }).waitFor();
    await expectCount(page, 'red', 1);
    await page.getByRole('button', { name: 'Reset' }).click();
    await expectCount(page, 'unknown', 9);
    assert.equal(requests.length, initialRequestCount);
    assert.deepEqual(issues, []);
    assert.deepEqual(await context.cookies(), []);
    assert.deepEqual(await page.evaluate(async () => [
      localStorage.length, sessionStorage.length, (await indexedDB.databases()).length,
      (await caches.keys()).length, (await navigator.serviceWorker.getRegistrations()).length,
    ]), [0, 0, 0, 0, 0]);
  });
});

test('missing criterion mapping and unknown reference fall back visibly in the browser', async () => {
  await session({}, async (page) => {
    await page.route('**/data/evidence-map.json', async (route) => {
      const response = await route.fetch();
      const evidence = await response.json();
      evidence.criteria = evidence.criteria.filter(({ rowId }) => rowId !== 'cardiac-green');
      evidence.criteria.find(({ rowId }) => rowId === 'cardiac-red').referenceIds.push('test-unavailable');
      await route.fulfill({ response, json: evidence });
    });
    await open(page);
    await page.locator('[data-domain="cardiac"] summary').click();
    await page.locator('[data-domain="cardiac"]').getByText('Reference unavailable (test-unavailable).').waitFor();
    await page.locator('[data-domain="cardiac"]').getByText('Evidence mapping missing. Clinical review pending.').waitFor();
  });
});
