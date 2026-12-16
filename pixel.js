(() => {
  'use strict';
  if (window.parent === window || document.referrer || location.search || location.hash) return;
  const event = 'Lead';
  const expectedParent = new URL(location.href).origin;
  window.addEventListener('message', e => {
    if (e.source !== window.parent || e.origin !== expectedParent || e.data?.type !== 'lead') return;
    const id = e.data.pixelId;
    if (typeof id !== 'string' || !/^[A-Z0-9]{10,30}$/.test(id)) return;
    sendLead(id);
  }, {once:true});

  function sendLead(pixelId) {
    if (window.ttq || window.TiktokAnalyticsObject) {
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
    script.src = src + '?sdkid=' + encodeURIComponent(pixelId) + '&lib=ttq';
    document.head.append(script);
  }
})();
