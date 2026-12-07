import { connectHost, createVine } from '../../packages/web/src/index.js';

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
  const ui = createVine({ target, id: 'vine-demo', title: 'Workspace', width: 540, height: 380 });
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

  const connection = transport ? connectHost(ui, transport) : null;
  if (connection) {
    win.vineConnection = connection;
    ui.on('destroy', () => { if (win.vineConnection === connection) delete win.vineConnection; });
  }
  return { ui, connection };
}
