// Köprü: arka plan betiği (chrome.runtime) <-> sayfa betiği (page.js, MAIN world).
(() => {
  if (window.__ytCleanerContent) return;
  window.__ytCleanerContent = true;
  const TAG = '__ytcleaner';

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (!msg || typeof msg !== 'object') return;
    if (msg.type === 'ping') {
      sendResponse({ ok: true });
    } else if (msg.type === 'round') {
      window.postMessage({ [TAG]: 'req', cmd: 'round', runId: msg.runId, task: msg.task }, location.origin);
      sendResponse({ ok: true });
    } else if (msg.type === 'abort') {
      window.postMessage({ [TAG]: 'req', cmd: 'abort', runId: msg.runId }, location.origin);
      sendResponse({ ok: true });
    }
  });

  window.addEventListener('message', (ev) => {
    if (ev.source !== window || ev.origin !== location.origin) return;
    const d = ev.data;
    if (!d || d[TAG] !== 'evt') return;
    try {
      chrome.runtime.sendMessage({ type: 'progress', ...d }).catch(() => {});
    } catch (_) { /* eklenti yeniden yüklenmiş olabilir */ }
  });
})();
