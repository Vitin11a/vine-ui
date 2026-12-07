import { isId, isRecord, isText } from './protocol.js';
import { iconPaths } from './icon-paths.js';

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

export const tabIcons = Object.freeze(['grid', 'activity', 'sliders', 'settings', 'info', 'folder']);

export function icon(doc, name) {
  const neutral = name === 'neutral';
  const svg = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', neutral ? '0 0 24 24' : '0 0 256 256');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  svg.setAttribute('fill', neutral ? 'none' : 'currentColor');
  if (neutral) {
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '1.7');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
  }
  const path = doc.createElementNS(svg.namespaceURI, 'path');
  path.setAttribute('d', neutral ? 'm5 5 7 14 7-14' : iconPaths[name]);
  svg.append(path);
  return svg;
}
