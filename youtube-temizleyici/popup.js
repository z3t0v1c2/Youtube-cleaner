const TASKS = ['likes', 'watchLater'];
const DEFAULT = { enabled: false, mode: 'interval', every: 1, unit: 'days', time: '03:00' };

const $ = (sel, root = document) => root.querySelector(sel);
const cards = {};
let lang = 'en';
let state = { settings: {}, last: {}, nextRun: {}, run: null };

// ---------- Dil ----------
const detectLang = () =>
  String(chrome.i18n?.getUILanguage?.() || navigator.language || 'en').toLowerCase().startsWith('tr') ? 'tr' : 'en';

const t = (key, params = {}) => {
  const s = STRINGS[lang]?.[key] ?? STRINGS.en[key] ?? key;
  return s.replace(/\{(\w+)\}/g, (_, k) => params[k] ?? '');
};

// Arka plan/sayfa betiklerinden gelen {k, p} (kod + parametre) ya da {t} (ham metin) iletilerini çevirir.
const renderMsg = (m) => (!m ? '' : m.k ? t(`msg.${m.k}`, m.p || {}) : m.t || '');

const fmt = (ts) => new Date(ts).toLocaleString(lang === 'tr' ? 'tr-TR' : 'en-GB', { dateStyle: 'short', timeStyle: 'short' });

function applyI18n() {
  document.documentElement.lang = lang;
  document.title = t('appTitle');
  document.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
}

// ---------- Kartlar ----------
for (const key of TASKS) {
  const el = $('#card-tpl').content.firstElementChild.cloneNode(true);
  cards[key] = el;
  $('.title', el).dataset.i18n = `${key}.title`;
  $('.desc', el).dataset.i18n = `${key}.desc`;
  $('#cards').append(el);
  el.addEventListener('change', () => saveSettings(key));
  const btn = $('.run', el);
  btn.addEventListener('click', () => onRun(key, btn));
}

// Tehlikeli işlem: ilk tık "emin misin?", ikinci tık çalıştırır.
function onRun(task, btn) {
  if (btn.dataset.armed !== '1') {
    btn.dataset.armed = '1';
    btn.textContent = t('runConfirm');
    setTimeout(() => disarm(btn), 4000);
    return;
  }
  disarm(btn);
  chrome.runtime.sendMessage({ type: 'runNow', task }).then((r) => {
    if (!r?.ok) showError(renderMsg(r?.error) || t('errStartFail'));
  });
}
function disarm(btn) { btn.dataset.armed = ''; btn.textContent = t('run'); }

function showError(text) {
  const e = $('#error');
  e.textContent = text;
  e.hidden = false;
  setTimeout(() => { e.hidden = true; }, 6000);
}

async function saveSettings(task) {
  const el = cards[task];
  const unit = $('.unit', el).value;
  const every = Math.max(unit === 'minutes' ? 5 : 1, Math.floor(Number($('.every', el).value)) || 1);
  $('.every', el).value = every;
  const s = {
    enabled: $('.enabled', el).checked,
    mode: $('.mode', el).value,
    every, unit,
    time: $('.time', el).value || '03:00',
  };
  const { settings = {} } = await chrome.storage.local.get('settings');
  await chrome.storage.local.set({ settings: { ...settings, [task]: s } });
}

async function refresh() {
  const [local, session] = await Promise.all([
    chrome.storage.local.get(['settings', 'last', 'nextRun']),
    chrome.storage.session.get('run'),
  ]);
  state = { settings: local.settings || {}, last: local.last || {}, nextRun: local.nextRun || {}, run: session.run || null };
}

function render() {
  const { run, last, nextRun, settings } = state;
  $('#running').hidden = !run;
  if (run) {
    $('#running-text').textContent = t('running', {
      task: t(`${run.task}.title`),
      progress: run.total ? `${run.removed}/${run.total}` : run.removed,
      failedPart: run.failed ? t('failedPart', { failed: run.failed }) : '',
      msg: renderMsg(run.msg),
    });
    $('#stop').disabled = !!run.stopping;
  }
  for (const key of TASKS) {
    const el = cards[key];
    const s = { ...DEFAULT, ...settings[key] };
    $('.run', el).disabled = !!run;

    const l = last[key];
    let text = t('neverRun');
    if (l) {
      text = t('lastRun', { when: fmt(l.at), removed: l.removed });
      if (l.failed) text += t('failedPart', { failed: l.failed });
      if (!l.ok) text += l.aborted ? t('abortedPart') : t('failedRun', { msg: renderMsg(l.msg || (l.message && { t: l.message })) });
    }
    $('.last', el).textContent = text;

    $('.interval-row', el).hidden = s.mode !== 'interval';
    $('.daily-row', el).hidden = s.mode !== 'daily';
    $('.next', el).textContent = s.enabled && nextRun[key] ? t('nextRun', { when: fmt(nextRun[key]) }) : '';
  }
}

(async function init() {
  const { lang: saved } = await chrome.storage.local.get('lang');
  lang = saved === 'tr' || saved === 'en' ? saved : detectLang();
  $('#lang').value = lang;
  applyI18n();

  await refresh();
  for (const key of TASKS) {
    const s = { ...DEFAULT, ...state.settings[key] };
    const el = cards[key];
    $('.enabled', el).checked = s.enabled;
    $('.mode', el).value = s.mode;
    $('.every', el).value = s.every;
    $('.unit', el).value = s.unit;
    $('.time', el).value = s.time;
  }
  render();
})();

$('#lang').addEventListener('change', async (e) => {
  lang = e.target.value;
  await chrome.storage.local.set({ lang });
  document.querySelectorAll('.run').forEach(disarm);
  applyI18n();
  render();
});

chrome.storage.onChanged.addListener(() => refresh().then(render));
$('#stop').addEventListener('click', () => chrome.runtime.sendMessage({ type: 'stop' }));
