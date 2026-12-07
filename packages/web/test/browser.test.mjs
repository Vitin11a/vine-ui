import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const bundle = fileURLToPath(new URL('../dist/vine-ui.global.js', import.meta.url));
const offlineDemo = new URL('../../../examples/offline/index.html', import.meta.url).href;
let browser;

before(async () => {
  browser = await chromium.launch({ executablePath: process.env.VINE_CHROME_EXECUTABLE || undefined });
});
after(async () => { await browser?.close(); });

async function openPage(t, options = {}) {
  const page = await browser.newPage({ viewport: { width: 1024, height: 740 }, ...options });
  t.after(() => page.close());
  return page;
}

async function openVine(t, options) {
  const page = await openPage(t, options);
  await page.route('https://vine.test/', route => route.fulfill({
    contentType: 'text/html', body: '<!doctype html><title>Vine browser tests</title><main></main>',
  }));
  await page.goto('https://vine.test/');
  await page.addScriptTag({ path: bundle });
  return page;
}

async function addSelectFixture(page, { edge = false, fallback = false } = {}) {
  await page.evaluate(({ edge, fallback }) => {
    if (fallback) Object.defineProperty(HTMLElement.prototype, 'showPopover', { value: undefined });
    const choices = [
      { value: null, label: 'Alpha' }, { value: false, label: 'Alpine' }, { value: 1, label: 'Beta' },
      ...Array.from({ length: 12 }, (_, index) => ({ value: index + 2, label: `Item ${index + 1}` })),
      { value: '1', label: '<b>Zeta</b>' },
    ];
    window.changes = [];
    window.sent = [];
    const ui = window.pickerUI = VineUI.createVine({
      title: 'Picker', x: 20, y: edge ? 215 : 20, width: 330, height: 235, reducedMotion: true,
    });
    const group = ui.addTab({ id: 't', label: 'Tools' }).addGroup({ id: 'g', label: 'Settings' });
    if (edge) {
      group.addToggle({ id: 'one', label: 'One' });
      group.addToggle({ id: 'two', label: 'Two' });
    }
    group.addSelect({ id: 'mode', label: 'Mode', description: 'Choose a mode', options: choices,
      onChange: value => changes.push(value) });
    group.addInput({ id: 'next', label: 'Next' });
    VineUI.connectHost(ui, {
      send: json => sent.push(JSON.parse(json)),
      subscribe(receive) { window.receiveSelect = receive; return () => {}; },
    });
    if (!edge) {
      const other = window.otherPickerUI = VineUI.createVine({ title: 'Other picker', x: 415, y: 20 });
      other.addTab({ id: 't', label: 'Tools' }).addGroup({ id: 'g', label: 'Settings' })
        .addSelect({ id: 'mode', label: 'Mode', options: choices });
    }
  }, { edge, fallback });
}

