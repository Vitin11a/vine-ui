import { isId, isRecord, isText } from './protocol.js';

export function element(doc, tag, className, text) {
  const node = doc.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function button(doc, className, name) {
  const node = element(doc, 'button', className);
  node.type = 'button';
  if (name) labelButton(node, name);
  return node;
}

export function labelButton(node, name) {
  node.setAttribute('aria-label', name);
  node.title = name;
}

export function requireRecord(value, name) {
  if (!isRecord(value)) throw new TypeError(`${name} must be an object`);
}

export function requireId(id, name) {
  if (!isId(id)) throw new TypeError(`${name} must match [A-Za-z0-9_.:-] (1–128 characters)`);
}

export function requireText(value, name, allowEmpty = false) {
  if (!isText(value) || (!allowEmpty && value.trim() === '')) {
    throw new TypeError(`${name} must be ${allowEmpty ? 'valid Unicode text' : 'nonempty Unicode text'}`);
  }
}

// Constant Lucide geometry. Public options can select a name only.
const paths = Object.freeze({
  grid: ['M3 3h7v7H3z', 'M14 3h7v7h-7z', 'M14 14h7v7h-7z', 'M3 14h7v7H3z'],
  activity: ['M22 12h-4l-3 9L9 3l-3 9H2'],
  sliders: ['M10 5H3m9 14H3M14 3v4m2 10v4m5-9h-9m9 7h-5m5-14h-7m-6 5v4m0-2H3'],
  settings: [
    'M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915',
    'M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  ],
  info: ['M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z', 'M12 16v-4m0-4h.01'],
  folder: ['M20 20H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h4l2 2h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2Z'],
  sun: ['M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z', 'M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41'],
  moon: ['M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401'],
  minimize: ['M5 12h14'],
  chevron: ['m9 18 6-6-6-6'],
  neutral: ['m5 5 7 14 7-14'],
});

export const tabIcons = Object.freeze(['grid', 'activity', 'sliders', 'settings', 'info', 'folder']);

export function icon(doc, name) {
  const svg = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.7');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  for (const data of paths[name]) {
    const path = doc.createElementNS(svg.namespaceURI, 'path');
    path.setAttribute('d', data);
    svg.append(path);
  }
  return svg;
}
