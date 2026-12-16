(() => {
  'use strict';
  const project = 'https://sfiflidnsrdotoidvcmh.supabase.co';
  // This is the same public client key used by the project pages, not a server secret.
  const publicKey = 'sb_publishable_F9QbR2X9iJp62lf3aJnh8w_NXlYl3aD';
  const endpoint = project + '/rest/v1/rpc/get_repository_tiktok_test_config';
  const event = 'Lead';
  function canMeasure() {
    const nav = window.navigator;
    return !nav.globalPrivacyControl && !['1','yes'].includes(nav.doNotTrack) && window.doNotTrack !== '1';
  }

  // Never load a third party in local previews, embeds or unprotected form layouts.
  if (window.top !== window || location.protocol !== 'https:' ||
      !document.querySelector('#c-application[data-private-controls]') ||
      window.TKConversion || window.ttq || window.TiktokAnalyticsObject || !canMeasure()) return;

  // One TikTok base tag for the main document. Commands queue while the SDK is loading.
  function install(id) {
    const tag = 'ttq';
    window.TiktokAnalyticsObject = tag;
    const ttq = window[tag] = [];
    ttq.methods = ['page','track','identify','instances','debug','on','off','once',
      'ready','alias','group','enableCookie','disableCookie','holdConsent','revokeConsent','grantConsent'];
    ttq.setAndDefer = (target,method) => {
      target[method] = (...args) => target.push([method,...args]);
    };
    for (const method of ttq.methods) ttq.setAndDefer(ttq,method);
    ttq.instance = pixelId => {
      const queue = ttq._i[pixelId] || [];
      for (const method of ttq.methods) ttq.setAndDefer(queue,method);
      return queue;
    };
    ttq.load = (pixelId,options) => {
      const src = 'https://analytics.tiktok.com/i18n/pixel/events.js';
      ttq._i = {[pixelId]:[]};
      ttq._i[pixelId]._u = src;
      ttq._t = {[pixelId]:Date.now()};
      ttq._o = {[pixelId]:options || {}};
      const script = document.createElement('script');
      script.async = true;
      script.referrerPolicy = 'no-referrer';
      script.src = src + '?sdkid=' + encodeURIComponent(pixelId) + '&lib=' + tag;
      document.head.appendChild(script);
    };
    ttq.load(id);
    ttq.disableCookie();
    ttq.page();
  }

  async function initialize() {
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {apikey: publicKey, 'Content-Type': 'application/json'},
        body: '{}',
        cache: 'no-store',
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        signal: globalThis.AbortSignal?.timeout?.(5500),
      });
      if (!response.ok) throw Error('config unavailable');
      const result = await response.json();
      const config = Array.isArray(result) && result.length === 1 ? result[0] : result;
      const id = config?.pixel_id;
      if (config?.enabled !== true || config.event_code !== event || typeof id !== 'string' || !/^[A-Z0-9]{10,30}$/.test(id)) {
        return false;
      }
      if (!canMeasure() || window.ttq || window.TiktokAnalyticsObject) return false;
      install(id);
      return true;
    } catch (_) {
      // A blocked or unavailable pixel is not an order failure.
      return false;
    }
  }

  const ready = initialize();
  let confirmed = false;
  // Only lead.js calls this, after the database confirms the insert.
  window.TKConversion = async () => {
    if (confirmed || !canMeasure()) return;
    confirmed = true;
    if (await ready && canMeasure()) {
      // No identify() calls, form fields, order identifiers or custom event properties.
      window.ttq.track(event);
    }
  };
})();
