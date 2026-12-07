import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const bundle = fileURLToPath(new URL('../dist/vine-ui.global.js', import.meta.url));
let browser;

before(async () => {
  browser = await chromium.launch({ executablePath: process.env.VINE_CHROME_EXECUTABLE || undefined });
});
after(async () => { await browser?.close(); });

async function openPage(t) {
  const page = await browser.newPage({ viewport: { width: 900, height: 640 } });
  t.after(() => page.close());
  await page.setContent('<!doctype html><main style="width: 300px"></main>');
  await page.addScriptTag({ path: bundle });
  return page;
}

test('component exports load without a browser and enforce their option types', async () => {
  const { createActionRow, createCodeBlock, createSearchList } = await import('../dist/index.js');
  assert.throws(() => createActionRow({ label: 'Apply' }), /document is required/);
  assert.throws(() => createCodeBlock({ document: {}, code: '' }), /document is required/);
  assert.throws(() => createSearchList(null), /must be an object/);

  const tsc = fileURLToPath(new URL('../../../node_modules/typescript/bin/tsc', import.meta.url));
  const fixture = fileURLToPath(new URL('./components-usage.ts', import.meta.url));
  const result = spawnSync(process.execPath, [tsc, '--strict', '--noEmit', '--module', 'nodenext', fixture], { encoding: 'utf8' });
  if (result.error) throw result.error;
  assert.equal(result.status, 0, `${result.stdout}${result.stderr}`);
});

test('components can be built for and styled inside a different document', async t => {
  const page = await openPage(t);
  const supported = await page.evaluate(() => {
    const frame = document.createElement('iframe');
    frame.title = 'Component frame';
    document.body.append(frame);
    const doc = frame.contentDocument;
    window.frameActions = [];
    const action = VineUI.createActionRow({ document: doc, label: 'Frame action', variant: 'primary',
      onAction: event => frameActions.push(event instanceof doc.defaultView.MouseEvent) });
    doc.body.append(action.element);
    const ownersMatch = action.element.ownerDocument === doc;
    const svgDocument = new DOMParser().parseFromString('<svg/>', 'image/svg+xml');
    try {
      VineUI.createCodeBlock({ document: svgDocument, code: '' });
      return false;
    } catch (error) {
      return ownersMatch && error instanceof TypeError;
    }
  });
  assert.equal(supported, true);
  const action = page.frameLocator('iframe').getByRole('button', { name: 'Frame action' });
  await action.click();
  assert.deepEqual(await page.evaluate(() => frameActions), [true]);
  assert.equal(await action.evaluate(node => getComputedStyle(node).justifyContent), 'center');
});

test('code blocks preserve source text and copy the correct instance in a Vine tab', async t => {
  const page = await openPage(t);
  const source = '  <img src=x>\n\n\t' + 'long'.repeat(45);
  await page.evaluate(source => {
    window.writes = [];
    window.copied = [];
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async value => writes.push(value) } });
    const ui = window.panel = VineUI.createVine({ x: 350, y: 20, width: 420, height: 300 });
    const tab = ui.addTab({ id: 'code', label: 'Code' });
    window.inPanel = VineUI.createCodeBlock({ code: source, filename: 'example.js', onCopy: value => copied.push(value) });
    window.standalone = VineUI.createCodeBlock({ code: 'separate', filename: 'other.js' });
    tab.addContent(inPanel.element);
    ui.on('destroy', inPanel.destroy);
    document.querySelector('main').append(standalone.element);
  }, source);
  const listing = page.getByRole('region', { name: 'example.js listing' });
  assert.equal(await listing.locator('code').textContent(), source);
  assert.equal(await listing.locator('img').count(), 0);
  assert.equal(await listing.locator('[aria-hidden=true]').textContent(), '1\n2\n3');
  assert.equal(await listing.evaluate(node => node.scrollWidth > node.clientWidth), true);
  await page.getByRole('button', { name: 'Copy example.js' }).press('Enter');
  assert.equal(await page.getByRole('status').filter({ hasText: 'Copied' }).count(), 1);
  assert.deepEqual(await page.evaluate(() => [writes, copied]), [[source], [source]]);

  await page.evaluate(() => inPanel.setCode('next\n'));
  assert.equal(await listing.locator('code').textContent(), 'next\n');
  assert.equal(await listing.locator('[aria-hidden=true]').textContent(), '1\n2');
  await page.getByRole('button', { name: 'Copy other.js' }).click();
  assert.deepEqual(await page.evaluate(() => [writes, copied]), [[source, 'separate'], [source]]);
  await page.evaluate(() => panel.destroy());
  await assert.rejects(page.evaluate(() => inPanel.setCode('orphan')), /has been destroyed/);
  assert.equal(await page.getByRole('button', { name: 'Copy other.js' }).count(), 1);
});

