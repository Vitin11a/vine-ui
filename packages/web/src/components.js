import stylesheet from './components.css';
import { button, element, icon, requireId, requireRecord, requireText, tabIcons } from './dom.js';

let nextComponentId = 0;

function componentDocument(options) {
  requireRecord(options, 'Component options');
  const doc = options.document === undefined ? globalThis.document : options.document;
  const DocumentClass = doc?.defaultView?.Document ?? globalThis.Document;
  if (!DocumentClass || !(doc instanceof DocumentClass) || doc.contentType !== 'text/html') {
    throw new TypeError('An HTML document is required to create a Vine component');
  }
  return doc;
}

function component(doc, tag, name) {
  const root = element(doc, tag, `vine-component vine-component-${name}`);
  const styles = element(doc, 'style', '', stylesheet);
  root.append(styles);
  const Controller = doc.defaultView?.AbortController ?? globalThis.AbortController;
  const controller = new Controller();
  const { signal } = controller;
  return {
    root,
    signal,
    assertLive() {
      if (signal.aborted) throw new Error('Vine component has been destroyed');
    },
    destroy() {
      if (signal.aborted) return;
      controller.abort();
      root.remove();
    },
  };
}

function requireOptionalText(value, name, allowEmpty = false) {
  if (value !== undefined) requireText(value, name, allowEmpty);
}

function requireCallback(value, name) {
  if (value !== undefined && typeof value !== 'function') throw new TypeError(`${name} must be a function`);
}

function componentId(doc) {
  let id;
  do id = `vine-component-${++nextComponentId}`;
  while (doc.getElementById(id));
  return id;
}

function appendText(doc, control, label, description) {
  const copy = element(doc, 'span', 'vine-component-text');
  const title = element(doc, 'span', '', label);
  title.id = componentId(doc);
  control.setAttribute('aria-labelledby', title.id);
  copy.append(title);
  if (description) {
    const detail = element(doc, 'span', 'vine-component-detail', description);
    detail.id = componentId(doc);
    control.setAttribute('aria-describedby', detail.id);
    copy.append(detail);
  }
  control.append(copy);
  return title;
}

function legacyCopy(doc, root, value) {
  if (!root.isConnected || typeof doc.execCommand !== 'function') return false;
  const previousFocus = root.getRootNode().activeElement;
  const field = element(doc, 'textarea', 'vine-component-copy-field');
  field.readOnly = true;
  field.tabIndex = -1;
  field.value = value;
  root.append(field);
  try {
    field.select();
    return doc.execCommand('copy');
  } catch {
    return false;
  } finally {
    field.remove();
    previousFocus?.focus({ preventScroll: true });
  }
}

