import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { preview } from 'vite';

const server = await preview({ preview: { host: '127.0.0.1', port: 0 } });
const url = new URL(server.resolvedUrls.local[0]);
let browser;
try {
  browser = await chromium.launch();
  const cases = [];
  for (const width of [1280, 390]) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, timezoneId: 'UTC' });
    try {
      const external = [];
      const pageErrors = [];
      await context.route('**/*', route => {
        const target = new URL(route.request().url());
        if (target.origin === url.origin || ['data:', 'blob:'].includes(target.protocol)) return route.continue();
        external.push(target.origin);
        return route.abort();
      });
      const page = await context.newPage();
      page.on('pageerror', error => pageErrors.push(error.message));
      page.setDefaultTimeout(7000);
      await page.goto(url.href);
      const count = value => page.getByText(`${value} messages loaded`, { exact: true });
      const list = page.locator('.history');
      const rows = list.locator('[data-history-row]');
      const older = page.getByRole('button', { name: 'Load older messages' });
      await count(1000).waitFor();
      const latest = page.getByRole('button', { name: 'Jump to latest' });
      await latest.click();
      await list.locator('[data-history-row="2000"]').waitFor();
      const mountedAtLatest = await rows.count();
      assert(mountedAtLatest > 0 && mountedAtLatest < 100);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);

      // Measure after settling at a reading position away from the jump.
      await page.reload();
      await count(1000).waitFor();
      await rows.first().waitFor();
      await list.evaluate(node => { node.scrollTop = Math.round(node.scrollHeight * 0.55); });
      const before = await (await page.waitForFunction(() => {
        const viewport = document.querySelector('.history');
        const view = viewport.getBoundingClientRect();
        const mounted = [...viewport.querySelectorAll('[data-history-row]')];
        if (viewport.scrollTop < 500 || mounted.some(row => row.dataset.historyRow === '2000')) return null;
        const anchor = mounted.find(row => {
          const box = row.getBoundingClientRect();
          return box.top >= view.top + 15 && box.bottom <= view.bottom - 15;
        });
        return anchor && { id: anchor.dataset.historyRow, top: anchor.getBoundingClientRect().top };
      })).jsonValue();
      assert(before.id);
      await older.press('Enter');
      await count(1020).waitFor();
      const anchor = list.locator(`[data-history-row="${before.id}"]`);
      await anchor.waitFor();
      const driftPx = await anchor.evaluate(row => row.getBoundingClientRect().top) - before.top;
      assert(Math.abs(driftPx) <= 2, `Reading position moved ${driftPx}px`);
      await older.click();
      await count(1040).waitFor();
      assert.equal(await older.isEnabled(), false);
      await page.getByRole('button', { name: 'Close history' }).click();
      await page.getByText('1 collections disposed', { exact: true }).waitFor();
      await page.getByRole('button', { name: 'Reopen history' }).click();
      await count(1000).waitFor();

      await page.goto(new URL('?simulate-load-errors', url).href);
      const alert = page.getByRole('alert');
      const retry = page.getByRole('button', { name: 'Retry loading history' });
      await alert.getByText('Unable to load chat history', { exact: true }).waitFor();
      assert.equal(await older.isEnabled(), false);
      assert.equal(await latest.isEnabled(), false);
      await retry.press('Enter');
      await count(1000).waitFor();
      await page.getByText('1 collections disposed', { exact: true }).waitFor();
      await retry.waitFor({ state: 'hidden' });
      await alert.waitFor({ state: 'hidden' });

      await older.click();
      await alert.getByText('Unable to load older messages. Try again.', { exact: true }).waitFor();
      await count(1000).waitFor();
      assert.equal(await older.isEnabled(), true);
      await older.click();
      await count(1020).waitFor();
      await alert.waitFor({ state: 'hidden' });
      assert.deepEqual(pageErrors, []);
      assert.deepEqual(external, []);
      cases.push({ width, mountedAtLatest, anchor: before.id, driftPx, counts: [1000, 1020, 1040], disposed: true, recoveredFromLoadErrors: true });
    } finally {
      await context.close();
    }
  }
  console.log(JSON.stringify({ browser: browser.version(), cases }, null, 2));
} finally {
  await browser?.close();
  await server.close();
}