test('copy handles denied clipboard access, fallback failure, and disposal during a pending write', async t => {
  const page = await openPage(t);
  await page.evaluate(() => {
    Object.defineProperty(window, 'CommandEvent', { value: undefined });
    Object.defineProperty(navigator, 'clipboard', { value: {
      writeText: () => Promise.reject(new Error('Blocked')),
    } });
    window.copies = [];
    window.legacy = [];
    document.execCommand = command => {
      const field = document.querySelector('.vine-component-copy-field');
      legacy.push([command, field.value, field.selectionStart, field.selectionEnd]);
      return true;
    };
    window.block = VineUI.createCodeBlock({ code: '  copy me ', onCopy: value => copies.push(value) });
    document.querySelector('main').append(block.element);
  });
  const copy = page.getByRole('button', { name: 'Copy Code', exact: true });
  await copy.click();
  await page.getByRole('status').filter({ hasText: 'Copied' }).waitFor();
  assert.deepEqual(await page.evaluate(() => [legacy, copies]), [[['copy', '  copy me ', 0, 10]], ['  copy me ']]);
  assert.equal(await copy.evaluate(node => document.activeElement === node), true);
  assert.equal(await page.locator('textarea').count(), 0);

  await page.evaluate(() => { document.execCommand = () => false; });
  await copy.click();
  await page.getByRole('status').filter({ hasText: 'Copy failed' }).waitFor();
  assert.deepEqual(await page.evaluate(() => copies), ['  copy me ']);
  await page.evaluate(() => {
    navigator.clipboard.writeText = () => new Promise(resolve => { window.resolveWrite = resolve; });
  });
  await copy.click();
  await page.evaluate(async () => {
    block.destroy();
    block.destroy();
    resolveWrite();
    await Promise.resolve();
  });
  assert.deepEqual(await page.evaluate(() => copies), ['  copy me ']);
  assert.equal(await page.locator('figure').count(), 0);
});

test('search filters literal result text and maintains keyboard focus across item updates', async t => {
  const page = await openPage(t);
  await page.evaluate(() => {
    window.selected = [];
    window.search = VineUI.createSearchList({ label: 'Commands', items: [
      { id: 'jump', label: 'Jump' },
      { id: 'stop', label: 'Stop', description: 'Pause playback' },
      { id: 'plain-text', label: '<em>Reset</em>' },
    ], onSelect: item => selected.push(item.id) });
    window.otherSearch = VineUI.createSearchList({ label: 'Other', items: [{ id: 'jump', label: 'Other Jump' }],
      onSelect: item => { selected.push(item.id); otherSearch.destroy(); } });
    document.querySelector('main').append(search.element, otherSearch.element);
  });
  const search = page.getByRole('searchbox', { name: 'Commands', exact: true });
  const results = page.getByRole('list', { name: 'Commands results' });
  assert.equal(await results.getByRole('button', { name: '<em>Reset</em>', exact: true }).count(), 1);
  assert.equal(await results.locator('em').count(), 0);
  await search.fill('pLaYbAcK');
  assert.equal(await results.getByRole('button').count(), 1);
  await search.press('ArrowDown');
  const stop = results.getByRole('button', { name: 'Stop', exact: true });
  assert.equal(await stop.evaluate(node => document.activeElement === node), true);
  await assert.rejects(page.evaluate(() => search.setItems([
    { id: 'stop', label: 'Stop' }, { id: 'stop', label: 'Duplicate' },
  ])), /Duplicate search item id/);
  await page.evaluate(() => search.setItems([{ id: 'stop', label: 'Pause', description: 'Playback' }]));
  const pause = results.getByRole('button', { name: 'Pause', exact: true });
  assert.equal(await pause.evaluate(node => document.activeElement === node), true);
  await page.keyboard.press('Enter');
  assert.equal(await search.inputValue(), 'Pause');
  assert.deepEqual(await page.evaluate(() => selected), ['stop']);
  await search.fill('none');
  assert.equal(await page.getByRole('status').filter({ hasText: 'No results' }).count(), 1);
  assert.equal(await results.count(), 0);
  await page.getByRole('button', { name: 'Clear search' }).click();
  assert.equal(await search.inputValue(), '');
  assert.equal(await search.evaluate(node => document.activeElement === node), true);
  await search.press('ArrowUp');
  assert.equal(await pause.evaluate(node => document.activeElement === node), true);
  await page.keyboard.press('ArrowUp');
  assert.equal(await search.evaluate(node => document.activeElement === node), true);
  await page.getByRole('searchbox', { name: 'Other' }).press('Enter');
  assert.deepEqual(await page.evaluate(() => selected), ['stop', 'jump']);
  assert.equal(await page.getByRole('searchbox', { name: 'Other' }).count(), 0);
});