// Adapted from Beautiful UI Code Block (MIT): https://www.beautifului.dev/r/code-block.json
export function createCodeBlock(options) {
  const doc = componentDocument(options);
  const { code, filename, label, onCopy } = options;
  requireText(code, 'Code', true);
  requireOptionalText(filename, 'Filename');
  requireOptionalText(label, 'Code block label');
  requireCallback(onCopy, 'onCopy');
  const name = label ?? filename ?? 'Code';
  const { root, signal, assertLive, destroy } = component(doc, 'figure', 'code');
  const caption = element(doc, 'figcaption', 'vine-component-code-header');
  const heading = element(doc, 'span', 'vine-component-filename', filename ?? name);
  const status = element(doc, 'span', 'vine-component-copy-status');
  status.setAttribute('role', 'status');
  const copy = button(doc, 'vine-component-button vine-component-copy', `Copy ${name}`);
  copy.textContent = 'Copy';
  caption.append(heading, status, copy);

  const body = element(doc, 'div', 'vine-component-code-body');
  body.tabIndex = 0;
  body.setAttribute('role', 'region');
  body.setAttribute('aria-label', `${name} listing`);
  const gutter = element(doc, 'span', 'vine-component-gutter');
  gutter.setAttribute('aria-hidden', 'true');
  const pre = element(doc, 'pre');
  const source = element(doc, 'code');
  pre.append(source);
  body.append(gutter, pre);
  root.prepend(caption);
  root.append(body);

  let text;
  let attempt = 0;
  let timer;
  let lastMessage = '';
  function resetFeedback() {
    clearTimeout(timer);
    status.textContent = '';
  }
  function setCode(value) {
    assertLive();
    requireText(value, 'Code', true);
    attempt += 1;
    resetFeedback();
    text = value;
    source.textContent = value;
    gutter.textContent = value.split(/\r\n|\r|\n/).map((_, index) => index + 1).join('\n');
  }
  async function copyCode() {
    const value = text;
    const current = ++attempt;
    let copied = true;
    try {
      await doc.defaultView.navigator.clipboard.writeText(value);
    } catch {
      if (signal.aborted || current !== attempt) return;
      copied = legacyCopy(doc, root, value);
    }
    if (signal.aborted || current !== attempt) return;
    resetFeedback();
    const message = copied ? 'Copied' : 'Copy failed';
    lastMessage = lastMessage === message ? `${message}\u00a0` : message;
    status.textContent = lastMessage;
    timer = setTimeout(resetFeedback, 2000);
    if (copied) onCopy?.(value);
  }
  const win = doc.defaultView;
  if (win?.CommandEvent && 'commandForElement' in win.HTMLButtonElement.prototype) {
    source.id = componentId(doc);
    copy.setAttribute('command', '--copy');
    copy.setAttribute('commandfor', source.id);
    source.addEventListener('command', event => {
      if (event.command === '--copy' && event.source === copy) void copyCode();
    }, { signal });
  } else {
    copy.addEventListener('click', () => void copyCode(), { signal });
  }
  signal.addEventListener('abort', resetFeedback, { once: true });
  setCode(code);
  return Object.freeze({ element: root, setCode, destroy });
}

function searchItems(value) {
  if (!Array.isArray(value)) throw new TypeError('Search items must be an array');
  const seen = new Set();
  return Array.from(value, item => {
    requireRecord(item, 'Search item');
    const { id, label, description } = item;
    requireId(id, 'Search item id');
    requireText(label, 'Search item label');
    if (/[\n\v\f\r\u0085\u2028\u2029]/u.test(label)) {
      throw new TypeError('Search item label must be single-line text');
    }
    requireOptionalText(description, 'Search item description', true);
    if (seen.has(id)) throw new TypeError(`Duplicate search item id: ${id}`);
    seen.add(id);
    return Object.freeze(description === undefined ? { id, label } : { id, label, description });
  });
}

