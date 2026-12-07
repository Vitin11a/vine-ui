import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { chromium } from 'playwright-core';

const source = fileURLToPath(new URL('../../../examples/mod-menu/', import.meta.url));
const quickstart = new URL('../../../examples/offline/index.html', import.meta.url);
const packaged = new URL('../dist/mod-menu.html', import.meta.url);
const tabs = ['Combat', 'Misc', 'ESP', 'Farm', 'Config'];
const hashes = {
  'index.html': 'b28b7a7372057b2292a7fdb2aa279d1f51b2cde0fda96d8a1130f070292fb969',
  'app.js': '61440828a31fbb3a0f1ce897c6438f98ac256762ebab4fd93fe87286a29d78c8',
  'desktop.js': 'f0d4b4c33f3c5f95b334c9cc1b8556fdf1b07c9b73351e4efb2876b5973130e9',
  'preview-bridge.js': 'c308d2d3ad925b47bfebc505d41a7bc268f7d50b70eefb24edc4dcc71143970b',
  'styles.css': '992388cd853e2b44811514f3bac73081cb0f069eab8a039ecf0e0b602489a807',
  'desktop.css': '072ec2a735b49a9355d13d89ecfa4f2b094d69ead0a3d6565cf98964720214fc',
  'assets/Manrope-200-800.ttf': '3ae11c49db0455a3cc33e37d380f20fdb8c7f8b41dc07625c177e3d87a9d6ae6',
  'assets/IBMPlexMono-400.ttf': '6a3412f058c7d8dfd9170c41e85ade48e5156ecb89356110ca57a0a27734af46',
};
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const pageOptions = { viewport: { width: 1024, height: 740 }, reducedMotion: 'reduce', colorScheme: 'dark' };
const selectTab = (page, name) => page.locator('#nav').getByRole('button', { name, exact: true }).click();
const openBrowser = () => chromium.launch({ executablePath: process.env.VINE_CHROME_EXECUTABLE || undefined });

