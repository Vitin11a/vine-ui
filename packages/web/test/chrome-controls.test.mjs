import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

test('sidebar controls stack vertically; minimize preserves state and close cleans once', async t => {
  const browser = await chromium.launch({ executablePath: process.env.VINE_CHROME_EXECUTABLE || undefined });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 900, height: 680 }, reducedMotion: 'reduce' });
  await page.setContent('<!doctype html><title>Window controls</title>');
  await page.addScriptTag({ path: fileURLToPath(new URL('../dist/vine-ui.global.js', import.meta.url)) });
  await page.evaluate(() => {
    window.closeRequests = 0;
    window.cleaned = 0;
    window.ui = VineUI.createVine({ id: 'chrome-test', onClose() {
      window.closeRequests++;
      window.savedValue = ui.getValue('enabled');
      document.querySelector('[data-vine=chrome-test]').shadowRoot.querySelector('.close').click();
    } });
    ui.addTab({ id: 'main', label: 'Main' }).addGroup({ id: 'state', label: 'State' })
      .addToggle({ id: 'enabled', label: 'Enabled', value: true });
    ui.on('destroy', () => { window.cleaned++; });
  });
  const controls = page.locator('.sidebar-actions button');
  const geometry = await controls.evaluateAll(buttons => buttons.map(button => {
    const { x, y, width, height } = button.getBoundingClientRect();
    return { x, y, width, height };
  }));
  assert.equal(geometry.length, 3);
  assert.ok(geometry.every(rect => rect.x === geometry[0].x));
  assert.ok(geometry[1].y >= geometry[0].y + geometry[0].height);
  assert.ok(geometry[2].y >= geometry[1].y + geometry[1].height);
  await page.getByRole('button', { name: 'Minimize panel', exact: true }).click();
  await page.getByRole('button', { name: 'Open Vine panel', exact: true }).click();
  assert.equal(await page.getByRole('switch', { name: 'Enabled', exact: true }).getAttribute('aria-checked'), 'true');
  await page.getByRole('button', { name: 'Close panel', exact: true }).click();
  assert.deepEqual(await page.evaluate(() => ({ closed: window.closeRequests, cleaned: window.cleaned, saved: window.savedValue })),
    { closed: 1, cleaned: 1, saved: true });
  assert.equal(await page.locator('[data-vine=chrome-test]').count(), 0);
  await page.evaluate(() => ui.destroy());
  assert.equal(await page.evaluate(() => window.cleaned), 1);
});