test('row and primary actions are borderless native buttons with keyboard activation', async t => {
  const page = await openPage(t);
  await page.evaluate(() => {
    window.actions = [];
    const form = document.createElement('form');
    form.addEventListener('submit', event => { event.preventDefault(); actions.push('submit'); });
    window.row = VineUI.createActionRow({ label: 'Skins', description: 'Manage your inventory',
      onAction: event => actions.push(event.type) });
    window.primary = VineUI.createActionRow({ label: 'Spawn', variant: 'primary', onAction: () => actions.push('spawn') });
    form.append(row.element, primary.element);
    document.querySelector('main').append(form);
  });
  const row = page.getByRole('button', { name: 'Open Skins', exact: true });
  const primary = page.getByRole('button', { name: 'Spawn', exact: true });
  assert.equal(await row.locator('svg').count(), 2);
  assert.deepEqual(await primary.evaluate(node => {
    const style = getComputedStyle(node);
    return [style.borderTopWidth, style.backgroundColor, style.justifyContent, node.offsetWidth];
  }), ['0px', 'rgb(240, 240, 240)', 'center', 300]);
  await row.press('Enter');
  await primary.press('Space');
  assert.equal(await primary.evaluate(node => getComputedStyle(node).boxShadow !== 'none'), true);
  await page.evaluate(() => {
    const button = row.element.querySelector('button');
    row.destroy();
    button.click();
  });
  assert.deepEqual(await page.evaluate(() => actions), ['click', 'spawn']);
});

test('search stops processing when focus or blur destroys the component', async t => {
  const page = await openPage(t);
  await page.clock.install();
  const results = await page.evaluate(() => {
    window.searchStatuses = [];
    window.searchSelections = [];
    function mountSearch() {
      const search = VineUI.createSearchList({
        items: [{ id: 'rock', label: 'Rock' }],
        onSelect: item => searchSelections.push(item.id),
      });
      document.querySelector('main').append(search.element);
      searchStatuses.push(search.element.querySelector('[role=status]'));
      const input = search.element.querySelector('input');
      const row = search.element.querySelector('li button');
      row.focus();
      return { search, input, row };
    }

    const selection = mountSearch();
    selection.input.addEventListener('focus', selection.search.destroy, { once: true });
    selection.row.click();
    const selectionStopped = !selection.search.element.isConnected &&
      selection.search.element.querySelector('li button') === selection.row;

    const blur = mountSearch();
    blur.row.addEventListener('blur', blur.search.destroy, { once: true });
    blur.search.setItems([{ id: 'new', label: 'New row' }]);

    const restored = mountSearch();
    restored.search.element.addEventListener('focusin', restored.search.destroy, { once: true });
    restored.search.setItems([{ id: 'rock', label: 'Updated rock' }]);

    return [selectionStopped, !blur.search.element.isConnected, !restored.search.element.isConnected];
  });
  assert.deepEqual(results, [true, true, true]);
  await page.clock.runFor(250);
  assert.deepEqual(await page.evaluate(() => searchSelections), []);
  assert.deepEqual(await page.evaluate(() => searchStatuses.map(status => status.textContent)), ['', '', '']);
});

test('search rejects multiline labels without changing existing results or focus', async t => {
  const page = await openPage(t);
  await assert.rejects(page.evaluate(() => VineUI.createSearchList({
    items: [{ id: 'invalid', label: 'Rock\nSalt' }],
  })), /Search item label must be single-line text/);
  await page.evaluate(() => {
    window.search = VineUI.createSearchList({ items: [
      { id: 'rock', label: 'Rock' },
      { id: 'sand', label: 'Sand' },
    ] });
    document.querySelector('main').append(search.element);
  });
  const input = page.getByRole('searchbox', { name: 'Search' });
  await input.fill('Rock');
  await input.press('ArrowDown');
  const result = page.getByRole('button', { name: 'Rock', exact: true });
  await assert.rejects(page.evaluate(() => search.setItems([
    { id: 'replacement', label: 'Replacement' },
    { id: 'invalid', label: 'Rock\r\nSalt' },
  ])), /Search item label must be single-line text/);
  assert.equal(await input.inputValue(), 'Rock');
  assert.equal(await result.evaluate(node => document.activeElement === node), true);
  assert.equal(await page.getByRole('list').getByRole('button').count(), 1);
});
