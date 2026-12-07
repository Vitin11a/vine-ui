import stylesheet from './style.css';
import selectStylesheet from './select.css';
import manrope from '../assets/Manrope-200-800.ttf';
import plexMono from '../assets/IBMPlexMono-400.ttf';
import { brandingOptions, buildLetters, buildMark, wordmarkMotion } from './branding.js';
import { buildControl } from './controls.js';
import { button, element, icon, labelButton, requireId, requireRecord, requireText, tabIcons } from './dom.js';
import { initialLayout, installGeometry } from './geometry.js';
import { hasKeys, isId, isRecord, isTheme } from './protocol.js';

export { connectHost, encodeMessage, parseMessage } from './protocol.js';
export { tabIcons } from './dom.js';
export { createCodeBlock, createSearchList, createActionRow } from './components.js';
export { createShine, animateContent } from './motion.js';

export const themeTokens = Object.freeze({
  paper: '--vine-paper', sidebar: '--vine-sidebar', surface: '--vine-surface', hover: '--vine-hover',
  text: '--vine-text', muted: '--vine-muted', border: '--vine-border', accent: '--vine-accent',
  switchOn: '--vine-switch-on', switchOff: '--vine-switch-off', radius: '--vine-radius',
});

function applyTokens(win, host, tokens) {
  if (tokens === undefined) return;
  requireRecord(tokens, 'Theme tokens');
  for (const [key, value] of Object.entries(tokens)) {
    if (!Object.hasOwn(themeTokens, key)) throw new TypeError(`Unknown theme token "${key}"`);
    const property = key === 'radius' ? 'border-radius' : 'color';
    if (typeof value !== 'string' || !win.CSS.supports(property, value)) {
      throw new TypeError(`Invalid CSS ${property} value for theme token "${key}"`);
    }
    host.style.setProperty(themeTokens[key], value);
  }
}

function registerFonts(win, doc, chrome, prefix) {
  const faces = [];
  if (typeof win.FontFace === 'function' && doc.fonts) {
    for (const [property, name, data, weight] of [
      ['--vine-font', 'Manrope', manrope, '200 800'], ['--vine-mono', 'PlexMono', plexMono, '400'],
    ]) {
      try {
        const family = `${prefix}-${name}`;
        const face = new win.FontFace(family, `url("${data}")`, { weight, display: 'swap' });
        doc.fonts.add(face);
        faces.push(face);
        chrome.style.setProperty(property, family);
      } catch {
        // Embedded font loading can be restricted by the site's content-security policy.
      }
    }
  }
  return () => { for (const face of faces) doc.fonts.delete(face); };
}

function getStorage(win, id, persist) {
  if (!persist) return {};
  const key = `vine-ui:v1:${id}`;
  let storage;
  try { storage = win.localStorage; } catch { return {}; }
  let saved;
  try {
    const data = JSON.parse(storage.getItem(key));
    if (data?.snapshot?.version === 1) saved = data;
  } catch {
    // An invalid saved record leaves the declared defaults intact.
  }
  return {
    saved,
    write(data) {
      try { storage.setItem(key, JSON.stringify(data)); } catch { /* Storage can be disabled or full. */ }
    },
  };
}

