(() => {
  if (window.desktopWindow) return;

  const closeMessage = JSON.stringify({ v: 1, type: 'click', id: 'window.close' });
  const nativeIpc = window.ipc;
  const webview = window.chrome?.webview;
  let sendClose;
  if (typeof window.vineNative === 'function') sendClose = () => window.vineNative(closeMessage);
  else if (typeof nativeIpc?.postMessage === 'function') sendClose = () => nativeIpc.postMessage(closeMessage);
  else if (typeof webview?.postMessage === 'function') sendClose = () => webview.postMessage(closeMessage);

  const root = document.documentElement;
  root.dataset.vinePreviewStage = '';
  let reopen;

  function closePreview() {
    if (!reopen) {
      reopen = document.createElement('button');
      reopen.type = 'button';
      reopen.id = 'vinePreviewReopen';
      reopen.textContent = 'Reopen Vine';
      reopen.addEventListener('click', () => {
        delete root.dataset.vinePreviewClosed;
        reopen.hidden = true;
        document.getElementById('desktopClose').focus();
      });
      document.body.append(reopen);
    }
    root.dataset.vinePreviewClosed = '';
    reopen.hidden = false;
    reopen.focus();
  }

  window.desktopWindow = {
    regions() {},
    dragging() {},
    close: sendClose || closePreview,
  };
})();
