// Arka plan (service worker): zamanlama, çalıştırma ve sekme yönetimi.
// Çalışma durumu chrome.storage.session'da tutulur; service worker uyusa/uyansa da iş devam eder.

const TASKS = ['likes', 'watchLater'];
const DEFAULT = { enabled: false, mode: 'interval', every: 1, unit: 'days', time: '03:00' };
const UNIT_MS = { minutes: 60e3, hours: 3600e3, days: 86400e3 };
const STALE_MS = 5 * 60 * 1000;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Kullanıcıya görünen metinler burada tutulmaz: kod + parametre saklanır, popup seçili dile çevirir.
const fail = (k, p) => Object.assign(new Error(k), { k, p });
const errMsg = (e) => (e?.k ? { k: e.k, p: e.p } : { t: e?.message || String(e) });

// Durumu değiştiren her şey sırayla çalışır (yarış durumlarını önler).
let chain = Promise.resolve();
function serial(fn) {
  const p = chain.then(fn);
  chain = p.catch((e) => console.error(e));
  return p;
}

// ---------- Ayarlar ve zamanlama ----------
async function getSettings() {
  const { settings = {} } = await chrome.storage.local.get('settings');
  return Object.fromEntries(TASKS.map((t) => [t, { ...DEFAULT, ...settings[t] }]));
}

function computeNext(s, from) {
  if (s.mode === 'daily') {
    const [h, m] = (s.time || '03:00').split(':').map(Number);
    const d = new Date(from);
    d.setHours(h, m, 0, 0);
    if (d.getTime() <= from + 1000) d.setDate(d.getDate() + 1);
    return d.getTime();
  }
  return from + Math.max(1, s.every) * UNIT_MS[s.unit];
}

async function scheduleNext(task) {
  const s = (await getSettings())[task];
  const { nextRun = {} } = await chrome.storage.local.get('nextRun');
  if (!s.enabled) {
    nextRun[task] = null;
    await chrome.alarms.clear(`task:${task}`);
  } else {
    nextRun[task] = computeNext(s, Date.now());
    await chrome.alarms.create(`task:${task}`, { when: nextRun[task] });
  }
  await chrome.storage.local.set({ nextRun });
}

async function postpone(task, ms) {
  const { nextRun = {} } = await chrome.storage.local.get('nextRun');
  nextRun[task] = Date.now() + ms;
  await chrome.storage.local.set({ nextRun });
  await chrome.alarms.create(`task:${task}`, { when: nextRun[task] });
}

// Tarayıcı açılırken / eklenti yüklenirken alarmları kayıtlı zamanlardan yeniden kurar.
// Tarayıcı kapalıyken kaçırılan çalıştırma, açılıştan ~20 sn sonra telafi edilir.
async function syncAlarms() {
  const settings = await getSettings();
  const { nextRun = {} } = await chrome.storage.local.get('nextRun');
  for (const task of TASKS) {
    const name = `task:${task}`;
    if (!settings[task].enabled) { nextRun[task] = null; await chrome.alarms.clear(name); continue; }
    if (!nextRun[task]) nextRun[task] = computeNext(settings[task], Date.now());
    await chrome.alarms.create(name, { when: Math.max(nextRun[task], Date.now() + 20000) });
  }
  await chrome.storage.local.set({ nextRun });
}

chrome.runtime.onInstalled.addListener(() => serial(syncAlarms));
chrome.runtime.onStartup.addListener(() => serial(syncAlarms));

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local' || !changes.settings) return;
  const o = changes.settings.oldValue || {};
  const n = changes.settings.newValue || {};
  const changed = TASKS.filter((t) => JSON.stringify(o[t]) !== JSON.stringify(n[t]));
  if (changed.length) serial(async () => { for (const t of changed) await scheduleNext(t); });
});

chrome.alarms.onAlarm.addListener((alarm) => serial(async () => {
  if (alarm.name === 'watchdog') return watchdog();
  const m = alarm.name.match(/^task:(\w+)$/);
  if (!m || !TASKS.includes(m[1])) return;
  await scheduleNext(m[1]);           // bir sonraki zamanı hemen kur
  await startRun(m[1], 'schedule');
}));

// ---------- Sekme ----------
const ping = (id) => Promise.race([
  chrome.tabs.sendMessage(id, { type: 'ping' }).then((r) => !!r?.ok, () => false),
  sleep(1500).then(() => false),
]);

function waitComplete(tabId, timeout = 60000) {
  return new Promise((resolve, reject) => {
    let timer;
    const done = (fn, v) => { clearTimeout(timer); chrome.tabs.onUpdated.removeListener(listener); fn(v); };
    const listener = (id, info) => { if (id === tabId && info.status === 'complete') done(resolve); };
    timer = setTimeout(() => done(reject, fail('errTabTimeout')), timeout);
    chrome.tabs.onUpdated.addListener(listener);
    chrome.tabs.get(tabId).then((t) => { if (t.status === 'complete') done(resolve); }).catch(() => {});
  });
}