test('controls, host updates, and snapshots work in isolated roots', async t => {
  const page = await openVine(t, { reducedMotion: 'reduce' });
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  await page.evaluate(() => {
    const { createVine, connectHost } = VineUI;
    window.events = [];
    window.callbacks = [];
    window.sent = [];
    window.unsubscribed = 0;
    const ui = window.ui = createVine({
      id: 'one', title: 'First', x: 20, y: 20, width: 430, height: 600,
      tokens: { paper: '#221122', accent: '#88ff88' },
    });
    const group = ui.addTab({ id: 'tools', label: 'Tools', icon: 'settings' }).addGroup({ id: 'group', label: 'Controls' });
    group.addToggle({ id: 'enabled', label: 'Enabled', description: 'Turn on', onChange: value => callbacks.push(value) });
    group.addSlider({ id: 'speed', label: 'Speed', min: 0, max: 2, step: .25, value: 1 });
    group.addSelect({ id: 'mode', label: 'Mode', options: [
      { value: 1, label: 'Numeric' }, { value: '1', label: 'String' }, { value: null, label: 'None' },
    ] });
    group.addInput({ id: 'name', label: 'Name' });
    group.addLabel({ id: '__proto__', label: 'Status', value: '<img src=x onerror=alert(1)>' });
    group.addButton({ id: 'apply', label: 'Apply', onClick: event => callbacks.push(event.id) });
    ui.addTab({ id: 'secondary', label: 'Secondary' }).addGroup({ id: 'group', label: 'Other controls' });
    const other = window.other = createVine({ id: 'two', title: 'Second', x: 510, y: 25, width: 400, height: 400 });
    other.addTab({ id: 'tools', label: 'Tools' }).addGroup({ id: 'group', label: 'Controls' })
      .addToggle({ id: 'enabled', label: 'Enabled' });

    window.off = ui.on('change', event => events.push(event));
    ui.on('click', event => events.push(event));
    window.connection = connectHost(ui, {
      send: json => sent.push(JSON.parse(json)),
      subscribe(receive) { window.receive = receive; return () => unsubscribed++; },
    });
  });

  const first = page.getByRole('region', { name: 'First' });
  const second = page.getByRole('region', { name: 'Second' });
  await first.getByRole('switch', { name: 'Enabled' }).click();
  assert.equal(await first.getByRole('switch').getAttribute('aria-checked'), 'true');
  assert.equal(await second.getByRole('switch').getAttribute('aria-checked'), 'false');
  await first.getByRole('slider', { name: 'Speed' }).press('ArrowRight');
  await first.getByRole('combobox', { name: 'Mode' }).click();
  await first.getByRole('option', { name: 'String' }).click();
  await first.getByRole('textbox', { name: 'Name' }).fill('<b>User</b>');
  await first.getByRole('button', { name: 'Apply' }).click();
  assert.equal(await first.locator('[data-control="__proto__"] output').textContent(), '<img src=x onerror=alert(1)>');
  assert.equal(await first.locator('b, img').count(), 0);
  assert.equal(await first.evaluate(node => getComputedStyle(node).backgroundColor), 'rgb(34, 17, 34)');
  assert.equal(await page.evaluate(() => document.querySelector('[data-vine=one]').querySelector('button')), null);
  assert.equal(await page.evaluate(() => {
    const ids = [...document.querySelectorAll('.vine-host')].flatMap(host => [...host.shadowRoot.querySelectorAll('[id]')].map(node => node.id));
    return ids.length === new Set(ids).size;
  }), true);

  const data = await page.evaluate(() => {
    const initial = ui.snapshot();
    const failures = [];
    for (const action of [
      () => ui.addTab({ id: 'tools', label: 'Duplicate' }),
      () => ui.addTab({ id: 'invalid id', label: 'Invalid' }),
      () => ui.setValue('enabled', 'true'),
      () => ui.setValue('speed', 1.3),
      () => ui.setValue('mode', false),
      () => ui.setValue('name', 'a\nb'),
      () => ui.getValue('apply'),
      () => ui.restore({ ...initial, theme: 'light', values: { enabled: false, speed: 1.3 } }),
    ]) {
      try { action(); } catch (error) { failures.push(error.message); }
    }
    const afterInvalidRestore = ui.snapshot();
    const set = receive('{"v":1,"type":"set","id":"mode","value":null}');
    const theme = receive('{"v":1,"type":"theme","value":"light"}');
    const unknown = receive('{"v":1,"type":"set","id":"missing","value":false}');
    const direction = receive('{"v":1,"type":"click","id":"apply"}');
    const beforeRestore = ui.snapshot();
    ui.restore(initial);
    ui.setValue('enabled', false, { emit: true });
    const sentBeforeOff = sent.length;
    off();
    ui.setValue('enabled', true, { emit: true });
    return {
      initial, failures, afterInvalidRestore, set, theme, unknown, direction, beforeRestore,
      sent, events, callbacks, sentBeforeOff, otherEnabled: other.getValue('enabled'),
      hasOwnProto: Object.hasOwn(initial.values, '__proto__'),
    };
  });
  assert.equal(data.failures.length, 8);
  assert.deepEqual(data.afterInvalidRestore, data.initial);
  assert.equal(data.initial.values.enabled, true);
  assert.equal(data.initial.values.speed, 1.25);
  assert.equal(data.initial.values.mode, '1');
  assert.equal(data.initial.values.name, '<b>User</b>');
  assert.equal(data.hasOwnProto, true);
  assert.deepEqual(data.set, { ok: true });
  assert.deepEqual(data.theme, { ok: true });
  assert.equal(data.unknown.ok, false);
  assert.equal(data.direction.ok, false);
  assert.equal(data.beforeRestore.theme, 'light');
  assert.equal(data.beforeRestore.values.mode, null);
  assert.equal(data.otherEnabled, false);
  assert.deepEqual(data.callbacks, [true, 'apply', false, true]);
  assert.deepEqual(data.sent.slice(0, data.sentBeforeOff), data.events.map(event => ({ v: 1, ...event })));
  assert.equal(data.sent.length, 7);
  assert.deepEqual(pageErrors, []);

  await first.getByRole('tab', { name: 'Tools' }).focus();
  await page.keyboard.press('ArrowDown');
  const secondaryTab = first.getByRole('tab', { name: 'Secondary' });
  const secondaryPane = first.getByRole('tabpanel', { name: 'Secondary' });
  assert.equal(await secondaryTab.getAttribute('aria-selected'), 'true');
  assert.equal(await secondaryTab.getAttribute('aria-controls'), await secondaryPane.getAttribute('id'));
  assert.equal(await secondaryPane.getAttribute('aria-labelledby'), await secondaryTab.getAttribute('id'));
  assert.equal(await first.getByRole('switch').count(), 0);
  await page.keyboard.press('Home');
  assert.equal(await first.getByRole('tab', { name: 'Tools' }).getAttribute('aria-selected'), 'true');

  const destroyed = await page.evaluate(() => {
    const retained = document.querySelector('[data-vine=one]').shadowRoot.querySelector('[role=switch]');
    ui.destroy();
    ui.destroy();
    retained.click();
    let inert = false;
    try { ui.setValue('enabled', true, { emit: true }); } catch { inert = true; }
    return { cleanup: unsubscribed, sent: sent.length, inert, result: connection.receive('{}') };
  });
  assert.equal(destroyed.cleanup, 1);
  assert.equal(destroyed.sent, 7);
  assert.equal(destroyed.inert, true);
  assert.equal(destroyed.result.ok, false);
  assert.equal(await first.count(), 0);
  assert.equal(await second.count(), 1);
});

