import { animateContent, connectHost, createActionRow, createCodeBlock, createSearchList, createShine, createVine } from '../../packages/web/src/index.js';

function nativeTransport(win) {
  if (typeof win.vineNative === 'function') return { send: json => win.vineNative(json) };
  if (typeof win.ipc?.postMessage === 'function') return { send: json => win.ipc.postMessage(json) };
  const webview = win.chrome?.webview;
  if (typeof webview?.postMessage === 'function') {
    return {
      send: json => webview.postMessage(json),
      subscribe(receive) {
        const onMessage = event => receive(event.data);
        webview.addEventListener('message', onMessage);
        return () => webview.removeEventListener('message', onMessage);
      },
    };
  }
  return null;
}

export function mountDemo(target, transport = nativeTransport(target.ownerDocument.defaultView)) {
  const win = target.ownerDocument.defaultView;
  const showingComponents = new URL(win.location.href).searchParams.get('view') === 'components';
  const ui = createVine({ target, id: 'vine-demo', title: 'Workspace', width: showingComponents ? 760 : 540, height: showingComponents ? 440 : 380,
    onClose() { transport?.send(JSON.stringify({ v: 1, type: 'click', id: 'window.close' })); },
  });
  const tools = ui.addTab({ id: 'tools', label: 'Tools', icon: 'settings' });
  const controls = tools.addGroup({ id: 'controls', label: 'Preferences' });
  controls.addToggle({ id: 'enabled', label: 'Live updates', description: 'Refresh the workspace as values change' });
  controls.addSlider({ id: 'speed', label: 'Refresh speed', min: 0, max: 10, value: 5 });
  controls.addSelect({ id: 'mode', label: 'Display mode', options: [
    { value: 'compact', label: 'Compact' }, { value: 'comfortable', label: 'Comfortable' },
  ] });
  controls.addInput({ id: 'name', label: 'Workspace name', value: '', placeholder: 'Untitled' });
  controls.addButton({ id: 'apply', label: 'Apply', onClick() {
    if (!transport) ui.setValue('status', `${ui.getValue('name') || 'Workspace'} saved`);
  } });
  controls.addLabel({ id: 'status', label: 'Status', value: 'Ready' });

  const panel = ui.addTab({ id: 'panel', label: 'Panel', icon: 'info' });
  const shortcuts = panel.addGroup({ id: 'layout', label: 'Keyboard shortcuts' });
  shortcuts.addLabel({ id: 'move-help', label: 'Move', value: 'Focus the wordmark, then use the arrow keys' });
  shortcuts.addLabel({ id: 'resize-help', label: 'Resize', value: 'Focus the corner, then use the arrow keys' });

  const samples = [
    { id: 'layout', label: 'Panel layout', description: 'A compact layout example', code: 'local panel = {\n    title = "Inventory",\n    padding = 16,\n}\n\nprint(panel.title)' },
    { id: 'message', label: 'Status message', description: 'A simple Luau text example', code: 'local message = "Workspace ready"\nprint(message)' },
  ];
  const showcase = ui.addTab({ id: 'components', label: 'Library', icon: 'grid' });
  const stack = target.ownerDocument.createElement('section');
  stack.style.cssText = 'display:grid;gap:14px;min-width:0;padding:4px 0 18px';
  const shine = createShine({ document: target.ownerDocument, text: 'Vine components' });
  const code = createCodeBlock({ document: target.ownerDocument, code: 'print("Workspace ready")', filename: 'example.luau' });
  const search = createSearchList({ document: target.ownerDocument, label: 'Search examples',
    items: samples.map(({ id, label, description }) => ({ id, label, description })),
    onSelect(item) { code.setCode(samples.find(sample => sample.id === item.id).code); },
  });
  const primary = createActionRow({ document: target.ownerDocument, label: 'Create item', variant: 'primary',
    onAction() { ui.setValue('status', 'Example item created'); code.setCode('print("Item created")'); },
  });
  const open = createActionRow({ document: target.ownerDocument, label: 'Window shortcuts', actionLabel: 'Open', icon: 'settings',
    onAction() { ui.selectTab('panel'); },
  });
  const previews = target.ownerDocument.createElement('div');
  previews.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));gap:14px;align-items:start;min-width:0';
  previews.append(search.element, code.element);
  stack.append(shine.element, previews, primary.element, open.element);
  showcase.addContent(stack);
  const entrance = animateContent(stack);
  ui.on('destroy', () => {
    entrance.cancel();
    for (const component of [shine, search, code, primary, open]) component.destroy();
  });
  if (showingComponents) ui.selectTab('components');

  const connection = transport ? connectHost(ui, transport) : null;
  if (connection) {
    win.vineConnection = connection;
    ui.on('destroy', () => { if (win.vineConnection === connection) delete win.vineConnection; });
  }
  return { ui, connection };
}
