(() => {
  'use strict';
  const project = 'https://sfiflidnsrdotoidvcmh.supabase.co';
  // This is the same public client key used by the project pages, not a server secret.
  const publicKey = 'sb_publishable_F9QbR2X9iJp62lf3aJnh8w_NXlYl3aD';
  const endpoint = project + '/rest/v1/rpc/get_repository_tiktok_test_config';
  const event = 'Lead';
  let requested = false;

  // Called once, after a confirmed insert, never on page load.
  window.TKConversion = async () => {
    if (requested) return;
    // Respect browser privacy preferences without adding controls to the application.
    const nav = window.navigator;
    if (nav?.globalPrivacyControl || ['1', 'yes'].includes(nav?.doNotTrack) || window.doNotTrack === '1') return;
    requested = true;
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
        return;
      }
      // The opaque-origin frame cannot inspect the application, its URL or its storage.
      const frame = document.createElement('iframe');
      frame.hidden = true;
      frame.title = 'TikTok 轉換統計';
      frame.referrerPolicy = 'no-referrer';
      frame.setAttribute('sandbox','allow-scripts');
      frame.src = 'conversion.html';
      frame.addEventListener('load', () => {
        frame.contentWindow?.postMessage({type:'lead', pixelId:id}, '*');
      }, {once:true});
      document.body.appendChild(frame);
    } catch (_) {
      // Conversion analytics must never block the LINE handoff or resubmit an order.
    }
  };
})();