test('select keyboard navigation and cancellation preserve committed state', async t => {
  const page = await openVine(t);
  await addSelectFixture(page);
  const panel = page.getByRole('region', { name: 'Picker', exact: true });
  const field = panel.getByRole('combobox', { name: 'Mode' });
  const other = page.getByRole('region', { name: 'Other picker' }).getByRole('combobox', { name: 'Mode' });
  const list = panel.getByRole('listbox', { name: 'Mode' });
  assert.notEqual(await field.getAttribute('aria-controls'), await other.getAttribute('aria-controls'));
  assert.equal(await field.getAttribute('aria-haspopup'), 'listbox');
  assert.equal(await panel.locator('select').count(), 0);

  await field.press('Space');
  assert.equal(await field.getAttribute('aria-expanded'), 'true');
  assert.equal(await field.evaluate(node => getComputedStyle(node).outlineStyle), 'none');
  assert.equal(await list.getByRole('option', { selected: true }).textContent(), 'Alpha');
  await list.click({ position: { x: 2, y: 2 } });
  assert.equal(await field.getAttribute('aria-expanded'), 'true');
  await field.press('End');
  const last = list.getByRole('option', { name: '<b>Zeta</b>', exact: true });
  assert.equal(await field.getAttribute('aria-activedescendant'), await last.getAttribute('id'));
  assert.equal(await last.locator('b').count(), 0);
  assert.ok(await list.evaluate(node => node.scrollTop) > 0);
  assert.equal(await field.textContent(), 'Alpha');
  await field.press('Escape');
  assert.equal(await field.getAttribute('aria-expanded'), 'false');
  assert.equal(await field.getAttribute('aria-activedescendant'), null);
  assert.equal(await field.evaluate(node => node.getRootNode().activeElement === node), true);

  await field.press('ArrowDown');
  await field.press('End');
  await field.press('Home');
  await field.press('ArrowDown');
  assert.equal(await field.getAttribute('aria-activedescendant'), await list.getByRole('option', { name: 'Alpine' }).getAttribute('id'));
  await field.press('ArrowUp');
  assert.equal(await field.getAttribute('aria-activedescendant'), await list.getByRole('option', { name: 'Alpha' }).getAttribute('id'));
  await field.press('b');
  await field.press('e');
  assert.equal(await field.getAttribute('aria-activedescendant'), await list.getByRole('option', { name: 'Beta' }).getAttribute('id'));
  await page.mouse.click(960, 640);
  assert.equal(await field.getAttribute('aria-expanded'), 'false');
  assert.deepEqual(await page.evaluate(() => changes), []);
  assert.equal(await field.textContent(), 'Alpha');

  await field.press('Enter');
  await field.press('ArrowDown');
  await field.press('Tab');
  assert.equal(await field.textContent(), 'Alpine');
  assert.equal(await field.getAttribute('aria-expanded'), 'false');
  assert.equal(await panel.getByRole('textbox', { name: 'Next' }).evaluate(node => node.getRootNode().activeElement === node), true);
  assert.deepEqual(await page.evaluate(() => changes), [false]);

  await field.click();
  assert.deepEqual(await page.evaluate(() => receiveSelect('{"v":1,"type":"set","id":"mode","value":"1"}')), { ok: true });
  assert.equal(await field.textContent(), '<b>Zeta</b>');
  assert.equal(await list.getByRole('option', { selected: true }).textContent(), '<b>Zeta</b>');
  assert.equal(await field.getAttribute('aria-activedescendant'), await last.getAttribute('id'));
  assert.deepEqual(await page.evaluate(() => [changes, sent.map(event => event.value)]), [[false], [false]]);
  await field.press('Home');
  await field.press('Space');
  assert.equal(await field.textContent(), 'Alpha');
  assert.deepEqual(await page.evaluate(() => changes), [false, null]);

  await field.click();
  await page.evaluate(() => pickerUI.destroy());
  assert.equal(await page.getByRole('listbox').count(), 0);
  await other.press('Enter');
  assert.equal(await other.getAttribute('aria-expanded'), 'true');
});