// Adapted from Beautiful UI Search (MIT): https://www.beautifului.dev/r/search.json
export function createSearchList(options) {
  const doc = componentDocument(options);
  const { label = 'Search', placeholder = 'Search…', onSelect } = options;
  requireText(label, 'Search label');
  requireText(placeholder, 'Search placeholder', true);
  requireCallback(onSelect, 'onSelect');
  let items = searchItems(options.items);

  const { root, signal, assertLive, destroy } = component(doc, 'div', 'search');
  const field = element(doc, 'div', 'vine-component-search-field');
  const input = element(doc, 'input', 'vine-component-input');
  input.type = 'search';
  input.id = componentId(doc);
  input.placeholder = placeholder;
  input.autocomplete = 'off';
  input.spellcheck = false;
  const inputLabel = element(doc, 'label', 'vine-component-visually-hidden', label);
  inputLabel.htmlFor = input.id;
  const clear = button(doc, 'vine-component-button vine-component-clear', 'Clear search');
  clear.append(icon(doc, 'close'));
  field.append(icon(doc, 'search'), inputLabel, input, clear);

  const list = element(doc, 'ul', 'vine-component-results');
  list.setAttribute('role', 'list');
  list.setAttribute('aria-label', `${label} results`);
  const status = element(doc, 'p', 'vine-component-search-status');
  status.setAttribute('role', 'status');
  status.setAttribute('aria-atomic', 'true');
  root.append(field, list, status);

  let results = [];
  let rows = [];
  let statusTimer;
  function updateResults() {
    if (signal.aborted) return;
    const query = input.value.trim().toLowerCase();
    const previouslyFocused = rows.find(row => row === root.getRootNode().activeElement)?.dataset.id;
    results = items.filter(item => !query || item.label.toLowerCase().includes(query) ||
      item.description?.toLowerCase().includes(query));
    const fragment = doc.createDocumentFragment();
    rows = results.map((item, index) => {
      const entry = element(doc, 'li');
      const row = button(doc, 'vine-component-button vine-component-result');
      row.dataset.index = String(index);
      row.dataset.id = item.id;
      appendText(doc, row, item.label, item.description);
      entry.append(row);
      fragment.append(entry);
      return row;
    });
    list.replaceChildren(fragment);
    if (signal.aborted) return;
    list.hidden = !results.length;
    if (previouslyFocused !== undefined) {
      (rows.find(row => row.dataset.id === previouslyFocused) ?? input).focus({ preventScroll: true });
      if (signal.aborted) return;
    }
    clear.hidden = input.value === '';
    clearTimeout(statusTimer);
    status.classList.toggle('vine-component-visually-hidden', results.length > 0);
    if (results.length === 0) {
      status.textContent = 'No results';
    } else {
      const count = results.length;
      statusTimer = setTimeout(() => {
        status.textContent = `${count} ${count === 1 ? 'result' : 'results'}`;
      }, 180);
    }
  }
  function choose(index) {
    const item = results[index];
    if (!item) return;
    input.value = item.label;
    input.focus();
    updateResults();
    if (!signal.aborted) onSelect?.(item);
  }
  function clearSearch() {
    input.value = '';
    input.focus();
    updateResults();
  }
  input.addEventListener('input', updateResults, { signal });
  clear.addEventListener('click', clearSearch, { signal });
  list.addEventListener('click', event => {
    const row = event.target.closest?.('button[data-index]');
    if (row && list.contains(row)) choose(Number(row.dataset.index));
  }, { signal });
  root.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.isComposing || event.keyCode === 229 ||
        event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const inField = event.target === input;
    const index = rows.indexOf(event.target);
    if (!inField && index < 0) return;
    if (event.key === 'Escape' && input.value !== '') {
      event.preventDefault();
      event.stopPropagation();
      clearSearch();
    } else if (inField && event.key === 'Enter') {
      event.preventDefault();
      choose(0);
    } else if (rows.length && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
      event.preventDefault();
      if (event.key === 'ArrowDown') rows[Math.min(index + 1, rows.length - 1)].focus();
      else if (inField) rows.at(-1).focus();
      else (rows[index - 1] ?? input).focus();
    }
  }, { signal });
  signal.addEventListener('abort', () => clearTimeout(statusTimer), { once: true });
  updateResults();
  return Object.freeze({
    element: root,
    setItems(value) {
      assertLive();
      items = searchItems(value);
      updateResults();
    },
    destroy,
  });
}

export function createActionRow(options) {
  const doc = componentDocument(options);
  const { label, description, actionLabel = 'Open', variant = 'row', icon: iconName, onAction } = options;
  requireText(label, 'Action label');
  requireOptionalText(description, 'Action description', true);
  requireText(actionLabel, 'Action text');
  requireCallback(onAction, 'onAction');
  if (variant !== 'row' && variant !== 'primary') throw new TypeError('Invalid action variant');
  if (iconName !== undefined && !tabIcons.includes(iconName)) throw new TypeError('Invalid action icon');
  const { root, signal, destroy } = component(doc, 'div', 'action');
  const action = button(doc, `vine-component-button vine-component-action-button vine-component-${variant}`);
  if (variant === 'row') action.append(icon(doc, iconName ?? 'folder'));
  else if (iconName !== undefined) action.append(icon(doc, iconName));

  const title = appendText(doc, action, label, description);
  if (variant === 'row') {
    const trailing = element(doc, 'span', 'vine-component-action-tail', actionLabel);
    trailing.id = componentId(doc);
    trailing.append(icon(doc, 'chevron'));
    action.append(trailing);
    action.setAttribute('aria-labelledby', `${trailing.id} ${title.id}`);
  }
  if (onAction) action.addEventListener('click', event => onAction(event), { signal });
  root.append(action);
  return Object.freeze({ element: root, destroy });
}
