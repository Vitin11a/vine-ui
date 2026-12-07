import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chromium } from 'playwright-core';

const offlineDemo = new URL('../../../examples/offline/index.html', import.meta.url).href;

test('tabs keep filled glyphs and a local selection cue in both themes and rail widths', async t => {
  const browser = await chromium.launch({ executablePath: process.env.VINE_CHROME_EXECUTABLE || undefined });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 1024, height: 740 }, reducedMotion: 'reduce' });
  await page.goto(offlineDemo);
  await page.evaluate(() => {
    for (const icon of ['grid', 'activity', 'sliders', 'folder']) {
      vineDemo.ui.addTab({ id: icon, label: icon, icon });
    }
  });

  for (const theme of ['dark', 'light']) {
    for (const collapsed of [false, true]) {
      const tabs = await page.evaluate(({ theme, collapsed }) => {
        vineDemo.ui.setTheme(theme);
        vineDemo.ui.setSidebarCollapsed(collapsed);
        const root = document.querySelector('[data-vine=vine-demo]').shadowRoot;
        return [...root.querySelectorAll('[role=tab]')].map(tab => {
          const icon = tab.querySelector('svg');
          const label = tab.querySelector('.tab-text');
          const { width, height } = icon.getBBox();
          const glyph = getComputedStyle(icon);
          const style = getComputedStyle(tab);
          return {
            selected: tab.getAttribute('aria-selected') === 'true',
            filled: glyph.fill === glyph.color && width > 0 && height > 0,
            glyphSize: icon.getBoundingClientRect().width,
            glyphFilter: glyph.filter,
            edge: getComputedStyle(tab, '::before').borderInlineStartWidth,
            rowFill: style.backgroundColor,
            labelSize: getComputedStyle(label).fontSize,
            labelVisible: label.getClientRects().length > 0,
          };
        });
      }, { theme, collapsed });
      const selected = tabs.find(tab => tab.selected);
      const idle = tabs.find(tab => !tab.selected);
      assert.equal(tabs.length, 6);
      assert.ok(tabs.every(tab => tab.filled && tab.glyphSize === selected.glyphSize));
      assert.ok(tabs.every(tab => tab.labelVisible === !collapsed && tab.labelSize === selected.labelSize));
      assert.equal(selected.edge, '0px');
      assert.equal(selected.rowFill, idle.rowFill);
      assert.notEqual(selected.glyphFilter, idle.glyphFilter);
    }
  }
});