test('select picker flips and remains usable with touch and a fallback viewport', async t => {
  const page = await openVine(t, { viewport: { width: 420, height: 470 }, hasTouch: true });
  await addSelectFixture(page, { edge: true, fallback: true });
  const panel = page.getByRole('region', { name: 'Picker' });
  const field = panel.getByRole('combobox', { name: 'Mode' });
  const list = page.getByRole('listbox', { name: 'Mode' });
  await field.tap();
  const popup = await list.boundingBox();
  const trigger = await field.boundingBox();
  const window = await panel.boundingBox();
  assert.ok(popup.y + popup.height <= trigger.y);
  assert.ok(popup.y < window.y);
  assert.ok(popup.x >= 0 && popup.x + popup.width <= 420);
  assert.equal(await list.getAttribute('popover'), null);

  const devtools = await page.context().newCDPSession(page);
  await devtools.send('Emulation.setPageScaleFactor', { pageScaleFactor: 1.2 });
  await page.waitForFunction(() => {
    const node = document.querySelector('.vine-host').shadowRoot.querySelector('.select-listbox');
    const rect = node.getBoundingClientRect();
    const { offsetLeft, offsetTop, width, height } = visualViewport;
    return rect.width > 0 && rect.left >= offsetLeft && rect.right <= offsetLeft + width &&
      rect.top >= offsetTop && rect.bottom <= offsetTop + height;
  });
  await list.getByRole('option', { name: 'Beta' }).tap();
  assert.equal(await field.textContent(), 'Beta');
  assert.equal(await field.getAttribute('aria-expanded'), 'false');
  assert.equal(await field.evaluate(node => node.getRootNode().activeElement === node), true);
});

