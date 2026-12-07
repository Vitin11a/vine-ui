import defaultMark from '../assets/mod-logo-original.png';
import { element, icon, requireRecord, requireText } from './dom.js';

export function brandingOptions(branding = {}) {
  requireRecord(branding, 'Branding');
  const { name = 'Vine', mark } = branding;
  requireText(name, 'Brand name');
  if ([...name].length > 128) throw new TypeError('Brand name must be at most 128 characters');
  if (mark !== undefined && mark !== null) {
    requireText(mark, 'Brand mark');
    if ([...mark].length > 4) throw new TypeError('Brand mark must be at most four characters');
  }
  return { name, mark, useDefaultMark: mark === undefined && name === 'Vine' };
}

export function buildMark(doc, branding) {
  const mark = element(doc, 'span', 'brand-mark');
  mark.setAttribute('aria-hidden', 'true');
  if (branding.mark) {
    mark.classList.add('text-mark');
    mark.textContent = branding.mark;
  } else {
    mark.append(icon(doc, 'neutral'));
    if (branding.useDefaultMark) {
      mark.classList.add('image-mark');
      mark.style.setProperty('--mark-image', `url("${defaultMark}")`);
    }
  }
  return mark;
}

export function buildLetters(doc, branding) {
  const word = element(doc, 'span', 'wordmark');
  word.setAttribute('aria-hidden', 'true');
  const text = branding.useDefaultMark ? 'ine' : branding.name;
  const segmenter = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;
  const characters = segmenter ? Array.from(segmenter.segment(text), item => item.segment) : [...text];
  for (const [index, character] of characters.entries()) {
    if (index === 16) {
      word.append(doc.createTextNode(characters.slice(index).join('')));
      break;
    }
    word.append(element(doc, 'span', 'letter', character));
  }
  return word;
}

const transform = (x, y, rotation, sx = 1, sy = sx) =>
  `translate3d(${x}px,${y}px,0) rotate(${rotation}deg) scale(${sx},${sy})`;

export function wordmarkMotion(win, mark, word) {
  let running = [];

  function cancel() {
    for (const animation of running) animation.cancel();
    running = [];
  }

  function play(enter, complete) {
    if (typeof mark.animate !== 'function') {
      cancel();
      complete();
      return;
    }
    const letters = [...word.querySelectorAll('.letter')];
    const poses = running.length ? [...letters, mark].map(node => {
      const style = win.getComputedStyle(node);
      return { opacity: Number(style.opacity), transform: style.transform };
    }) : [];
    cancel();

    const markBox = mark.getBoundingClientRect();
    const finish = { opacity: 1, transform: transform(0, 0, 0) };
    const duration = enter ? 440 : 225;
    const stagger = enter ? 35 : 24;
    const animate = (node, frames, delay = 0, time = duration) =>
      node.animate(frames, { duration: time, delay, easing: 'linear', fill: 'both' });

    const batch = letters.map((letter, index) => {
      const rect = letter.getBoundingClientRect();
      const dx = markBox.left + (markBox.width - rect.width) / 2 - rect.left;
      const pocket = { opacity: 0, transform: transform(dx, 2, -22, .08, .25) };
      const stretch = { opacity: 1, transform: transform(dx * .78, 2, -9, 1.3, .65), offset: .16 };
      const hop = { opacity: 1, transform: transform(index * 2 + 3, -9 - index % 4, 8, .87, 1.16), offset: .5 };
      const land = { opacity: 1, transform: transform(-2, 2, -4, 1.12, .8), offset: .7 };
      const fold = { opacity: .87, transform: transform(dx * .42, -6, -12, 1.16, .7), offset: .55 };
      const frames = enter
        ? [poses[index] ?? pocket, stretch, hop, land, finish]
        : [poses[index] ?? finish, fold, pocket];
      return animate(letter, frames, Math.min(index, 7) * stagger);
    });
    const markFrames = [
      poses[letters.length] ?? finish,
      { transform: transform(0, 0, -4, 1.14, .84), offset: .24 },
      { transform: transform(0, 0, 0, .91, 1.1), offset: .53 },
      finish,
    ];
    batch.push(animate(mark, markFrames, 0, duration + Math.min(Math.max(0, letters.length - 1), 7) * stagger));
    running = batch;
    Promise.allSettled(batch.map(animation => animation.finished)).then(() => {
      if (running !== batch) return;
      cancel();
      complete();
    });
  }

  return { play, cancel };
}
