(() => {
  'use strict';

  const markerKey = 'tk-test-c:pending-success';
  const status = document.getElementById('tk-test-status');
  if (!status) return;
  const show = message => { status.textContent = message; };

  // Do not load the SDK or inspect the URL, storage, or form contents elsewhere.
  // The only permitted marker captures an explicit synthetic test in this tab.
  if (!location.pathname.endsWith('/success.html') || location.search || location.hash || document.referrer) {
    show('這個網址不符合測試條件。請回到首頁重新模擬送出。');
    return;
  }
  let marker;
  try {
    const stored = sessionStorage.getItem(markerKey);
    sessionStorage.removeItem(markerKey);
    marker = JSON.parse(stored);
  } catch (_) {
    show('無法確認本次測試。請回首頁重新操作。');
    return;
  }
  const age = Date.now() - (marker && marker.createdAt);
  if (marker?.kind !== 'synthetic' || !Number.isFinite(age) || age < 0 || age > 90000) {
    show('沒有新的模擬送出，本頁不會傳送 TikTok 事件。');
    return;
  }

  const project = 'https://sfiflidnsrdotoidvcmh.supabase.co';
  // This is the same public client key used by the project pages, not a server secret.
  const publicKey = 'sb_publishable_F9QbR2X9iJp62lf3aJnh8w_NXlYl3aD';
  const endpoint = project + '/rest/v1/rpc/get_repository_tiktok_test_config';
  const event = 'Lead';

  function sendTest(pixelId) {
    // The isolated test page has no other tags. Do not reuse an unknown pixel instance.
    if (window.ttq || window.TiktokAnalyticsObject) {
      show('偵測到其他 TikTok 標籤，本次未送出，以免重複。');
      return;
    }
    window.TiktokAnalyticsObject = 'ttq';
    const ttq = window.ttq = [];
    ttq.methods = [
      'page', 'track', 'identify', 'instances', 'debug', 'on', 'off',
      'once', 'ready', 'alias', 'group', 'enableCookie', 'disableCookie',
    ];
    ttq.setAndDefer = (target, method) => {
      target[method] = (...args) => target.push([method, ...args]);
    };
    for (const method of ttq.methods) ttq.setAndDefer(ttq, method);
    const src = 'https://analytics.tiktok.com/i18n/pixel/events.js';
    const target = [];
    target._u = src;
    ttq._i = {[pixelId]: target};
    ttq._t = {[pixelId]: Date.now()};
    ttq._o = {[pixelId]: {}};
    ttq.instance = id => {
      const instance = ttq._i[id] || [];
      for (const method of ttq.methods) ttq.setAndDefer(instance, method);
      return instance;
    };
    ttq.disableCookie();
    // No page(), identify(), properties, form data, order ID, or advertising query.
    ttq.instance(pixelId).track(event);
    const script = document.createElement('script');
    script.async = true;
    script.referrerPolicy = 'no-referrer';
    script.addEventListener('load', () => show('已觸發 Lead 測試。是否收到，請到 TikTok「測試事件」確認。'), {once: true});
    script.addEventListener('error', () => show('TikTok 腳本未載入。模擬完成，不會重複送出。'), {once: true});
    script.src = src + '?sdkid=' + encodeURIComponent(pixelId) + '&lib=ttq';
    document.head.append(script);
  }

  (async () => {
    show('已完成模擬，正在檢查測試像素設定…');
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {apikey: publicKey, 'Content-Type': 'application/json'},
        body: '{}',
        cache: 'no-store',
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        signal: AbortSignal.timeout(5500),
      });
      if (!response.ok) throw Error('config unavailable');
      const result = await response.json();
      const config = Array.isArray(result) && result.length === 1 ? result[0] : result;
      const id = config?.pixel_id;
      if (config?.enabled !== true || config.event_code !== event || typeof id !== 'string' || !/^[A-Z0-9]{10,30}$/.test(id)) {
        show('測試像素尚未啟用或未填 ID。本次沒有送出 TikTok 事件。');
        return;
      }
      sendTest(id);
    } catch (_) {
      show('目前無法讀取測試設定；模擬已完成，沒有送出 TikTok 事件。');
    }
  })();
})();
