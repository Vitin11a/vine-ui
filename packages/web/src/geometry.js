const margin = 8;
const minWidth = 260;
const minHeight = 190;
const bubbleSize = 44;
const snapDistance = 12;
const clamp = (number, low, high) => Math.min(Math.max(number, low), high);

export function initialLayout(options, saved) {
  const { width = 580, height = 400, x, y } = options;
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    throw new TypeError('Panel width and height must be positive finite numbers');
  }
  if ((x !== undefined && !Number.isFinite(x)) || (y !== undefined && !Number.isFinite(y))) {
    throw new TypeError('Panel x and y must be finite numbers');
  }
  const panel = saved?.panel;
  const bubble = saved?.bubble;
  const validCoordinate = value => value === null || Number.isFinite(value);
  return {
    panel: panel && validCoordinate(panel.x) && validCoordinate(panel.y) &&
      Number.isFinite(panel.width) && panel.width > 0 && Number.isFinite(panel.height) && panel.height > 0
      ? { x: panel.x, y: panel.y, width: panel.width, height: panel.height }
      : { x: x ?? null, y: y ?? null, width, height },
    bubble: bubble && Number.isFinite(bubble.x) && Number.isFinite(bubble.y) ? { x: bubble.x, y: bubble.y } : null,
  };
}

export function installGeometry(win, layout, nodes, listen, save) {
  const { panel, bubble, grip, resize, insets, status } = nodes;
  let actualPanel;
  let actualBubble;
  let gesture;
  let suppressed = false;
  let frame = 0;

  function bounds() {
    const viewport = win.visualViewport;
    const style = win.getComputedStyle(insets);
    const width = viewport?.width || win.innerWidth;
    const height = viewport?.height || win.innerHeight;
    const edge = (padding, size) => Math.min(margin + (parseFloat(padding) || 0), size / 4);
    const left = (viewport?.offsetLeft || 0) + edge(style.paddingLeft, width);
    const top = (viewport?.offsetTop || 0) + edge(style.paddingTop, height);
    const right = (viewport?.offsetLeft || 0) + width - edge(style.paddingRight, width);
    const bottom = (viewport?.offsetTop || 0) + height - edge(style.paddingBottom, height);
    return { left, top, right, bottom };
  }

  function fit(box, area, kind) {
    const { left, top, right, bottom } = area;
    const availableWidth = Math.max(1, right - left);
    const availableHeight = Math.max(1, bottom - top);
    const width = clamp(box.width, Math.min(kind === 'bubble' ? bubbleSize : minWidth, availableWidth), availableWidth);
    const height = clamp(box.height, Math.min(kind === 'bubble' ? bubbleSize : minHeight, availableHeight), availableHeight);
    const x = clamp(box.x ?? left + (availableWidth - width) / 2, left, Math.max(left, right - width));
    const y = clamp(box.y ?? top + (availableHeight - height) / 2, top, Math.max(top, bottom - height));
    return { x, y, width, height };
  }

  function paint(node, box) {
    node.style.left = `${box.x}px`;
    node.style.top = `${box.y}px`;
    node.style.width = `${box.width}px`;
    node.style.height = `${box.height}px`;
  }

  function measure() {
    const area = bounds();
    actualPanel = fit(layout.panel, area, 'panel');
    const position = layout.bubble ?? actualPanel;
    actualBubble = fit({ x: position.x, y: position.y, width: bubbleSize, height: bubbleSize }, area, 'bubble');
    paint(panel, actualPanel);
    paint(bubble, actualBubble);
  }

  function movedBox(kind, base, dx, dy, snap) {
    const area = bounds();
    if (kind === 'resize') {
      const remaining = { ...area, left: base.x, top: base.y };
      return fit({ ...base, width: base.width + dx, height: base.height + dy }, remaining, 'panel');
    }
    const box = fit({ ...base, x: base.x + dx, y: base.y + dy }, area, kind);
    if (snap) {
      if (box.x - area.left < snapDistance) box.x = area.left;
      else if (area.right - box.x - box.width < snapDistance) box.x = Math.max(area.left, area.right - box.width);
      if (box.y - area.top < snapDistance) box.y = area.top;
      else if (area.bottom - box.y - box.height < snapDistance) box.y = Math.max(area.top, area.bottom - box.height);
    }
    return box;
  }

  function applyMove(kind, box) {
    if (kind === 'bubble') layout.bubble = { x: box.x, y: box.y };
    else layout.panel = box;
    measure();
    save();
    status.textContent = kind === 'resize' ? 'Panel size updated' : 'Panel position updated';
  }

  function clearGesture() {
    if (frame) win.cancelAnimationFrame(frame);
    frame = 0;
    const current = gesture;
    gesture = undefined;
    if (!current) return;
    current.handle.classList.remove('dragging');
    if (current.handle.hasPointerCapture?.(current.pointerId)) current.handle.releasePointerCapture(current.pointerId);
  }

  function refresh() {
    clearGesture();
    measure();
  }

  const arrows = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  for (const [handle, kind] of [[grip, 'panel'], [resize, 'resize'], [bubble, 'bubble']]) {
    listen(handle, 'pointerdown', event => {
      if (gesture || event.button !== 0 || !event.isPrimary) return;
      suppressed = false;
      gesture = {
        handle, kind, pointerId: event.pointerId, x: event.clientX, y: event.clientY,
        base: kind === 'bubble' ? actualBubble : actualPanel, dx: 0, dy: 0, moved: false,
      };
      handle.setPointerCapture?.(event.pointerId);
    });
    listen(handle, 'pointermove', event => {
      if (gesture?.handle !== handle || event.pointerId !== gesture.pointerId) return;
      gesture.dx = event.clientX - gesture.x;
      gesture.dy = event.clientY - gesture.y;
      if (!gesture.moved && Math.hypot(gesture.dx, gesture.dy) < 4) return;
      gesture.moved = true;
      handle.classList.add('dragging');
      if (frame) return;
      frame = win.requestAnimationFrame(() => {
        frame = 0;
        if (!gesture) return;
        const result = movedBox(kind, gesture.base, gesture.dx, gesture.dy, false);
        paint(kind === 'bubble' ? bubble : panel, result);
      });
    });
    listen(handle, 'pointerup', event => {
      if (gesture?.handle !== handle || event.pointerId !== gesture.pointerId) return;
      const { base, moved, x, y } = gesture;
      clearGesture();
      if (moved) {
        suppressed = kind === 'bubble';
        applyMove(kind, movedBox(kind, base, event.clientX - x, event.clientY - y, true));
      }
    });
    for (const type of ['pointercancel', 'lostpointercapture']) {
      listen(handle, type, event => {
        if (gesture?.handle === handle && event.pointerId === gesture.pointerId) refresh();
      });
    }
    listen(handle, 'keydown', event => {
      if (!Object.hasOwn(arrows, event.key)) return;
      const direction = arrows[event.key];
      event.preventDefault();
      refresh();
      const [x, y] = direction;
      const distance = event.shiftKey ? 32 : 12;
      const base = kind === 'bubble' ? actualBubble : actualPanel;
      applyMove(kind, movedBox(kind, base, x * distance, y * distance, false));
    });
  }

  listen(bubble, 'click', event => {
    if (!suppressed || event.detail === 0) return;
    suppressed = false;
    event.preventDefault();
    event.stopImmediatePropagation();
  }, true);
  listen(win, 'resize', refresh);
  if (win.visualViewport) {
    listen(win.visualViewport, 'resize', refresh);
    listen(win.visualViewport, 'scroll', refresh);
  }
  measure();
  return { refresh, cancel: clearGesture };
}