test('select handles mouse and touch inside nested closed shadow roots', async t => {
  for (const fallback of [false, true]) {
    await t.test(fallback ? 'fixed fallback' : 'top-layer popover', async t => {
      const page = await openVine(t, { hasTouch: true });
      await page.evaluate(fallback => {
        if (fallback) Object.defineProperty(HTMLElement.prototype, 'showPopover', { value: undefined });
        const outer = document.body.appendChild(document.createElement('div')).attachShadow({ mode: 'closed' });
        const target = outer.appendChild(document.createElement('div')).attachShadow({ mode: 'closed' });
        const sameHost = target.appendChild(document.createElement('div'));
        sameHost.style.cssText = 'position:fixed;left:575px;top:180px;width:50px;height:50px';
        sameHost.addEventListener('mousedown', event => event.preventDefault());
        const ui = VineUI.createVine({ target, title: 'Picker', x: 20, y: 20, reducedMotion: true });
        ui.addTab({ id: 't', label: 'Tools' }).addGroup({ id: 'g', label: 'Settings' })
          .addSelect({ id: 'mode', label: 'Mode', options: [
            { value: 1, label: 'One' }, { value: 2, label: 'Two' },
          ] });
        window.closedPicker = { ui, root: target.querySelector('.vine-host').shadowRoot, sameHost };
      }, fallback);
      const press = async (selector, touch = false) => {
        const { x, y } = await page.evaluate(selector => {
          const node = selector ? closedPicker.root.querySelector(selector) : closedPicker.sameHost;
          const rect = node.getBoundingClientRect();
          return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
        }, selector);
        if (touch) await page.touchscreen.tap(x, y);
        else await page.mouse.click(x, y);
      };
      const trigger = '[role=combobox]';
      const isExpanded = () => page.evaluate(() => closedPicker.root.querySelector('[role=combobox]').getAttribute('aria-expanded'));
      const value = () => page.evaluate(() => closedPicker.ui.getValue('mode'));
      await press(trigger);
      assert.equal(await isExpanded(), 'true');
      await press('[role=option][data-index="1"]');
      assert.equal(await value(), 2);
      await press(trigger, true);
      await press('[role=option][data-index="0"]', true);
      assert.equal(await value(), 1);

      await press(trigger);
      await press(null);
      await page.waitForFunction(() => closedPicker.root.querySelector('[role=combobox]').getAttribute('aria-expanded') === 'false');
      assert.equal(await value(), 1);
      await press(trigger);
      await page.mouse.click(890, 640);
      assert.equal(await isExpanded(), 'false');
      assert.equal(await value(), 1);
    });
  }
});

test('custom tab content retains its identity and follows tab visibility and cleanup', async t => {
  const page = await openVine(t);
  await page.evaluate(() => {
    window.ui = VineUI.createVine({ title: 'Custom content' });
    window.tab = ui.addTab({ id: 'editor', label: 'Editor' });
    ui.addTab({ id: 'settings', label: 'Settings' });
    window.input = document.createElement('textarea');
    input.setAttribute('aria-label', 'Source');
    tab.addContent(input);
  });

  const source = page.getByRole('textbox', { name: 'Source' });
  await source.fill('Saved in the same element');
  await page.getByRole('tab', { name: 'Settings' }).click();
  assert.equal(await source.count(), 0);
  await page.getByRole('tab', { name: 'Editor' }).click();
  assert.equal(await source.inputValue(), 'Saved in the same element');
  assert.equal(await source.evaluate(node => node === window.input), true);
  assert.deepEqual(await page.evaluate(() => {
    const rejected = [];
    const foreign = document.implementation.createHTMLDocument().createElement('div');
    for (const node of ['<p>text</p>', document.createTextNode('text'), foreign]) {
      try { tab.addContent(node); } catch (error) { rejected.push(error.name); }
    }
    ui.destroy();
    try { tab.addContent(input); } catch (error) { rejected.push(error.name); }
    return { rejected, connected: input.isConnected };
  }), { rejected: ['TypeError', 'TypeError', 'TypeError', 'Error'], connected: false });
});

