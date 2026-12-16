(() => {
  'use strict';
  const SUPABASE_URL = 'https://sfiflidnsrdotoidvcmh.supabase.co';
  const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_F9QbR2X9iJp62lf3aJnh8w_NXlYl3aD';
  const api = SUPABASE_URL + '/rest/v1/';
  const headers = {apikey: SUPABASE_PUBLISHABLE_KEY, 'Content-Type':'application/json'};
  // Keep both the application and LINE summary out of document-level form scanning.
  // The form stays usable in older webviews; there we skip the marketing SDK.
  const application = document.getElementById('c-application');
  const styles = application.attachShadow && document.querySelector('link[rel="stylesheet"]');
  let privateUI = null;
  if (styles) {
    const content = document.createElement('div');
    content.className = 'jade';
    const sheet = styles.cloneNode();
    try { privateUI = application.attachShadow({mode:'closed'}); } catch (_) {}
    if (privateUI) {
      content.append(...application.childNodes);
      privateUI.append(sheet,content);
      application.setAttribute('data-private-controls','');
    }
  }
  const byId = id => privateUI?.getElementById(id) || document.getElementById(id);
  const form = byId('lead-form');
  const submit = byId('submit-button');
  const back = byId('c-return-to-estimate');
  const status = byId('form-status');
  const line = byId('line-add-button');
  const warning = [...form.querySelectorAll('input[name="warning_account"]')];
  const bands = [...byId('c-amount-options').querySelectorAll('button[data-amount]')];
  const controls = [...bands, byId('name'), byId('age'), byId('phone'), ...warning];
  const values = bands.map(b => b.getAttribute('data-amount'));
  let selected = '', lastAmount = 0, pending = false, completed = false;
  let submittedApplicantName = '', submittedId = '', retryId, lineRequest;

  // Keep the original advertising identifiers with D only, never the form fields in the URL.
  function attribution() {
    const source = new URL(window.location.href);
    const params = new URLSearchParams(source.search);
    source.search = '';
    source.hash = '';
    const aliases = {adgroup_id:'adset_id', ad_group_id:'adset_id', ad_set_id:'adset_id',
      adsetid:'adset_id', campaignid:'campaign_id', adid:'ad_id'};
    const keys = ['utm_source','utm_medium','utm_campaign','utm_content','utm_term','source','ttclid',
      'campaign_id','adset_id','ad_id','ad_name','placement','site_source_name',...Object.keys(aliases)];
    for (const key of keys) {
      const value = params.get(key)?.trim();
      const field = aliases[key] || key;
      if (value && !source.searchParams.has(field)) source.searchParams.set(field,value.slice(0,512));
    }
    const platform = (params.get('utm_source') || params.get('source') || '').trim();
    const tikTok = params.get('ttclid') || /^(tk|tt|tik[-_ ]?tok)$/i.test(platform);
    return {source_url:source.href,traffic_source:tikTok ? 'TikTok' : platform.slice(0,80) || null};
  }
  function detectClientDevice(userAgent) {
    var ua = String(userAgent || '');
    if (/iPad|Tablet/i.test(ua)) return '平板';
    if (/iPhone|iPod/i.test(ua)) return '手機（iPhone）';
    if (/Android/i.test(ua)) return /Mobile/i.test(ua) ? '手機（Android）' : '平板（Android）';
    if (/Windows/i.test(ua)) return '桌機（Windows）';
    if (/Macintosh|Mac OS X/i.test(ua)) return '桌機（macOS）';
    if (/Linux/i.test(ua)) return '桌機（Linux）';
    return '其他設備';
  }

  function detectClientBrowser(userAgent) {
    var ua = String(userAgent || '');
    if (/TikTok|musical\.ly|BytedanceWebview/i.test(ua)) return 'TikTok 內建瀏覽器';
    if (/FBAN|FBAV|FB_IAB/i.test(ua)) return 'Facebook 內建瀏覽器';
    if (/Instagram/i.test(ua)) return 'Instagram 內建瀏覽器';
    if (/Line\//i.test(ua)) return 'LINE 內建瀏覽器';
    if (/Edg\//i.test(ua)) return 'Microsoft Edge';
    if (/CriOS\//i.test(ua)) return 'Google Chrome（iOS）';
    if (/Chrome\//i.test(ua)) return 'Google Chrome';
    if (/FxiOS\//i.test(ua)) return 'Firefox（iOS）';
    if (/Firefox\//i.test(ua)) return 'Firefox';
    if (/Safari\//i.test(ua)) return 'Safari';
    return '其他瀏覽器';
  }
  // Older in-app browsers may not implement AbortSignal.timeout.
  function timeout(ms) {
    if (typeof AbortSignal !== 'undefined' && AbortSignal.timeout) return AbortSignal.timeout(ms);
    if (typeof AbortController === 'undefined') return undefined;
    const controller = new AbortController();
    setTimeout(() => controller.abort(), ms);
    return controller.signal;
  }
  async function readLine() {
    const r = await fetch(api+'site_settings?id=eq.1&select=line_url,line_id',{
      headers, credentials:'omit', cache:'no-store', signal:timeout(6500)
    });
    if (!r.ok) throw new Error('LINE unavailable');
    const [row] = await r.json();
    const url = new URL(row.line_url);
    if (url.protocol !== 'https:' || url.username || url.password || url.port ||
        !['lin.ee','line.me','www.line.me'].includes(url.hostname)) throw new Error('Invalid LINE URL');
    line.href = url.href;
    line.hidden = false;
    byId('line-retry').hidden = true;
    const id = url.hostname === 'lin.ee' ? '' : String(row.line_id || '').trim();
    byId('line-id-text').textContent = id;
    byId('line-id-label').hidden = !id;
    byId('line-state').textContent = '';
  }

  function loadLine() {
    if (lineRequest) return;
    byId('line-retry').hidden = true;
    byId('line-state').textContent = '正在取得 LINE 連結…';
    lineRequest = readLine().catch(() => {
      byId('line-state').textContent = '暫時無法取得 LINE 連結。請重試，不用重新送件。';
      byId('line-retry').hidden = false;
      lineRequest = null;
    });
  }
  byId('line-retry').addEventListener('click',loadLine);
  const rejected = () => warning.some(input => input.checked && input.value === '警示戶');
  function render() {
    for (const b of bands) b.setAttribute('aria-pressed', String(selected === b.getAttribute('data-amount')));
    byId('selected-amount').textContent = selected;
    submit.disabled = pending || completed || rejected() || !values.includes(selected);
    back.disabled = pending;
    for (const c of controls) c.disabled = pending;
    form.setAttribute('aria-busy', String(pending));
  }
  for (const b of bands) b.addEventListener('click', () => {
    if (pending || completed) return;
    selected = b.getAttribute('data-amount');
    render();
  });
  function viewForm(open) {
    byId('calculator').hidden = open;
    byId('c-estimate-header').hidden = open;
    byId('c-application').hidden = !open;
    byId('application').hidden = !open;
    (open ? byId('form-title') : byId('apply')).focus({preventScroll:true});
    window.scrollTo(0,0);
  }
  byId('apply').addEventListener('click', () => {
    if (pending || completed) return;
    const amount = Number(byId('amount').value);
    if (lastAmount !== amount) {
      selected = values[amount <= 200000 ? 0 : amount <= 300000 ? 1 : amount <= 500000 ? 2 : 3];
      lastAmount = amount;
    }
    render();
    viewForm(true);
    loadLine();
  });
  back.addEventListener('click', () => {
    if (pending) return;
    if (completed) return window.location.reload();
    viewForm(false);
  });

  byId('age').addEventListener('input', e => {
    e.target.value = e.target.value.replace(/\D/g,'').slice(0,3);
  });
  for (const input of warning) input.addEventListener('change', () => {
    const blocked = rejected();
    byId('warning-help').classList.toggle('is-rejected',blocked);
    byId('warning-help').textContent = blocked ? '警示戶或告誡戶目前無法送出申請。' : '本服務目前不受理警示戶或告誡戶申請。';
    form.querySelector('[data-error-for="warning_account"]').textContent = '';
    render();
  });
  function collect() {
    status.textContent = '';
    const data = new FormData(form);
    const field = key => String(data.get(key) || '').trim();
    const name = field('name'), phone = field('phone'), age = field('age');
    const errors = {
      name: !name && '請填寫姓名。',
      age: (!/^\d{1,3}$/.test(age) || Number(age)<1 || Number(age)>120) && '請填寫正確年齡。',
      phone: !phone && '請填寫手機號碼。',
      warning_account: field('warning_account') !== '非警示戶' && '請確認是否為警示戶/告誡戶。'
    };
    let invalid = false;
    for (const [key,error] of Object.entries(errors)) {
      form.querySelector('[data-error-for="'+key+'"]').textContent = error || '';
      if (key !== 'warning_account') byId(key).classList.toggle('invalid',Boolean(error));
      if (error) invalid = true;
    }
    if (invalid || rejected() || !values.includes(selected)) return null;
    const ua = navigator.userAgent || '';
    return {
      name,phone,age,city:'',id_number:'',line_id:'',
      q1_existing_loan:'',q2_bank_status:field('warning_account'),q3_amount_needed:selected,
      q4_foreign_currency_account:'',business_type:'loan',landing_variant:'C',
      ...attribution(), user_agent:ua,device_type:detectClientDevice(ua),browser_name:detectClientBrowser(ua)
    };
  }
  function newId() {
    if (window.crypto.randomUUID) return window.crypto.randomUUID();
    const bytes = window.crypto.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6] & 15) | 64;
    bytes[8] = (bytes[8] & 63) | 128;
    return Array.from(bytes,(b,i) => ([4,6,8,10].includes(i)?'-':'')+b.toString(16).padStart(2,'0')).join('');
  }
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (pending || completed || submit.disabled || byId('application').hidden) return;
    const payload = collect();
    if (!payload) return;
    pending = true;
    submit.textContent = '資料送出中，請稍候';
    render();
    try {
      // Reuse the primary key after an ambiguous timeout. Never count a conflict as success.
      if (!retryId) retryId = newId();
      payload.id = retryId;
      const response = await fetch(api+'leads',{
        method:'POST',headers:{...headers,Prefer:'return=minimal'},
        body:JSON.stringify(payload), credentials:'omit', signal:timeout(15000)
      });
      if (!response.ok) throw new Error('Insert failed');
    } catch (_) {
      pending = false;
      render();
      status.textContent = '未能確認送出，資料仍保留在頁面中。請確認網路後再試。';
      submit.textContent = '重新送出資料';
      return;
    }
    submittedId = payload.id;
    submittedApplicantName = payload.name;
    completed = true;
    pending = false;
    back.disabled = false;
    byId('success-amount').textContent = selected;
    byId('line-name-to-send').textContent = submittedApplicantName;
    byId('application-layout').hidden = true;
    const success = byId('success-panel');
    success.hidden = false;
    success.focus({preventScroll:true});
    window.scrollTo(0,0);
    if (!lineRequest) loadLine();
    Promise.resolve().then(() => window.TKConversion?.()).catch(() => {});
  });

  const copyLineNameStatus = byId('copy-line-name-status');
  async function copyApplicantName() {
    var name = submittedApplicantName;
    if (!name) {
      if (copyLineNameStatus) copyLineNameStatus.textContent = '請先確認姓名後再加入 LINE。';
      return false;
    }

    var copied = false;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(name);
        copied = true;
      }
    } catch (error) { /* use the fallback below */ }

    if (!copied) {
      try {
        var textarea = document.createElement('textarea');
        textarea.value = name;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        (privateUI || document.body).appendChild(textarea);
        textarea.select();
        copied = document.execCommand('copy');
        textarea.remove();
      } catch (error) { copied = false; }
    }

    if (copyLineNameStatus) {
      copyLineNameStatus.textContent = copied
        ? '姓名已複製，進入 LINE 後貼上並發送。'
        : '請進入 LINE 後手動輸入並發送上方姓名。';
    }
    return copied;
  }
  byId('copy-line-name-button').addEventListener('click',copyApplicantName);
  let marked = false;
  line.addEventListener('click', () => {
    if (!completed || line.hidden) return;
    copyApplicantName();
    if (marked) return;
    marked = true;
    fetch(api+'rpc/mark_line_clicked',{
      method:'POST',headers,body:JSON.stringify({lead_id:submittedId}),keepalive:true,credentials:'omit'
    }).then(response=>{marked=response.ok}).catch(()=>{marked=false});
  });
})();