async function serveBaseline(t) {
  const baseline = resolve(process.env.VINE_MOD_MENU_BASELINE || source);
  const files = new Map(await Promise.all(Object.entries(hashes).map(async ([name, expected]) => {
    const bytes = await readFile(resolve(baseline, name));
    assert.equal(hash(bytes), expected, name);
    const extension = name.slice(name.lastIndexOf('.') + 1);
    const mime = { html: 'text/html', js: 'text/javascript', css: 'text/css', ttf: 'font/ttf' }[extension];
    return [`/${name}`, { bytes, mime }];
  })));
  const server = createServer((request, response) => {
    const file = files.get(request.url);
    if (!file) return response.writeHead(404).end();
    response.writeHead(200, { 'Content-Type': file.mime }).end(file.bytes);
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise(done => server.close(done)));
  return `http://127.0.0.1:${server.address().port}/index.html`;
}

test('the editable renderer matches the Vine.exe source and the two builds are identical', async () => {
  for (const [name, expected] of Object.entries(hashes)) {
    assert.equal(hash(await readFile(resolve(source, name))), expected, name);
  }
  assert.deepEqual(await readFile(quickstart), await readFile(packaged));
});

test('the original renderer and packaged preview render the same five tabs', async t => {
  const baseline = await serveBaseline(t);
  const browser = await openBrowser();
  t.after(() => browser.close());
  const open = async url => {
    const page = await browser.newPage(pageOptions);
    await page.addInitScript(() => {
      window.desktopWindow = { regions() {}, dragging() {}, close() {} };
      localStorage.setItem('nova-preview-color-scheme', 'dark');
    });
    await page.goto(String(url));
    await page.evaluate(() => document.fonts.ready);
    return page;
  };
  const [original, built] = await Promise.all([open(baseline), open(packaged)]);
  for (const name of tabs) {
    await Promise.all([selectTab(original, name), selectTab(built, name)]);
    const [sourcePng, builtPng] = await Promise.all([original, built].map(page =>
      page.locator('#canvas').screenshot({ animations: 'disabled', caret: 'hide', omitBackground: true })));
    assert.equal(hash(builtPng), hash(sourcePng), `${name} panel pixels`);
  }
});

test('the offline quickstart keeps the original controls and window interactions', async t => {
  const browser = await openBrowser();
  t.after(() => browser.close());
  const context = await browser.newContext({ ...pageOptions, offline: true });
  const page = await context.newPage();
  await page.addInitScript(() => {
    window.previewErrors = [];
    document.addEventListener('securitypolicyviolation', event => window.previewErrors.push(event.violatedDirective));
    Object.defineProperty(window, 'Nova', { get() { throw new Error('Preview read a native state binding'); } });
  });
  const errors = [], requests = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => requests.push(request.url()));
  await page.goto(quickstart.href);
  assert.equal(await page.title(), 'Vine');
  assert.deepEqual(await page.locator('#nav button').allTextContents(), tabs);
  assert.equal(await page.locator('#previewHeader strong').textContent(), 'ine');
  assert.equal(await page.locator('#previewHeader #brand-shape image').count(), 1);
  assert.deepEqual(await page.evaluate(async () => {
    await document.fonts.load('400 12px Manrope');
    await document.fonts.load('400 12px "IBM Plex Mono"');
    return [...document.fonts].map(font => [font.family, font.status]);
  }), [['Manrope', 'loaded'], ['IBM Plex Mono', 'loaded']]);

  assert.deepEqual(await page.locator('[data-view=aim] .module-group-title').evaluateAll(nodes =>
    nodes.map(node => node.firstChild.textContent)), ['Defense', 'Attack', 'Utility']);
  await page.getByRole('switch', { name: 'Disable HitKill (PvP)', exact: true }).click();
  assert.equal(await page.getByRole('switch', { name: 'Enable HitKill (PvP)', exact: true }).getAttribute('aria-checked'), 'false');
  await selectTab(page, 'Misc');
  assert.ok(await page.getByRole('button', { name: 'Open NoClip', exact: true }).isVisible());
  await selectTab(page, 'ESP');
  assert.ok(await page.getByRole('button', { name: 'Open ESP', exact: true }).isVisible());
  await selectTab(page, 'Farm');
  const npc = page.locator('#worldSpawnNpc');
  if (await npc.isVisible()) await npc.selectOption({ label: 'Goblin' });
  else {
    await page.locator('#worldNpcPicker').click();
    await page.getByRole('option', { name: 'Goblin' }).click();
  }
  await page.getByLabel('Level', { exact: true }).fill('12');
  await page.getByLabel('Quantity', { exact: true }).fill('3');
  await page.getByRole('button', { name: 'Spawn selected NPC' }).click();
  assert.match(await page.locator('#toast').textContent(), /Local simulation: Goblin · level 12 · quantity 3/);
  await page.getByRole('button', { name: 'Open SkinChanger' }).click();
  assert.match(await page.locator('#toast').textContent(), /SkinChanger opens in the game/);

  await selectTab(page, 'Config');
  const theme = page.locator('#themeToggle');
  await theme.click();
  assert.equal(await page.locator('html').getAttribute('data-nova-theme'), 'light');
  await theme.click();
  assert.equal(await page.locator('html').getAttribute('data-nova-theme'), 'dark');
  await page.getByLabel('Configuration name').fill('Local preview');
  await page.getByRole('button', { name: 'Save configuration' }).click();
  assert.match(await page.locator('#cfgList').textContent(), /Local preview/);

  const canvas = page.locator('#canvas');
  const before = await canvas.boundingBox();
  const grip = await page.locator('#previewHeader').boundingBox();
  await page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2);
  await page.mouse.down();
  await page.mouse.move(grip.x + grip.width / 2 + 48, grip.y + grip.height / 2 + 32, { steps: 8 });
  await page.mouse.up();
  const moved = await canvas.boundingBox();
  assert.equal(moved.x, before.x + 48);
  assert.equal(moved.y, before.y + 32);
  await page.getByRole('button', { name: 'Resize panel with the arrow keys' }).press('ArrowRight');
  assert.equal((await canvas.boundingBox()).width, moved.width + 12);

  await page.getByRole('button', { name: 'Minimize panel' }).click();
  await canvas.waitFor({ state: 'hidden' });
  await page.getByRole('button', { name: 'Open Vine panel' }).click();
  await canvas.waitFor({ state: 'visible' });
  await page.getByRole('button', { name: 'Close Vine' }).click();
  await canvas.waitFor({ state: 'hidden' });
  const reopen = page.getByRole('button', { name: 'Reopen Vine' });
  assert.equal(await page.locator(':focus').textContent(), 'Reopen Vine');
  await reopen.press('Enter');
  await canvas.waitFor({ state: 'visible' });
  assert.equal(await page.locator(':focus').getAttribute('id'), 'desktopClose');

  assert.deepEqual(errors, []);
  assert.deepEqual(await page.evaluate(() => window.previewErrors), []);
  assert.ok(requests.every(url => url === quickstart.href || url.startsWith('data:')));
});

test('the close adapter sends the native host message and a narrow viewport keeps the panel in bounds', async t => {
  const browser = await openBrowser();
  t.after(() => browser.close());
  const host = await browser.newPage(pageOptions);
  await host.addInitScript(() => {
    window.closeMessages = [];
    window.ipc = { postMessage: payload => window.closeMessages.push(JSON.parse(payload)) };
  });
  await host.goto(packaged.href);
  await host.getByRole('button', { name: 'Close Vine' }).click();
  assert.deepEqual(await host.evaluate(() => window.closeMessages), [{ v: 1, type: 'click', id: 'window.close' }]);

  const viewport = { width: 360, height: 640 };
  const phone = await browser.newPage({ ...pageOptions, viewport, isMobile: true, hasTouch: true });
  await phone.goto(quickstart.href);
  const { x, y, width, height } = await phone.locator('#canvas').boundingBox();
  assert.ok(x >= 0 && y >= 0 && x + width <= viewport.width && y + height <= viewport.height);
  await selectTab(phone, 'Farm');
  await phone.getByLabel('Quantity', { exact: true }).scrollIntoViewIfNeeded();
  assert.ok(await phone.getByLabel('Quantity', { exact: true }).isVisible());
  assert.equal(await phone.evaluate(() => document.documentElement.scrollWidth), viewport.width);
});