// Açık bir YouTube sekmesi varsa onu kullanır; yoksa arka planda yenisini açar.
async function acquireTab() {
  const tabs = await chrome.tabs.query({ url: 'https://www.youtube.com/*' });
  for (const t of tabs) {
    if (t.discarded || t.status !== 'complete') continue;
    if (await ping(t.id)) return { tabId: t.id, created: false };
  }
  const tab = await chrome.tabs.create({ url: 'https://www.youtube.com/', active: false });
  try {
    await waitComplete(tab.id);
    for (let i = 0; i < 20; i++) {
      if (await ping(tab.id)) return { tabId: tab.id, created: true };
      await sleep(500);
    }
    throw fail('errConnect');
  } catch (e) {
    chrome.tabs.remove(tab.id).catch(() => {});
    throw e;
  }
}

// ---------- Çalıştırma ----------
async function startRun(task, trigger) {
  const { run: old } = await chrome.storage.session.get('run');
  if (old) {
    if (Date.now() - old.updatedAt < STALE_MS) {
      if (trigger === 'schedule') await postpone(task, 60000);
      return { ok: false, error: { k: 'errBusy' } };
    }
    await finishRun(old, { ok: false, msg: { k: 'errStale' } });
  }

  const run = {
    runId: crypto.randomUUID(), task, trigger, tabId: null, createdTab: false,
    removed: 0, failed: 0, msg: { k: 'preparingTab' }, startedAt: Date.now(), updatedAt: Date.now(),
  };
  await chrome.storage.session.set({ run });
  await chrome.alarms.create('watchdog', { periodInMinutes: 1 });

  try {
    const { tabId, created } = await acquireTab();
    run.tabId = tabId;
    run.createdTab = created;
    run.msg = { k: 'reading' };
    run.updatedAt = Date.now();
    await chrome.storage.session.set({ run });
    await chrome.tabs.sendMessage(tabId, { type: 'round', runId: run.runId, task });
    return { ok: true };
  } catch (e) {
    const msg = errMsg(e);
    await finishRun(run, { ok: false, msg });
    return { ok: false, error: msg };
  }
}

async function onProgress(msg, tabId) {
  const { run } = await chrome.storage.session.get('run');
  if (!run || run.runId !== msg.runId || run.tabId !== tabId) return;

  run.removed = msg.removed ?? run.removed;
  run.failed = msg.failed ?? run.failed;
  run.total = msg.total ?? run.total;
  run.msg = msg.msg || run.msg;
  run.updatedAt = Date.now();

  if (msg.phase === 'error') return finishRun(run, { ok: false, msg: msg.msg });

  if (msg.phase === 'roundDone') {
    if (msg.finished || run.stopping) {
      const aborted = !!msg.aborted || (!!run.stopping && !msg.finished);
      return finishRun(run, { ok: !aborted, aborted });
    }
    await chrome.storage.session.set({ run });
    await sleep(300); // turlar arasında kısa nefes payı
    try {
      await chrome.tabs.sendMessage(tabId, { type: 'round', runId: run.runId, task: run.task });
    } catch {
      return finishRun(run, { ok: false, msg: { k: 'errTabGone' } });
    }
    return;
  }
  await chrome.storage.session.set({ run });
}

async function finishRun(run, result) {
  await chrome.storage.session.remove('run');
  await chrome.alarms.clear('watchdog');
  if (run.createdTab && run.tabId != null) chrome.tabs.remove(run.tabId).catch(() => {});
  const { last = {} } = await chrome.storage.local.get('last');
  last[run.task] = {
    at: Date.now(), ok: !!result.ok, aborted: !!result.aborted,
    removed: run.removed, failed: run.failed, msg: result.msg || null, trigger: run.trigger,
  };
  await chrome.storage.local.set({ last });
  await scheduleNext(run.task);
}

async function stopRun() {
  const { run } = await chrome.storage.session.get('run');
  if (!run) return { ok: true };
  run.stopping = true;
  run.msg = { k: 'stopping' };
  run.updatedAt = Date.now();
  await chrome.storage.session.set({ run });
  if (run.tabId != null) chrome.tabs.sendMessage(run.tabId, { type: 'abort', runId: run.runId }).catch(() => {});
  return { ok: true };
}

async function watchdog() {
  const { run } = await chrome.storage.session.get('run');
  if (!run) return chrome.alarms.clear('watchdog');
  if (Date.now() - run.updatedAt > STALE_MS) {
    await finishRun(run, { ok: false, msg: { k: 'errWatchdog' } });
  }
}

// ---------- Mesajlar ----------
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (sender.id !== chrome.runtime.id) return;
  if (msg?.type === 'progress' && sender.tab) {
    serial(() => onProgress(msg, sender.tab.id));
    return;
  }
  if (sender.tab) return; // diğer mesajlar yalnızca eklenti sayfalarından (popup) kabul edilir
  if (msg?.type === 'runNow' && TASKS.includes(msg.task)) {
    serial(() => startRun(msg.task, 'manual')).then(sendResponse, (e) => sendResponse({ ok: false, error: { t: String(e) } }));
    return true;
  }
  if (msg?.type === 'stop') {
    serial(stopRun).then(sendResponse, () => sendResponse({ ok: false }));
    return true;
  }
});
