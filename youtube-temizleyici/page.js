// YouTube sayfasının kendi bağlamında (MAIN world) çalışır.
// YouTube'un iç API'sine (InnerTube) oturum çerezlerinle istek atar; menü/arayüz
// dilinden ve tasarım değişikliklerinden etkilenmez.
//
// Akış: 1) listenin TAMAMI okunur (sayfa sayfa)  2) videolar 100'erli turlarla kaldırılır.
// Başarı, YouTube'un her isteğe verdiği onaya göre sayılır; listeyi yeniden okuyup
// doğrulamaya çalışmaz çünkü YouTube listeleri birkaç dakika geç güncelleyebiliyor.
// Turları arka plan betiği yönetir (sekme arka plandayken zamanlayıcılar yavaşlatıldığı için).
(() => {
  if (window.__ytCleanerPage) return;
  window.__ytCleanerPage = true;

  const TAG = '__ytcleaner';
  const BATCH = 100;
  const sessions = new Map();

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const chunks = (a, n) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));
  const abortError = () => Object.assign(new Error('Durduruldu'), { aborted: true });
  const checkAbort = (s) => { if (s.aborted) throw abortError(); };

  const newSession = (id, task) => ({
    id, task, queue: null, total: 0,
    ok: new Set(), bad: new Set(), logged: new Set(), aborted: false, busy: false,
  });

  // Kullanıcıya görünen metinler burada tutulmaz: kod + parametre gönderilir, popup seçili dile çevirir.
  const M = (k, p) => ({ k, p });
  const fail = (k, p, status) => Object.assign(new Error(k), { k, p, status });

  function emit(s, phase, msg, extra = {}) {
    window.postMessage(
      { [TAG]: 'evt', runId: s.id, phase, removed: s.ok.size, failed: s.bad.size, total: s.total, msg, ...extra },
      location.origin
    );
  }

  // Sorun giderme: ilk yanıtları YouTube sekmesinin konsoluna yazar (F12 > Konsol, "YT Temizleyici" diye filtrele).
  function logOnce(s, tag, data) {
    if (s.logged.has(tag)) return;
    s.logged.add(tag);
    console.info('[YT Temizleyici]', tag, typeof data === 'string' ? data : JSON.stringify(data));
  }

  // ---------- Kimlik doğrulama (YouTube'un kendi isteklerindeki SAPISIDHASH yöntemi) ----------
  const getCookie = (name) => {
    const m = document.cookie.match(new RegExp('(?:^|;\\s*)' + name + '=([^;]*)'));
    return m ? decodeURIComponent(m[1]) : null;
  };

  async function sha1(text) {
    const buf = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(text));
    return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
  }

  async function authHeader() {
    const ts = Math.floor(Date.now() / 1000);
    const parts = [];
    for (const [label, cookie] of [
      ['SAPISIDHASH', 'SAPISID'],
      ['SAPISID1PHASH', '__Secure-1PAPISID'],
      ['SAPISID3PHASH', '__Secure-3PAPISID'],
    ]) {
      const v = getCookie(cookie);
      if (v) parts.push(`${label} ${ts}_${await sha1(`${ts} ${v} ${location.origin}`)}`);
    }
    if (!parts.length) throw fail('errNoCookie');
    return parts.join(' ');
  }

  async function waitForCfg(timeout = 20000) {
    const t0 = Date.now();
    while (Date.now() - t0 < timeout) {
      const c = window.ytcfg;
      if (c && typeof c.get === 'function' && c.get('INNERTUBE_CONTEXT')) return c;
      await sleep(250);
    }
    throw fail('errNoConfig');
  }

  async function api(cfg, endpoint, body) {
    const key = cfg.get('INNERTUBE_API_KEY');
    const context = JSON.parse(JSON.stringify(cfg.get('INNERTUBE_CONTEXT')));
    const headers = {
      'Content-Type': 'application/json',
      Authorization: await authHeader(),
      'X-Origin': location.origin,
      'X-Goog-AuthUser': String(cfg.get('SESSION_INDEX') ?? 0),
      'X-Youtube-Client-Name': String(cfg.get('INNERTUBE_CONTEXT_CLIENT_NAME') ?? 1),
      'X-Youtube-Client-Version': String(cfg.get('INNERTUBE_CONTEXT_CLIENT_VERSION') ?? context.client?.clientVersion ?? ''),
    };
    const visitor = cfg.get('VISITOR_DATA');
    if (visitor) headers['X-Goog-Visitor-Id'] = visitor;
    const pageId = cfg.get('DELEGATED_SESSION_ID');
    if (pageId) headers['X-Goog-PageId'] = pageId;
    const idToken = cfg.get('ID_TOKEN');
    if (idToken) headers['X-Youtube-Identity-Token'] = idToken;

    const url = `/youtubei/v1/${endpoint}?prettyPrint=false` + (key ? `&key=${encodeURIComponent(key)}` : '');
    const res = await fetch(url, {
      method: 'POST',
      credentials: 'include',
      headers,
      body: JSON.stringify({ context, ...body }),
    });
    if (!res.ok) {
      throw fail(res.status === 401 || res.status === 403 ? 'errAuth' : 'errHttp', { status: res.status }, res.status);
    }
    return res.json();
  }

  // Geçici hatalarda (429 / 5xx / ağ) üstel bekleme ile yeniden dener.
  async function apiRetry(cfg, endpoint, body, s) {
    let delay = 3000;
    for (let attempt = 1; ; attempt++) {
      checkAbort(s);
      try {
        return await api(cfg, endpoint, body);
      } catch (e) {
        const transient = e.status === 429 || e.status >= 500 || e.name === 'TypeError';
        if (!transient || attempt >= 5) throw e;
        emit(s, 'progress', M('rateLimited', { sec: Math.round(delay / 1000) }));
        await sleep(delay);
        delay *= 2;
      }
    }
  }

  // ---------- Liste ayrıştırma ----------
  function walk(node, visit) {
    if (Array.isArray(node)) { for (const n of node) walk(n, visit); return; }
    if (node && typeof node === 'object') {
      if (visit(node) === false) return;
      for (const k in node) walk(node[k], visit);
    }
  }

  function findFirst(root, key) {
    let found;
    walk(root, (n) => {
      if (found !== undefined) return false;
      if (typeof n[key] === 'string') { found = n[key]; return false; }
    });
    return found;
  }

  // Sorun giderme: bir öğenin içindeki, ada göre eşleşen metin alanlarını listeler.
  function collectKeys(root, re, limit = 8) {
    const out = [];
    walk(root, (n) => {
      if (out.length >= limit) return false;
      for (const k in n) if (re.test(k) && typeof n[k] === 'string') out.push(`${k}=${n[k]}`);
    });
    return out;
  }

  // Oynatma listesi kaydının kimliği: eski düzende setVideoId, yeni düzende watchEndpoint içinde playlistSetVideoId.
  const setIdOf = (node) => findFirst(node, 'setVideoId') || findFirst(node, 'playlistSetVideoId');

  // Eski (playlistVideoRenderer) ve yeni (lockupViewModel) düzenlerin ikisini de tanır.
  function extractItems(data) {
    const items = new Map();
    const add = (videoId, setVideoId, raw) => {
      if (!videoId || items.has(videoId)) return;
      const item = { videoId, setVideoId };
      Object.defineProperty(item, 'raw', { value: raw, enumerable: false });
      items.set(videoId, item);
    };
    walk(data, (n) => {
      if (n.playlistVideoRenderer) {
        const r = n.playlistVideoRenderer;
        add(r.videoId, r.setVideoId || setIdOf(r), r);
      }
      if (n.lockupViewModel) {
        const l = n.lockupViewModel;
        if ((!l.contentType || l.contentType === 'LOCKUP_CONTENT_TYPE_VIDEO') && /^[\w-]{11}$/.test(l.contentId || '')) {
          add(l.contentId, setIdOf(l), l);
        }
      }
      if (n.shortsLockupViewModel) {
        add(findFirst(n.shortsLockupViewModel, 'videoId'), setIdOf(n.shortsLockupViewModel), n.shortsLockupViewModel);
      }
    });
    return [...items.values()];
  }

  // Sonraki sayfa belirteci (listenin sonundaki continuationItemRenderer içinde).
  function nextToken(data) {
    let token = null;
    walk(data, (n) => {
      if (token) return false;
      if (n.continuationItemRenderer) token = findFirst(n.continuationItemRenderer, 'token') || null;
    });
    return token;
  }

  // Listenin tamamını okur.
  async function scan(cfg, s) {
    const browseId = s.task === 'likes' ? 'VLLL' : 'VLWL';
    const all = new Map();
    let data = await apiRetry(cfg, 'browse', { browseId }, s);
    let pages = 1;
    for (;;) {
      for (const it of extractItems(data)) if (!all.has(it.videoId)) all.set(it.videoId, it);
      s.total = all.size;
      emit(s, 'progress', M('scanning', { count: all.size }));
      const token = nextToken(data);
      if (!token || pages >= 2000) break;
      checkAbort(s);
      data = await apiRetry(cfg, 'browse', { continuation: token }, s);
      pages++;
    }
    s.queue = [...all.values()];
    const first = s.queue[0];
    logOnce(s, 'first-list', {
      list: s.task, total: s.total, pages, sample: first,
      idFields: first && collectKeys(first.raw, /videoid/i),
    });
    if (!s.queue.length) logOnce(s, 'empty-list', JSON.stringify(data).slice(0, 400));
  }

  // ---------- Silme ----------
  async function editPlaylist(cfg, s, playlistId, actions) {
    const r = await apiRetry(cfg, 'browse/edit_playlist', { playlistId, actions }, s);
    logOnce(s, `edit_playlist:${playlistId}`, JSON.stringify({ ...r, responseContext: undefined }).slice(0, 300));
    if (r.status && r.status !== 'STATUS_SUCCEEDED') throw new Error(r.status);
  }

  const removeAction = (i) => i.setVideoId
    ? { action: 'ACTION_REMOVE_VIDEO', setVideoId: i.setVideoId }
    : { action: 'ACTION_REMOVE_VIDEO_BY_VIDEO_ID', removedVideoId: i.videoId };

  // "Daha sonra izle": 50'şerli liste düzenleme isteği; reddedilirse tek tek dener.
  async function removeWatchLater(cfg, s, items) {
    for (const group of chunks(items, 50)) {
      checkAbort(s);
      try {
        await editPlaylist(cfg, s, 'WL', group.map(removeAction));
        group.forEach((i) => s.ok.add(i.videoId));
      } catch (e) {
        if (e.aborted) throw e;
        logOnce(s, 'WL-batch-error', e.message);
        for (const i of group) {
          checkAbort(s);
          try { await editPlaylist(cfg, s, 'WL', [removeAction(i)]); s.ok.add(i.videoId); }
          catch (e2) { if (e2.aborted) throw e2; logOnce(s, 'WL-single-error', e2.message); s.bad.add(i.videoId); }
        }
      }
      emit(s, 'progress', M('deleting'));
    }
  }

  // Beğeniler: video başına "beğeniyi geri al" isteği (3 eşzamanlı).
  // YouTube yanıtında likeStatus "INDIFFERENT" ise beğeni kalkmıştır.
  async function removeLikes(cfg, s, items) {
    let lastEmit = 0;
    for (const group of chunks(items, 3)) {
      checkAbort(s);
      const results = await Promise.allSettled(group.map(async (i) => {
        const r = await apiRetry(cfg, 'like/removelike', { target: { videoId: i.videoId } }, s);
        logOnce(s, 'removelike', JSON.stringify({ ...r, responseContext: undefined }).slice(0, 300));
        const st = findFirst(r, 'likeStatus');
        if (st && st !== 'INDIFFERENT') throw new Error(`likeStatus=${st}`);
      }));
      results.forEach((r, k) => {
        if (r.status === 'fulfilled') s.ok.add(group[k].videoId);
        else if (!s.aborted) { logOnce(s, 'like-error', r.reason?.message || String(r.reason)); s.bad.add(group[k].videoId); }
      });
      checkAbort(s);
      if (Date.now() - lastEmit > 1000) { lastEmit = Date.now(); emit(s, 'progress', M('unliking')); }
    }
  }

  // ---------- Tur ----------
  async function round(msg) {
    const s = sessions.get(msg.runId) || newSession(msg.runId, msg.task);
    sessions.set(s.id, s);
    if (s.busy) return;
    s.busy = true;
    try {
      const cfg = await waitForCfg();
      if (cfg.get('LOGGED_IN') === false) throw fail('errNotLoggedIn');

      if (!s.queue) {                       // 1. tur: listeyi oku
        await scan(cfg, s);
      } else {                              // sonraki turlar: BATCH kadar video kaldır
        const slice = s.queue.splice(0, BATCH);
        await (s.task === 'likes' ? removeLikes : removeWatchLater)(cfg, s, slice);
      }

      const finished = s.queue.length === 0;
      if (finished) sessions.delete(s.id);
      emit(s, 'roundDone', M(finished ? 'done' : 'working'), { finished });
    } catch (e) {
      sessions.delete(s.id);
      if (e.aborted) emit(s, 'roundDone', M('stopped'), { finished: true, aborted: true });
      else emit(s, 'error', e.k ? M(e.k, e.p) : { t: e.message || String(e) });
    } finally {
      s.busy = false;
    }
  }

  window.addEventListener('message', (ev) => {
    if (ev.source !== window || ev.origin !== location.origin) return;
    const d = ev.data;
    if (!d || d[TAG] !== 'req') return;
    if (d.cmd === 'abort') { const s = sessions.get(d.runId); if (s) s.aborted = true; }
    else if (d.cmd === 'round' && (d.task === 'likes' || d.task === 'watchLater')) round(d);
  });
})();
