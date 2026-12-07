import { button, element } from './dom.js';

const margin = 8;
const gap = 5;
const minRowHeight = 36;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

function watchOutside(doc, root, isInside, close, signal) {
  const win = doc.defaultView;
  let closedHost;
  for (let ancestor = root; ancestor.host; ancestor = ancestor.host.getRootNode()) {
    if (ancestor.mode === 'closed') closedHost = ancestor.host;
  }

  let pendingEvent;
  let timeout;
  function cancelPending() {
    win.clearTimeout(timeout);
    pendingEvent = undefined;
  }

  if (closedHost) {
    root.addEventListener('pointerdown', event => {
      if (event === pendingEvent && isInside(event.composedPath())) cancelPending();
    }, { signal, capture: true });
    signal.addEventListener('abort', cancelPending, { once: true });
  }
  doc.addEventListener('pointerdown', event => {
    const path = event.composedPath();
    if (isInside(path)) return;
    if (!closedHost || !path.includes(closedHost)) {
      close();
      return;
    }
    // Document capture cannot see through a closed tree. Let the owning root
    // see the event before dismissing, including when it never reaches that root.
    cancelPending();
    pendingEvent = event;
    timeout = win.setTimeout(close, 0);
  }, { signal, capture: true });
}

export function buildSelect(doc, id, caption, entries, listen, lifetime, commit) {
  const win = doc.defaultView;
  const field = button(doc, 'field select-trigger');
  const value = element(doc, 'span', 'select-value');
  const caret = element(doc, 'span', 'select-caret');
  const listbox = element(doc, 'div', 'select-listbox');
  const topLayer = typeof listbox.showPopover === 'function';
  listbox.id = `${id}-listbox`;
  listbox.hidden = true;
  if (topLayer) listbox.setAttribute('popover', 'manual');
  listbox.setAttribute('role', 'listbox');
  listbox.setAttribute('aria-labelledby', caption.id);
  field.setAttribute('role', 'combobox');
  field.setAttribute('aria-haspopup', 'listbox');
  field.setAttribute('aria-expanded', 'false');
  field.setAttribute('aria-labelledby', caption.id);
  field.setAttribute('aria-controls', listbox.id);
  caret.setAttribute('aria-hidden', 'true');
  field.append(value, caret);

  const names = entries.map(entry => entry.label.trimStart().normalize().toLocaleLowerCase());
  const options = entries.map((entry, index) => {
    const option = element(doc, 'div', 'select-option', entry.label);
    option.id = `${listbox.id}-${index}`;
    option.dataset.index = index;
    option.setAttribute('role', 'option');
    option.setAttribute('aria-selected', 'false');
    listbox.append(option);
    return option;
  });

  let selected = -1;
  let active = -1;
  let session;
  let search = '';
  let searchedAt = 0;

  function activate(index) {
    options[active]?.removeAttribute('data-active');
    active = index;
    const option = options[index];
    option.dataset.active = '';
    field.setAttribute('aria-activedescendant', option.id);
    // Scroll the popup only. scrollIntoView can also move the host page.
    const row = option.getBoundingClientRect();
    const popup = listbox.getBoundingClientRect();
    if (row.top < popup.top) listbox.scrollTop += row.top - popup.top;
    else if (row.bottom > popup.top + listbox.clientHeight) {
      listbox.scrollTop += row.bottom - popup.top - listbox.clientHeight;
    }
  }

  function paint(index) {
    options[selected]?.setAttribute('aria-selected', 'false');
    selected = index;
    options[index].setAttribute('aria-selected', 'true');
    value.textContent = entries[index].label;
    if (session) activate(index);
  }

  function close() {
    if (!session) return;
    session.abort();
    session = undefined;
    options[active]?.removeAttribute('data-active');
    active = -1;
    search = '';
    field.setAttribute('aria-expanded', 'false');
    field.removeAttribute('aria-activedescendant');
    if (topLayer && listbox.matches(':popover-open')) listbox.hidePopover();
    listbox.hidden = true;
  }

  function open(index = selected) {
    const root = field.getRootNode();
    const content = field.closest('.content');
    const viewport = win.visualViewport;
    // An unclipped ancestor provides fixed positioning in older WebViews.
    if (!topLayer) field.closest('.chrome').append(listbox);
    session = new win.AbortController();
    const { signal } = session;
    lifetime.addEventListener('abort', close, { signal });
    field.setAttribute('aria-expanded', 'true');
    listbox.hidden = false;
    if (topLayer) listbox.showPopover();

    function position() {
      const rect = field.getBoundingClientRect();
      const clip = content.getBoundingClientRect();
      const left = viewport?.offsetLeft ?? 0;
      const top = viewport?.offsetTop ?? 0;
      const width = viewport?.width ?? doc.documentElement.clientWidth;
      const height = viewport?.height ?? doc.documentElement.clientHeight;
      const right = left + width;
      const bottom = top + height;
      if (!rect.width || !rect.height || rect.bottom <= Math.max(top, clip.top) ||
          rect.top >= Math.min(bottom, clip.bottom) || rect.right <= Math.max(left, clip.left) ||
          rect.left >= Math.min(right, clip.right)) {
        close();
        return;
      }

      const popupWidth = Math.min(Math.max(132, rect.width), Math.max(0, width - 2 * margin));
      const anchor = win.getComputedStyle(field).direction === 'rtl' ? rect.right - popupWidth : rect.left;
      listbox.style.width = `${popupWidth}px`;
      listbox.style.left = `${clamp(anchor, left + margin, right - margin - popupWidth)}px`;

      const below = bottom - margin - rect.bottom - gap;
      const above = rect.top - gap - top - margin;
      const flip = below < Math.min(listbox.scrollHeight, 224) && above > below;
      const room = flip ? above : below;
      const overlap = room < minRowHeight;
      const available = overlap ? height - 2 * margin : room;
      listbox.style.setProperty('--select-room', `${Math.max(0, available)}px`);
      const popupHeight = listbox.getBoundingClientRect().height;
      const anchorTop = flip ? rect.top - gap - popupHeight : rect.bottom + gap;
      listbox.style.top = `${clamp(anchorTop, top + margin, bottom - margin - popupHeight)}px`;
    }

    position();
    if (!session) return;
    activate(index);
    let frame = 0;
    const reposition = event => {
      if (event?.target === listbox || frame) return;
      frame = win.requestAnimationFrame(() => {
        frame = 0;
        position();
      });
    };
    const observer = win.ResizeObserver ? new win.ResizeObserver(reposition) : undefined;
    observer?.observe(field);
    observer?.observe(content);
    signal.addEventListener('abort', () => {
      observer?.disconnect();
      if (frame) win.cancelAnimationFrame(frame);
    }, { once: true });
    watchOutside(doc, root, path => path.includes(field) || path.includes(listbox) || path.includes(caption),
      close, signal);
    root.addEventListener('scroll', reposition, { signal, capture: true, passive: true });
    win.addEventListener('scroll', reposition, { signal, capture: true, passive: true });
    win.addEventListener('resize', reposition, { signal });
    viewport?.addEventListener('scroll', reposition, { signal });
    viewport?.addEventListener('resize', reposition, { signal });
  }

  function choose(index, refocus = true) {
    close();
    if (refocus) field.focus({ preventScroll: true });
    commit(index);
  }

  function seek(key, time) {
    const letter = key.normalize().toLocaleLowerCase();
    const next = time - searchedAt < 650 ? search + letter : letter;
    const cycling = [...next].every(character => character === letter);
    search = cycling ? letter : next;
    searchedAt = time;
    const start = active + Number(cycling);
    for (let offset = 0; offset < options.length; offset++) {
      const index = (start + offset) % options.length;
      if (names[index].startsWith(search)) {
        activate(index);
        return;
      }
    }
  }

  listen(field, 'click', event => {
    if (!session) {
      field.focus({ preventScroll: true });
      open();
    } else if (event.detail === 0) choose(active);
    else close();
  });
  listen(field, 'blur', close);
  listen(field, 'keydown', event => {
    if (event.isComposing || event.ctrlKey || event.metaKey) return;
    const { key } = event;
    if (key === 'Tab') {
      if (session) choose(active, false);
      return;
    }
    if (key === 'Escape') {
      if (!session) return;
      event.preventDefault();
      event.stopPropagation();
      close();
      return;
    }
    if (key === 'ArrowDown' || key === 'ArrowUp') {
      event.preventDefault();
      if (!session) open();
      else if (event.altKey && key === 'ArrowUp') choose(active);
      else if (!event.altKey) activate(clamp(active + (key === 'ArrowDown' ? 1 : -1), 0, options.length - 1));
    } else if (key === 'Home' || key === 'End') {
      event.preventDefault();
      const index = key === 'Home' ? 0 : options.length - 1;
      if (session) activate(index);
      else open(index);
    } else if (key !== ' ' && !event.altKey && [...key].length === 1) {
      event.preventDefault();
      if (!session) open();
      if (session) seek(key, event.timeStamp);
    }
  });
  // Preserve focus on the combobox during a pointer selection. Touch scrolling
  // remains available because mousedown occurs after touch gesture handling.
  listen(listbox, 'mousedown', event => event.preventDefault());
  listen(listbox, 'click', event => {
    const index = event.target.dataset.index;
    if (session && index !== undefined) choose(Number(index));
  });
  return { field, listbox, paint };
}
