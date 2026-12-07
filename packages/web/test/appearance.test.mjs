import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chromium } from 'playwright-core';

const offlineDemo = new URL('../../../examples/gallery/index.html', import.meta.url).href;

test('tabs keep filled glyphs and a local selection cue in both themes and rail widths', async t => {
  const browser = await chromium.launch({ executablePath: process.env.VINE_CHROME_EXECUTABLE || undefined });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 1024, height: 740 }, reducedMotion: 'reduce' });
  await page.goto(offlineDemo);
  const initialTabCount = await page.getByRole('tab').count();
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
            glyphColor: glyph.color,
            edge: getComputedStyle(tab, '::before').borderInlineStartWidth,
            rowFill: style.backgroundColor,
            rowImage: style.backgroundImage,
            rowShadow: style.boxShadow,
            textShadow: style.textShadow,
            labelSize: getComputedStyle(label).fontSize,
            labelVisible: label.getClientRects().length > 0,
          };
        });
      }, { theme, collapsed });
      const selected = tabs.find(tab => tab.selected);
      const idle = tabs.find(tab => !tab.selected);
      assert.equal(tabs.length, initialTabCount + 4);
      assert.ok(tabs.every(tab => tab.filled && tab.glyphSize === selected.glyphSize));
      assert.ok(tabs.every(tab => tab.labelVisible === !collapsed && tab.labelSize === selected.labelSize));
      assert.equal(selected.edge, '0px');
      assert.equal(selected.rowFill, idle.rowFill);
      assert.equal(selected.rowImage, 'none');
      assert.equal(selected.rowShadow, 'none');
      assert.notEqual(selected.textShadow, idle.textShadow);
      assert.notEqual(selected.glyphColor, idle.glyphColor);
      assert.notEqual(selected.glyphFilter, idle.glyphFilter);
    }
  }
});

test('sidebar controls stay vertically aligned with the tab glyphs in both rail widths', async t => {
  const browser = await chromium.launch({ executablePath: process.env.VINE_CHROME_EXECUTABLE || undefined });
  t.after(() => browser.close());
  for (const hasTouch of [false, true]) {
    const page = await browser.newPage({ viewport: { width: 1024, height: 740 }, hasTouch });
    await page.goto(offlineDemo);
    for (const collapsed of [false, true]) {
      const { actions, tabCenter } = await page.evaluate(collapsed => {
        vineDemo.ui.setSidebarCollapsed(collapsed);
        const root = document.querySelector('[data-vine=vine-demo]').shadowRoot;
        const center = node => {
          const { x, width } = node.getBoundingClientRect();
          return x + width / 2;
        };
        return {
          tabCenter: center(root.querySelector('[role=tab] svg')),
          actions: [...root.querySelectorAll('.sidebar-actions button')].map(button => {
            const glyph = button.querySelector('svg');
            return {
              label: button.getAttribute('aria-label'),
              center: center(glyph),
              hit: button.getBoundingClientRect().toJSON(),
              glyphWidth: glyph.getBBox().width,
              fill: getComputedStyle(button).backgroundColor,
            };
          }),
        };
      }, collapsed);
      assert.equal(actions.length, 3);
      assert.match(actions[0].label, /sidebar/i);
      assert.equal(actions[1].label, 'Minimize panel');
      assert.equal(actions[2].label, 'Close panel');
      for (const [index, action] of actions.entries()) {
        assert.equal(action.center, tabCenter);
        assert.ok(action.glyphWidth > 0);
        assert.equal(action.fill, 'rgba(0, 0, 0, 0)');
        assert.ok(action.hit.width >= (hasTouch ? 44 : 32));
        assert.ok(action.hit.height >= (hasTouch ? 44 : 32));
        if (index > 0) assert.ok(action.hit.top >= actions[index - 1].hit.bottom);
      }
    }
    await page.close();
  }
});
