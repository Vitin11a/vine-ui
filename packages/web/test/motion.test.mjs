import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { chromium } from 'playwright-core';

const bundle = fileURLToPath(new URL('../dist/vine-ui.global.js', import.meta.url));

async function openPage(t, reducedMotion = 'no-preference') {
  const browser = await chromium.launch({ executablePath: process.env.VINE_CHROME_EXECUTABLE || undefined });
  t.after(() => browser.close());
  const page = await browser.newPage({ reducedMotion });
  await page.addScriptTag({ path: bundle });
  return page;
}

test('Shine overlays readable glyphs and cleans up replay, pointer and focus effects', async t => {
  const page = await openPage(t);
  const result = await page.evaluate(() => {
    const trigger = document.body.appendChild(document.createElement('button'));
    const shine = VineUI.createShine({ text: 'Inspect', trigger, duration: 5000 });
    trigger.append(shine.element);
    const overlay = shine.element.querySelector('[aria-hidden=true]');
    const idle = document.getAnimations().length;

    trigger.focus();
    const focusEffect = overlay.getAnimations()[0];
    shine.replay();
    const replayEffect = overlay.getAnimations()[0];
    trigger.dispatchEvent(new PointerEvent('pointerenter'));
    const pointerEffect = overlay.getAnimations()[0];
    pointerEffect.pause();
    pointerEffect.currentTime = 420;
    const midOpacity = Number(getComputedStyle(overlay).opacity);
    const result = {
      idle,
      focusCanceled: focusEffect.playState === 'idle',
      replayCanceled: replayEffect.playState === 'idle',
      effectCount: overlay.getAnimations().length,
      duration: pointerEffect.effect.getTiming().duration,
      midOpacity,
      labelOpacity: getComputedStyle(shine.element).opacity,
      hasTabStop: shine.element.hasAttribute('tabindex'),
    };
    shine.destroy();
    shine.destroy();
    shine.replay();
    trigger.dispatchEvent(new PointerEvent('pointerenter'));
    trigger.dispatchEvent(new FocusEvent('focus'));
    return { ...result, remaining: document.getAnimations().length, text: trigger.textContent };
  });
  const { midOpacity, ...rest } = result;
  assert.ok(midOpacity > 0.2 && midOpacity <= 0.6);
  assert.deepEqual(rest, {
    idle: 0, focusCanceled: true, replayCanceled: true, effectCount: 1, duration: 1200,
    labelOpacity: '1', hasTabStop: false, remaining: 0, text: 'Inspect',
  });
});

test('system motion preference changes cancel active effects and preserve content visibility', async t => {
  const page = await openPage(t, 'reduce');
  await page.evaluate(() => {
    const shine = VineUI.createShine({ text: 'Inspect' });
    const content = document.body.appendChild(document.createElement('div'));
    content.textContent = 'Ready';
    document.body.append(shine.element);
    window.playEffects = () => {
      shine.replay();
      VineUI.animateContent(content, { duration: 1200 });
      return document.getAnimations().length;
    };
  });
  assert.equal(await page.evaluate(() => playEffects()), 0);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  assert.equal(await page.evaluate(() => playEffects()), 2);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.waitForFunction(() => document.getAnimations().length === 0);
  assert.deepEqual(await page.evaluate(() => [...document.body.children].map(node => getComputedStyle(node).opacity)), ['1', '1']);
  assert.equal(await page.evaluate(() => playEffects()), 0);
});

test('content animation leaves existing styles intact after replacement, cancellation and finish', async t => {
  const page = await openPage(t, 'reduce');
  const result = await page.evaluate(async () => {
    const target = document.body.appendChild(document.createElement('div'));
    Object.assign(target.style, { opacity: '.9', transform: 'rotate(2deg)', translate: '1px 2px' });
    const original = target.getAttribute('style');
    VineUI.animateContent(target, { reducedMotion: true });
    const skipped = target.getAnimations().length;

    const stale = VineUI.animateContent(target, { reducedMotion: false });
    const live = VineUI.animateContent(target, { reducedMotion: false });
    stale.cancel();
    const running = target.getAnimations().length;
    live.cancel();
    const canceled = target.getAnimations().length;

    VineUI.animateContent(target, { reducedMotion: false, duration: 1 });
    const effect = target.getAnimations()[0];
    await effect.finished;
    return {
      skipped, running, canceled, duration: effect.effect.getTiming().duration,
      opacity: getComputedStyle(target).opacity,
      translate: getComputedStyle(target).translate,
      styleUnchanged: original === target.getAttribute('style'),
    };
  });
  assert.deepEqual(result, {
    skipped: 0, running: 1, canceled: 0, duration: 150, opacity: '0.9', translate: '1px 2px', styleUnchanged: true,
  });
});