test('panel, resize handle, and bubble stay usable through drags, focus and viewport changes', async t => {
  const page = await openVine(t, { reducedMotion: 'reduce' });
  await page.evaluate(() => {
    window.ui = VineUI.createVine({ id: 'move', width: 400, height: 350, x: 100, y: 120 });
    ui.addTab({ id: 'tools', label: 'Tools' }).addGroup({ id: 'group', label: 'Controls' });
  });
  const panel = page.getByRole('region', { name: 'Vine', exact: true });
  const grip = page.getByRole('button', { name: /^Move Vine/ });
  await grip.press('ArrowRight');
  assert.equal(Math.round((await panel.boundingBox()).x), 112);
  const handle = page.getByRole('button', { name: /^Resize panel/ });
  await handle.press('Shift+ArrowRight');
  assert.equal(Math.round((await panel.boundingBox()).width), 432);

  const grab = await grip.boundingBox();
  await page.mouse.move(grab.x + 12, grab.y + 12);
  await page.mouse.down();
  await page.mouse.move(grab.x + 91, grab.y + 42, { steps: 4 });
  await page.mouse.up();
  assert.equal(Math.round((await panel.boundingBox()).x), 191);

  await page.getByRole('button', { name: 'Collapse sidebar' }).click();
  assert.equal(await page.getByRole('button', { name: 'Expand sidebar' }).getAttribute('aria-expanded'), 'false');
  await page.getByRole('button', { name: 'Minimize panel' }).click();
  const bubble = page.getByRole('button', { name: 'Open Vine panel' });
  assert.equal(await bubble.evaluate(node => node.getRootNode().activeElement === node), true);
  assert.equal(await panel.count(), 0);
  const dock = await bubble.boundingBox();
  await page.mouse.move(dock.x + 15, dock.y + 15);
  await page.mouse.down();
  await page.mouse.move(dock.x + 130, dock.y + 30, { steps: 4 });
  await page.mouse.up();
  assert.equal(await bubble.count(), 1);
  assert.ok((await bubble.boundingBox()).x > dock.x + 80);

  await page.setViewportSize({ width: 240, height: 215 });
  await page.waitForFunction(() => {
    const node = document.querySelector('[data-vine=move]').shadowRoot.querySelector('.bubble');
    const { right, bottom } = node.getBoundingClientRect();
    return right <= 240 && bottom <= 215;
  });
  const fitted = await bubble.boundingBox();
  assert.ok(fitted.x >= 0 && fitted.x + fitted.width <= 240);
  assert.ok(fitted.y >= 0 && fitted.y + fitted.height <= 215);
  await bubble.press('Enter');
  assert.equal(await grip.evaluate(node => node.getRootNode().activeElement === node), true);
  const bounds = await panel.boundingBox();
  assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= 240);
  assert.ok(bounds.y >= 0 && bounds.y + bounds.height <= 215);
});

test('wordmark animation cancels on reversal and on system motion changes', async t => {
  const page = await openVine(t, { reducedMotion: 'no-preference' });
  await page.evaluate(() => { window.ui = VineUI.createVine({ id: 'motion' }); });
  const activeAnimations = () => page.evaluate(() => {
    const root = document.querySelector('[data-vine=motion]').shadowRoot;
    return [...root.querySelectorAll('.letter')].reduce((count, node) => count + node.getAnimations().length, 0);
  });

  await page.evaluate(() => ui.setMinimized(true));
  assert.ok(await activeAnimations() > 0);
  await page.evaluate(() => ui.setMinimized(false));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.waitForFunction(() => document.querySelector('[data-vine=motion]').shadowRoot.querySelector('.chrome').dataset.motion === 'reduced');
  assert.equal(await activeAnimations(), 0);
  assert.equal(await page.getByRole('region', { name: 'Vine', exact: true }).count(), 1);
  assert.equal(await page.getByRole('button', { name: 'Open Vine panel' }).count(), 0);

  await page.evaluate(() => {
    ui.setSidebarCollapsed(true);
    ui.setMinimized(true);
    ui.setMinimized(false);
  });
  assert.equal(await activeAnimations(), 0);
  assert.equal(await page.getByRole('button', { name: 'Expand sidebar' }).count(), 1);
});

