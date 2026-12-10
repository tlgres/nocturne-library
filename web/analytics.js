/* Optional, privacy-conscious page and lecture counts; inactive until configured. */
(() => {
  'use strict';
  const api = globalThis.NocturnAnalytics = {trackLecture};
  let ready = false;
  let lastLecture = '';
  let queue = [];
  function safePart(value) { return encodeURIComponent(String(value ?? '').slice(0,120)); }
  function track(path,title) {
    if (!ready) { queue.push({path,title}); return; }
    try { globalThis.goatcounter.count({path,title}); } catch (_) { /* analytics never blocks reading */ }
  }
  function trackLecture(seriesId, lectureId, title) {
    const key = `${seriesId}/${lectureId}`;
    if (key === lastLecture) return;
    lastLecture = key;
    track(`/read/${safePart(seriesId)}/${safePart(lectureId)}`,String(title||'강의 열람'));
  }
  function pageName() {
    return location.pathname.split('/').pop() || 'index.html';
  }
  async function init() {
    let cfg;
    try { const r=await fetch('analytics.json',{cache:'no-store'}); if (!r.ok) return; cfg=await r.json(); } catch (_) { return; }
    if (cfg.provider !== 'goatcounter' || !/^[a-z0-9][a-z0-9-]{1,62}$/.test(cfg.siteCode || '')) return;
    globalThis.goatcounter = {no_onload:true,no_events:true,endpoint:`https://${cfg.siteCode}.goatcounter.com/count`};
    const script=document.createElement('script');
    script.src='https://gc.zgo.at/count.js'; script.async=true;
    script.onload=()=>{
      if (typeof globalThis.goatcounter?.count !== 'function') return;
      ready=true;
      // A tab's navigation inside the library is one visit, not five visits.
      try {
        const key='nocturn:analytics:site-visit:v1';
        if (sessionStorage.getItem(key)!=='1') { track('/site','서재 방문'); sessionStorage.setItem(key,'1'); }
      } catch (_) { track('/site','서재 방문'); }
      track(`/page/${safePart(pageName())}`, document.title);
      for (const e of queue) track(e.path,e.title);
      queue=[];
    };
    script.onerror=()=>{queue=[];};
    document.head.appendChild(script);
  }
  init();
})();