export function createVine(options = {}) {
  requireRecord(options, 'Vine options');
  const branding = brandingOptions(options.branding);
  const {
    target = globalThis.document?.body, id, title = branding.name,
    theme: initialTheme = 'dark', persist = false, reducedMotion = 'system', onClose,
  } = options;
  const doc = target?.ownerDocument;
  const win = doc?.defaultView;
  if (!win || (!(target instanceof win.HTMLElement) && !(target instanceof win.ShadowRoot))) {
    throw new TypeError('Vine needs an HTML element or a ShadowRoot target');
  }
  if (id !== undefined || persist === true) requireId(id, 'Panel id');
  requireText(title, 'Panel title');
  if (!isTheme(initialTheme)) throw new TypeError('Theme must be dark or light');
  if (typeof persist !== 'boolean') throw new TypeError('persist must be a boolean');
  if (onClose !== undefined && typeof onClose !== 'function') throw new TypeError('onClose must be a function');
  if (reducedMotion !== 'system' && typeof reducedMotion !== 'boolean') {
    throw new TypeError('reducedMotion must be a boolean or system');
  }

  const storage = getStorage(win, id, persist);
  const saved = storage.saved;
  const layout = initialLayout(options, saved?.layout);
  let theme = isTheme(saved?.snapshot.theme) ? saved.snapshot.theme : initialTheme;
  let selectedTab = null;
  let wantedTab = isId(saved?.snapshot.selectedTab) ? saved.snapshot.selectedTab : null;
  let pendingValues = new Map(isRecord(saved?.snapshot.values) ? Object.entries(saved.snapshot.values) : []);
  let minimized = saved?.minimized === true;
  let collapsed = saved?.collapsed === true;
  let destroyed = false;
  let closing = false;
  let transition = 0;
  let dispatching = false;
  let nodeCount = 0;
  const queue = [];
  const tabs = new Map();
  const controls = new Map();
  const listeners = { change: new Set(), click: new Set(), destroy: new Set() };
  const abort = new win.AbortController();
  const listen = (node, type, handler, capture = false) =>
    node.addEventListener(type, handler, { signal: abort.signal, capture });

  const entropy = win.crypto.getRandomValues(new Uint8Array(16));
  const prefix = `vine-${Array.from(entropy, byte => byte.toString(16).padStart(2, '0')).join('')}`;
  const domId = () => `${prefix}-${++nodeCount}`;
  const host = element(doc, 'div', 'vine-host');
  if (id !== undefined) host.dataset.vine = id;
  applyTokens(win, host, options.tokens);
  const root = host.attachShadow({ mode: 'open' });
  const style = element(doc, 'style', '', stylesheet + '\n' + selectStylesheet);
  const chrome = element(doc, 'div', 'chrome');
  const panel = element(doc, 'section', 'window');
  const header = element(doc, 'header', 'header');
  const heading = element(doc, 'h2', 'title', title);
  heading.id = domId();
  panel.setAttribute('aria-labelledby', heading.id);
  const sidebar = element(doc, 'div', 'sidebar');
  const grip = button(doc, 'grip', `Move ${branding.name} panel. Use arrow keys to adjust position.`);
  const mark = buildMark(doc, branding);
  const letters = buildLetters(doc, branding);
  grip.append(mark, letters);
  const nav = element(doc, 'div', 'tab-list');
  nav.setAttribute('role', 'tablist');
  nav.setAttribute('aria-label', 'Sections');
  nav.setAttribute('aria-orientation', 'vertical');
  const sidebarActions = element(doc, 'div', 'sidebar-actions');
  const fold = button(doc, 'icon-action fold');
  fold.append(icon(doc, 'chevron'));
  const hide = button(doc, 'icon-action minimize', 'Minimize panel');
  hide.append(icon(doc, 'minimize'));
  const close = button(doc, 'icon-action close', 'Close panel');
  close.append(icon(doc, 'close'));
  sidebarActions.append(fold, hide, close);
  sidebar.append(grip, nav, sidebarActions);
  const themeButton = button(doc, 'icon-action theme');
  header.append(heading, themeButton);
  const content = element(doc, 'div', 'content');
  const resize = button(doc, 'resize', 'Resize panel. Use arrow keys to adjust size.');
  panel.append(sidebar, header, content, resize);
  const bubble = button(doc, 'bubble', `Open ${branding.name} panel`);
  bubble.append(buildMark(doc, branding));
  const insets = element(doc, 'div', 'insets');
  insets.setAttribute('aria-hidden', 'true');
  const status = element(doc, 'div', 'visually-hidden');
  status.setAttribute('role', 'status');
  chrome.append(panel, bubble, insets, status);
  root.append(style, chrome);

  const media = typeof win.matchMedia === 'function' ? win.matchMedia('(prefers-reduced-motion: reduce)') : undefined;
  const motion = wordmarkMotion(win, mark, letters);
  const prefersReduced = () => reducedMotion === 'system' ? media?.matches === true : reducedMotion;

  function assertLive() {
    if (destroyed) throw new Error('Vine panel was destroyed');
  }

  function snapshot() {
    assertLive();
    const values = Object.fromEntries([...controls].filter(([, control]) => control.accepts)
      .map(([id, control]) => [id, control.value]));
    return { version: 1, theme, selectedTab, values };
  }

  function save() {
    if (!storage.write || destroyed) return;
    const current = snapshot();
    current.selectedTab = wantedTab ?? selectedTab;
    current.values = Object.fromEntries([...pendingValues, ...Object.entries(current.values)]);
    storage.write({ snapshot: current, minimized, collapsed, layout });
  }

  function report(error) {
    if (typeof win.reportError === 'function') win.reportError(error);
    else win.console.error(error);
  }

  function callListener(listener, ...args) {
    try { listener?.(...args); } catch (error) { report(error); }
  }

  function publish(event, callback) {
    if (destroyed) return;
    queue.push({ event: Object.freeze(event), callback });
    if (dispatching) return;
    dispatching = true;
    try {
      while (queue.length && !destroyed) {
        const next = queue.shift();
        const subscribers = listeners[next.event.type];
        for (const listener of [...subscribers]) {
          if (destroyed) break;
          if (subscribers.has(listener)) callListener(listener, next.event);
        }
        if (!destroyed) callListener(next.callback, next.event);
      }
    } finally {
      dispatching = false;
    }
  }

  function paintTheme() {
    chrome.dataset.theme = theme;
    const light = theme === 'light';
    labelButton(themeButton, `Switch to ${light ? 'dark' : 'light'} theme`);
    themeButton.replaceChildren(icon(doc, light ? 'moon' : 'sun'));
  }

  function setTheme(next) {
    assertLive();
    if (!isTheme(next)) throw new TypeError('Theme must be dark or light');
    if (theme === next) return;
    theme = next;
    paintTheme();
    save();
  }

  function applyChrome() {
    const focus = root.activeElement;
    const focusBubble = minimized && !panel.hidden && panel.contains(focus);
    const focusPanel = !minimized && !bubble.hidden && bubble === focus;
    panel.dataset.collapsed = String(collapsed);
    panel.hidden = minimized;
    bubble.hidden = !minimized;
    labelButton(fold, collapsed ? 'Expand sidebar' : 'Collapse sidebar');
    fold.setAttribute('aria-expanded', String(!collapsed));
    if (focusBubble) bubble.focus({ preventScroll: true });
    if (focusPanel) grip.focus({ preventScroll: true });
  }

  let pendingChrome = false;
  function syncChrome(animate) {
    const request = ++transition;
    const reversed = pendingChrome;
    const wasShowing = !panel.hidden && panel.dataset.collapsed !== 'true';
    const willShow = !minimized && !collapsed;
    const useMotion = animate && !prefersReduced();
    chrome.dataset.motion = prefersReduced() ? 'reduced' : 'full';
    const settle = () => {
      if (destroyed || request !== transition) return;
      pendingChrome = false;
      geometry.refresh();
      applyChrome();
    };
    if (useMotion && wasShowing && !willShow) {
      pendingChrome = true;
      motion.play(false, settle);
    } else {
      settle();
      if (useMotion && willShow && (!wasShowing || reversed)) motion.play(true, () => {});
      else motion.cancel();
    }
  }

  function setMinimized(next) {
    assertLive();
    if (typeof next !== 'boolean') throw new TypeError('Minimized state must be a boolean');
    if (minimized === next) return;
    minimized = next;
    syncChrome(true);
    save();
  }

  function setSidebarCollapsed(next) {
    assertLive();
    if (typeof next !== 'boolean') throw new TypeError('Sidebar collapsed state must be a boolean');
    if (collapsed === next) return;
    collapsed = next;
    syncChrome(true);
    save();
  }

  function select(tab) {
    const active = root.activeElement;
    const moveFocus = tabs.get(selectedTab)?.pane.contains(active) || nav.contains(active);
    selectedTab = tab.id;
    for (const item of tabs.values()) {
      const current = item === tab;
      item.button.setAttribute('aria-selected', String(current));
      item.button.tabIndex = current ? 0 : -1;
      item.pane.hidden = !current;
      if (current && !item.hasFields) item.pane.tabIndex = 0;
      else item.pane.removeAttribute('tabindex');
    }
    if (moveFocus) tab.button.focus({ preventScroll: true });
    const buttonBox = tab.button.getBoundingClientRect();
    const navBox = nav.getBoundingClientRect();
    if (buttonBox.top < navBox.top) nav.scrollTop -= navBox.top - buttonBox.top;
    else if (buttonBox.bottom > navBox.bottom) nav.scrollTop += buttonBox.bottom - navBox.bottom;
  }

  function selectTab(tabId) {
    assertLive();
    requireId(tabId, 'Tab id');
    const tab = tabs.get(tabId);
    if (!tab) throw new RangeError(`Unknown tab "${tabId}"`);
    wantedTab = null;
    select(tab);
    save();
  }

  function getControl(controlId) {
    requireId(controlId, 'Control id');
    const control = controls.get(controlId);
    if (!control) throw new RangeError(`Unknown control "${controlId}"`);
    if (!control.accepts) throw new TypeError(`Control "${controlId}" has no value`);
    return control;
  }

  function getValue(controlId) {
    assertLive();
    return getControl(controlId).value;
  }

  function setValue(controlId, value, settings = {}) {
    assertLive();
    requireRecord(settings, 'setValue options');
    const { emit = false } = settings;
    if (typeof emit !== 'boolean') throw new TypeError('emit must be a boolean');
    const control = getControl(controlId);
    if (!control.accepts(value)) throw new TypeError(`Invalid ${control.kind} value for "${controlId}"`);
    if (control.value === value) return;
    control.value = value;
    control.paint(value);
    save();
    const { onChange } = control;
    if (emit) publish({ type: 'change', id: controlId, value }, event => onChange?.(value, event));
  }

  function userChange(controlId, value) {
    if (destroyed) return;
    const control = controls.get(controlId);
    if (control.accepts(value)) setValue(controlId, value, { emit: true });
    else control.paint(control.value);
  }

  function userClick(controlId) {
    if (destroyed) return;
    const control = controls.get(controlId);
    publish({ type: 'click', id: controlId }, control.onClick);
  }

  function addControl(tab, group, kind, options) {
    assertLive();
    requireRecord(options, 'Control options');
    const { id: controlId } = options;
    requireId(controlId, 'Control id');
    if (controls.has(controlId)) throw new RangeError(`Duplicate control id "${controlId}"`);
    const control = buildControl(doc, kind, options, domId(), listen, userChange, userClick, abort.signal);
    if (pendingValues.has(controlId)) {
      const savedValue = pendingValues.get(controlId);
      if (control.accepts?.(savedValue)) {
        control.value = savedValue;
        control.paint(savedValue);
      }
      pendingValues.delete(controlId);
    }
    controls.set(controlId, control);
    group.append(control.row);
    if (kind !== 'label') {
      tab.hasFields = true;
      tab.pane.removeAttribute('tabindex');
    }
  }

  function addGroup(tab, options) {
    assertLive();
    requireRecord(options, 'Group options');
    const { id: groupId, label } = options;
    requireId(groupId, 'Group id');
    requireText(label, 'Group label');
    if (tab.groups.has(groupId)) throw new RangeError(`Duplicate group id "${groupId}"`);
    tab.groups.add(groupId);
    const group = element(doc, 'section', 'group');
    group.dataset.group = groupId;
    const groupHeading = element(doc, 'h3', 'group-title', label);
    groupHeading.id = domId();
    group.setAttribute('aria-labelledby', groupHeading.id);
    group.append(groupHeading);
    tab.pane.append(group);
    return Object.freeze({
      addToggle: options => addControl(tab, group, 'toggle', options),
      addSlider: options => addControl(tab, group, 'slider', options),
      addSelect: options => addControl(tab, group, 'select', options),
      addInput: options => addControl(tab, group, 'input', options),
      addButton: options => addControl(tab, group, 'button', options),
      addLabel: options => addControl(tab, group, 'label', options),
    });
  }

  function addTab(options) {
    assertLive();
    requireRecord(options, 'Tab options');
    const { id: tabId, label, icon: iconName = 'grid' } = options;
    requireId(tabId, 'Tab id');
    requireText(label, 'Tab label');
    if (!tabIcons.includes(iconName)) throw new TypeError(`Unknown tab icon "${iconName}"`);
    if (tabs.has(tabId)) throw new RangeError(`Duplicate tab id "${tabId}"`);
    const tabButton = button(doc, 'tab', label);
    tabButton.id = domId();
    tabButton.dataset.tab = tabId;
    tabButton.setAttribute('role', 'tab');
    tabButton.setAttribute('aria-selected', 'false');
    tabButton.tabIndex = -1;
    tabButton.append(icon(doc, iconName), element(doc, 'span', 'tab-text', label));
    const pane = element(doc, 'div', 'tab-pane');
    pane.id = domId();
    pane.setAttribute('role', 'tabpanel');
    pane.setAttribute('aria-labelledby', tabButton.id);
    pane.hidden = true;
    tabButton.setAttribute('aria-controls', pane.id);
    const tab = { id: tabId, button: tabButton, pane, groups: new Set(), hasFields: false };
    tabs.set(tabId, tab);
    nav.append(tabButton);
    content.append(pane);
    listen(tabButton, 'click', () => selectTab(tabId));
    if (selectedTab === null || wantedTab === tabId) select(tab);
    if (wantedTab === tabId) wantedTab = null;
    return Object.freeze({
      addGroup: options => addGroup(tab, options),
      addContent(node) {
        assertLive();
        if (!(node instanceof win.HTMLElement) || node.ownerDocument !== doc) {
          throw new TypeError('Tab content must be an HTML element from the panel document');
        }
        pane.append(node);
      },
    });
  }

  function restore(state) {
    assertLive();
    if (!isRecord(state) || !hasKeys(state, ['version', 'theme', 'selectedTab', 'values']) || state.version !== 1) {
      throw new TypeError('Invalid Vine snapshot version or shape');
    }
    const { theme: nextTheme, selectedTab: nextTab, values } = state;
    if (!isTheme(nextTheme) || !isRecord(values)) throw new TypeError('Invalid snapshot theme or values');
    const tab = tabs.get(nextTab);
    if (!tab && (nextTab !== null || tabs.size > 0)) throw new RangeError(`Unknown snapshot tab "${nextTab}"`);
    const updates = Reflect.ownKeys(values).map(id => {
      const control = getControl(id);
      const value = values[id];
      if (!control.accepts(value)) throw new TypeError(`Invalid snapshot value for "${id}"`);
      return [control, value];
    });

    for (const [control, value] of updates) {
      control.value = value;
      control.paint(value);
    }
    theme = nextTheme;
    paintTheme();
    wantedTab = null;
    pendingValues = new Map();
    if (tab) select(tab);
    save();
  }

  function on(type, listener) {
    assertLive();
    if (!Object.hasOwn(listeners, type)) throw new TypeError('Unknown Vine event type');
    if (typeof listener !== 'function') throw new TypeError('Vine listener must be a function');
    const subscription = event => listener(event);
    const set = listeners[type];
    set.add(subscription);
    return () => { set.delete(subscription); };
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    geometry.cancel();
    abort.abort();
    motion.cancel();
    host.remove();
    unregisterFonts();
    queue.length = 0;
    const event = Object.freeze({ type: 'destroy' });
    for (const listener of [...listeners.destroy]) {
      if (listeners.destroy.has(listener)) callListener(listener, event);
    }
    for (const set of Object.values(listeners)) set.clear();
    tabs.clear();
    controls.clear();
    pendingValues.clear();
    root.replaceChildren();
  }

  listen(nav, 'keydown', event => {
    if (!event.target.matches('[role="tab"]')) return;
    const key = event.key;
    if (!['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(key)) return;
    event.preventDefault();
    const ordered = [...tabs.keys()];
    const index = ordered.indexOf(event.target.dataset.tab);
    const next = key === 'Home' ? 0 : key === 'End' ? ordered.length - 1
      : (index + (key === 'ArrowUp' ? -1 : 1) + ordered.length) % ordered.length;
    selectTab(ordered[next]);
  });
  listen(fold, 'click', () => setSidebarCollapsed(!collapsed));
  listen(hide, 'click', () => setMinimized(!minimized));
  listen(close, 'click', () => {
    if (destroyed || closing) return;
    closing = true;
    try { if (onClose) callListener(onClose); }
    finally { destroy(); }
  });
  listen(bubble, 'click', () => setMinimized(false));
  listen(themeButton, 'click', () => setTheme(theme === 'dark' ? 'light' : 'dark'));
  if (reducedMotion === 'system' && media?.addEventListener) {
    listen(media, 'change', () => syncChrome(false));
  }

  paintTheme();
  applyChrome();
  target.append(host);
  const unregisterFonts = registerFonts(win, doc, chrome, prefix);
  const geometry = installGeometry(win, layout, { panel, bubble, grip, resize, insets, status }, listen, save);
  syncChrome(false);
  return Object.freeze({
    addTab, setValue, getValue, on, setTheme, selectTab, setMinimized, setSidebarCollapsed, snapshot, restore, destroy,
  });
}

export default createVine;
