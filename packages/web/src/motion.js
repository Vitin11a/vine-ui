import { element, requireRecord, requireText } from './dom.js';

const activeEffects = new WeakMap();
const reduceQuery = '(prefers-reduced-motion: reduce)';
const noEffect = () => {};

function motionOptions({ duration, reducedMotion = 'system' }, defaultDuration) {
  if (reducedMotion !== 'system' && typeof reducedMotion !== 'boolean') {
    throw new TypeError('reducedMotion must be a boolean or system');
  }
  if (duration !== undefined && !Number.isFinite(duration)) {
    throw new TypeError('duration must be a finite number');
  }
  return { duration: Math.min(1200, Math.max(150, duration ?? defaultDuration)), reducedMotion };
}

function play(target, frames, { duration, reducedMotion }) {
  activeEffects.get(target)?.();
  if (reducedMotion === true || typeof target.animate !== 'function') return noEffect;

  const media = reducedMotion === 'system'
    ? target.ownerDocument.defaultView?.matchMedia?.(reduceQuery) : undefined;
  if (media?.matches) return noEffect;

  const effect = target.animate(frames, { duration, easing: 'ease-out', fill: 'none' });

  function handleMotionChange(event) {
    if (event.matches) cancel();
  }

  function cleanup() {
    media?.removeEventListener?.('change', handleMotionChange);
    effect.removeEventListener('finish', cleanup);
    effect.removeEventListener('cancel', cleanup);
    if (activeEffects.get(target) === cancel) activeEffects.delete(target);
  }

  function cancel() {
    if (activeEffects.get(target) !== cancel) return;
    cleanup();
    effect.cancel();
  }

  activeEffects.set(target, cancel);
  media?.addEventListener?.('change', handleMotionChange);
  effect.addEventListener('finish', cleanup);
  effect.addEventListener('cancel', cleanup);
  return cancel;
}

export function createShine(options) {
  requireRecord(options, 'Shine options');
  const { text, trigger } = options;
  requireText(text, 'Shine text');
  const doc = options.document ?? trigger?.ownerDocument ?? globalThis.document;
  if (typeof doc?.createElement !== 'function') throw new TypeError('Shine needs a document');
  if (trigger !== undefined && trigger?.nodeType !== 1) throw new TypeError('Shine trigger must be an element');
  const config = motionOptions(options, 440);

  const label = element(doc, 'span', 'vine-shine', text);
  Object.assign(label.style, { display: 'inline-block', position: 'relative' });
  const highlight = element(doc, 'span', 'vine-shine-highlight', text);
  highlight.setAttribute('aria-hidden', 'true');
  Object.assign(highlight.style, {
    position: 'absolute',
    inset: '0',
    opacity: '0',
    color: 'var(--vine-shine-color, var(--shine-ink, #fff))',
    textShadow: '0 0 3px var(--tab-text-shadow, #ffffff4d)',
    pointerEvents: 'none',
    userSelect: 'none',
  });
  label.append(highlight);

  const target = trigger ?? label;
  let destroyed = false;

  function replay() {
    if (destroyed) return;
    play(highlight, [{ opacity: 0 }, { opacity: 0.6, offset: 0.35 }, { opacity: 0 }], config);
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    activeEffects.get(highlight)?.();
    target.removeEventListener('pointerenter', replay);
    target.removeEventListener('focus', replay);
    highlight.remove();
  }

  target.addEventListener('pointerenter', replay);
  target.addEventListener('focus', replay);
  return { element: label, replay, destroy };
}

export function animateContent(target, options = {}) {
  if (target?.nodeType !== 1) throw new TypeError('Content animation target must be an element');
  requireRecord(options, 'Content animation options');
  const config = motionOptions(options, 220);
  return { cancel: play(target, [{ opacity: 0.65, translate: '0 6px' }, {}], config) };
}