test('spatial motion is disabled and large decimal slider values match a native tick', async t => {
  const page = await openVine(t, { reducedMotion: 'no-preference' });
  await page.evaluate(() => {
    window.ui = VineUI.createVine({ reducedMotion: true });
    const group = ui.addTab({ id: 'tools', label: 'Tools' }).addGroup({ id: 'general', label: 'General' });
    group.addToggle({ id: 'enabled', label: 'Enabled' });
    group.addSlider({ id: 'large', label: 'Large offset', min: 1e15, max: 1e15 + 1, step: .125, value: 1e15 + .625 });
    group.addSlider({ id: 'decimal', label: 'Decimal', min: .1, max: .3, step: .1 });
  });
  const track = page.locator('.switch-track');
  assert.equal(await track.evaluate(node => getComputedStyle(node, '::before').transitionDuration), '0s');
  const large = page.getByRole('slider', { name: 'Large offset' });
  assert.equal(await large.inputValue(), '5');
  assert.equal(await large.getAttribute('aria-valuenow'), String(1e15 + .625));
  assert.equal(await large.getAttribute('aria-valuemin'), String(1e15));
  assert.equal(await large.getAttribute('aria-valuemax'), String(1e15 + 1));
  await large.press('ArrowRight');
  assert.equal(await large.inputValue(), '6');
  assert.equal(await page.evaluate(() => ui.getValue('large')), 1e15 + .75);
  const decimal = page.getByRole('slider', { name: 'Decimal', exact: true });
  await decimal.press('End');
  assert.equal(await page.evaluate(() => ui.getValue('decimal')), .3);
  assert.equal(await decimal.getAttribute('aria-valuetext'), '0.3');
});

test('changing palettes immediately gives sidebar text and mark good contrast without panel seams', async t => {
  const page = await openVine(t);
  const palettes = await page.evaluate(() => {
    const ui = VineUI.createVine({ id: 'contrast' });
    const group = ui.addTab({ id: 'active', label: 'Active' }).addGroup({ id: 'fields', label: 'Fields' });
    group.addInput({ id: 'name', label: 'Name' });
    ui.addTab({ id: 'inactive', label: 'Inactive' });
    const root = document.querySelector('[data-vine=contrast]').shadowRoot;
    function luminance(color) {
      const channels = color.match(/\d+(?:\.\d+)?/g).slice(0, 3).map(value => Number(value) / 255);
      return channels.map(channel => channel < .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4)
        .reduce((sum, value, index) => sum + value * [.2126, .7152, .0722][index], 0);
    }
    function inspect() {
      const css = (selector, part) => getComputedStyle(root.querySelector(selector), part);
      const sidebar = css('.sidebar');
      const background = luminance(sidebar.backgroundColor);
      const colors = [css('.grip').color, css('.image-mark', '::after').backgroundColor,
        css('[data-tab=active]').color, css('[data-tab=inactive]').color, css('.fold').color];
      const ratios = colors.map(color => {
        const foreground = luminance(color);
        return (Math.max(foreground, background) + .05) / (Math.min(foreground, background) + .05);
      });
      const widths = [css('.window').borderTopWidth, sidebar.borderInlineEndWidth, css('.field').borderTopWidth];
      return { ratios, widths };
    }
    const dark = inspect();
    ui.setTheme('light');
    return [dark, inspect()];
  });
  for (const palette of palettes) {
    assert.ok(palette.ratios.every(ratio => ratio >= 4.5), JSON.stringify(palette.ratios));
    assert.deepEqual(palette.widths, ['0px', '0px', '0px']);
  }
  const input = page.getByRole('textbox', { name: 'Name' });
  const background = await input.evaluate(node => getComputedStyle(node).backgroundColor);
  await input.focus();
  const focus = await input.evaluate(node => {
    const { backgroundColor, boxShadow, outlineStyle } = getComputedStyle(node);
    return { backgroundColor, boxShadow, outlineStyle };
  });
  assert.notEqual(focus.backgroundColor, background);
  assert.notEqual(focus.boxShadow, 'none');
  assert.equal(focus.outlineStyle, 'none');
  await page.emulateMedia({ forcedColors: 'active' });
  assert.equal(await input.evaluate(node => getComputedStyle(node).outlineStyle), 'solid');
});

test('persistence restores only the requested panel namespace', async t => {
  const page = await openVine(t, { reducedMotion: 'reduce' });
  const result = await page.evaluate(() => {
    function mount(id, persist) {
      const x = id === 'persisted' ? 30 : 510;
      const ui = VineUI.createVine({ id, persist, title: id, x, y: 40, width: 440 });
      ui.addTab({ id: 'first', label: 'First' }).addGroup({ id: 'g', label: 'Preferences' })
        .addToggle({ id: 'enabled', label: 'Enabled' });
      ui.addTab({ id: 'other', label: 'Other' });
      return ui;
    }

    const first = mount('persisted', true);
    first.setValue('enabled', true);
    first.setTheme('light');
    first.selectTab('other');
    first.setSidebarCollapsed(true);
    first.setMinimized(true);
    first.destroy();
    const ephemeral = mount('ephemeral', false);
    ephemeral.setValue('enabled', true);
    ephemeral.destroy();
    window.saved = mount('persisted', true);
    const separate = mount('separate', true);
    const fresh = mount('ephemeral', false);
    return { saved: saved.snapshot(), separate: separate.snapshot(), fresh: fresh.snapshot(), keys: Object.keys(localStorage) };
  });
  assert.equal(result.saved.theme, 'light');
  assert.equal(result.saved.selectedTab, 'other');
  assert.equal(result.saved.values.enabled, true);
  assert.equal(result.separate.values.enabled, false);
  assert.equal(result.fresh.values.enabled, false);
  assert.deepEqual(result.keys, ['vine-ui:v1:persisted']);
  const bubble = page.locator('[data-vine=persisted]').getByRole('button', { name: 'Open Vine panel' });
  await bubble.click();
  assert.equal(await page.locator('[data-vine=persisted]').getByRole('button', { name: 'Expand sidebar' }).count(), 1);
});

test('the native demo runs from one offline file and accepts safe host data', async t => {
  const page = await openPage(t, { reducedMotion: 'reduce' });
  const errors = [];
  const external = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => { if (/^https?:/.test(request.url())) external.push(request.url()); });
  await page.addInitScript(() => {
    window.hostMessages = [];
    window.vineNative = json => hostMessages.push(json);
  });
  await page.goto(offlineDemo);
  await page.getByRole('switch', { name: 'Live updates' }).click();
  const result = await page.evaluate(() => {
    const message = { v: 1, type: 'set', id: 'status', value: '</script><img onerror="alert(1)"> 🪴' };
    return { receive: vineConnection.receive(JSON.stringify(message)), sent: hostMessages.map(JSON.parse) };
  });
  assert.deepEqual(result.receive, { ok: true });
  assert.deepEqual(result.sent, [{ v: 1, type: 'change', id: 'enabled', value: true }]);
  assert.equal(await page.locator('[data-control=status] output').textContent(), '</script><img onerror="alert(1)"> 🪴');
  assert.equal(await page.locator('.vine-host img').count(), 0);
  assert.deepEqual(errors, []);
  assert.deepEqual(external, []);
});
