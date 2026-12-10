(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const view=new URLSearchParams(location.search).get('view')||'about';
  const config={
    about:{label:'관측소',title:'관측소',symbol:'◐',intro:'서재의 크기와 그 안에서 오가는 발걸음.'},
    diary:{label:'유성 기록',title:'유성 기록',symbol:'☄',intro:'일기와 잡담, 짧은 기록을 보관하는 공간.'},
    journal:{label:'궤도 문헌실',title:'궤도 문헌실',symbol:'◉',intro:'논문·저널·문헌을 읽고 정리한 기록을 모으는 공간.'}
  }[view];
  if (!config) { location.replace('index.html'); return; }
  $('aux-label').textContent=config.label;
  $('aux-title').textContent=config.title;
  $('aux-symbol').textContent=config.symbol;
  $('aux-intro').textContent=config.intro;
  document.title=`${config.title} · 해체된 의미의 서재`;
  $('seo-description')?.setAttribute('content',config.intro);
  $('seo-canonical')?.setAttribute('href',new URL(`auxiliary.html?view=${encodeURIComponent(view)}`,location.href).href);
  const content=$('aux-content');
  async function readJson(path) {
    const r=await fetch(path,{cache:'no-store'});
    if (!r.ok) throw new Error(`${path}: ${r.status}`);
    return r.json();
  }
  const format=n=>Number(n||0).toLocaleString('ko-KR');

  function staticStatsHtml(s) {
    const cats=Array.isArray(s.categories)?s.categories:[];
    const recent=Array.isArray(s.recent)?s.recent:[];
    const hist=Array.isArray(s.history)?s.history:[];
    const maxCat=Math.max(1,...cats.map(x=>x.books||0));
    const growth=hist.length>1?(()=>{
      const prev=hist[hist.length-2],last=hist[hist.length-1];
      return `<div class="obs-change">${esc(prev.date)} 이후 <b>도서 ${last.books-prev.books>=0?'+':''}${format(last.books-prev.books)}권</b> · <b>강의 ${last.lectures-prev.lectures>=0?'+':''}${format(last.lectures-prev.lectures)}강</b></div>`;
    })():`<div class="obs-change">${esc(hist[0]?.date||'')} 기준점부터 기록 중</div>`;
    return `<section class="obs-section" aria-label="서재 통계">
      <div class="obs-section-head"><small>LIBRARY CENSUS</small><h2>서재의 크기</h2><span>${esc(s.generatedAt?.slice(0,10)||'')} 갱신</span></div>
      <div class="obs-metrics">
        <div><small>공개 도서</small><strong>${format(s.books)}</strong><span>권</span></div>
        <div><small>전체 강의</small><strong>${format(s.lectures)}</strong><span>편</span></div>
        <div><small>본문 분량</small><strong>${format(s.characters)}</strong><span>자 · 공백 제외, 추정</span></div>
      </div>
      <div class="obs-lower">
        <section class="obs-piece"><h3>서가별 분포</h3>${cats.length?cats.map(c=>`<div class="obs-category"><div><span>${esc(c.name)}</span><b>${format(c.books)}권 · ${format(c.lectures)}편</b></div><div class="obs-category-track"><i style="width:${Math.max(1,100*(c.books||0)/maxCat).toFixed(2)}%"></i></div></div>`).join(''):'<p>아직 공개된 책이 없습니다.</p>'}</section>
        <section class="obs-piece"><h3>최근 갱신된 책</h3>${recent.length?recent.slice(0,6).map(r=>`<a class="obs-recent" href="book.html?series=${encodeURIComponent(r.id)}"><span>${esc(r.title)}</span><small>${esc(r.updated||'날짜 미기록')} · ${format(r.lectures)}편</small></a>`).join(''):'<p>등록된 책이 없습니다.</p>'}</section>
      </div>
      <div class="obs-growth"><small>GROWTH LOG</small>${growth}<p>Wizard에서 원고를 저장할 때 갱신되는 간단한 기록이야. 과거 수치는 소급 생성하지 않아.</p></div>
    </section>`;
  }

  async function visitorsHtml() {
    const container=document.querySelector('#observatory-visitors');
    if (!container) return;
    let cfg;
    try { cfg=await readJson('analytics.json'); } catch (_) {}
    if (cfg?.provider!=='goatcounter'||!/^[a-z0-9][a-z0-9-]{1,62}$/.test(cfg.siteCode||'')) {
      container.innerHTML='<div class="obs-visitors-empty">방문 집계 준비 중 <span>외부 집계 연결 전</span></div>';
      return;
    }
    const base=`https://${cfg.siteCode}.goatcounter.com/counter/TOTAL.json`;
    const day=new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Seoul'});
    const getCount=async url=>{
      const r=await fetch(url,{cache:'no-store'});
      if(!r.ok) throw new Error(String(r.status));
      const d=await r.json();
      return String(d.count??'—');
    };
    try {
      const [all,today]=await Promise.all([getCount(base),getCount(`${base}?start=${day}&end=${day}`)]);
      container.innerHTML=`<div class="obs-visitor-number"><small>누적 전체 방문 기록</small><strong>${esc(all)}</strong></div><div class="obs-visitor-number"><small>오늘의 전체 방문 기록</small><strong>${esc(today)}</strong></div><p>익명 브라우저 집계 · 누락 또는 중복 가능 · 통계 반영에 최대 수 시간 지연</p>`;
    } catch (_) {
      container.innerHTML='<div class="obs-visitors-empty">방문 통계를 불러오지 못했어. <span>공개 카운터 설정·브라우저 차단 여부를 확인해 줘. 신규 집계는 반영까지 시간이 걸릴 수 있어.</span></div>';
    }
  }

  async function showAbout() {
    const [info,stats]=await Promise.all([
      readJson('about.json').catch(()=>null),readJson('observatory-data.json').catch(()=>null)
    ]);
    const intro=info?`<article class="aux-card"><small>서재 소개</small><h2>${esc(info.libraryTitle||'해체된 의미의 서재')}</h2><p>${esc(info.libraryDescription||'')}</p></article>`:'';
    const manifesto=info?`<article class="aux-card manifesto-card"><small>서재의 문구</small><div class="manifesto-copy">${(info.manifesto||[]).map(x=>x?`<p>${esc(x)}</p>`:'<div class="manifesto-gap"></div>').join('')}</div></article>`:'';
    const author=info?`<article class="aux-card"><small>저자</small><h2>${esc(info.author||'저자')}</h2><p>${esc(info.bio||'')}</p></article>`:'';
    content.innerHTML=`<nav class="obs-switch" role="tablist" aria-label="관측소 보기">
       <button type="button" id="obs-tab-intro" class="obs-switch-dot is-active" role="tab" aria-selected="true" aria-controls="obs-pane-intro" title="서재와 저자 소개"><span class="obs-dot-icon">◉</span><span>소개</span></button>
       <button type="button" id="obs-tab-stats" class="obs-switch-dot" role="tab" aria-selected="false" aria-controls="obs-pane-stats" title="서재 통계"><span class="obs-dot-icon">◌</span><span>통계</span></button>
      </nav><div id="obs-pane-intro" class="obs-pane" role="tabpanel" aria-labelledby="obs-tab-intro">${intro}${manifesto}${author}</div>
      <div id="obs-pane-stats" class="obs-pane" role="tabpanel" aria-labelledby="obs-tab-stats" hidden>
      ${stats?staticStatsHtml(stats):'<div class="obs-empty">통계를 준비하고 있어. Wizard에서 ‘관측소 갱신’을 실행해 줘.</div>'}
      <section class="obs-section obs-visitors"><div class="obs-section-head"><small>VISITORS</small><h2>서재를 찾아온 사람들</h2></div><div id="observatory-visitors" class="obs-visitor-grid"><div class="obs-visitors-empty">관측 중…</div></div></section></div>`;
    const tabs=[document.getElementById('obs-tab-intro'),document.getElementById('obs-tab-stats')];
    const panes=[document.getElementById('obs-pane-intro'),document.getElementById('obs-pane-stats')];
    function selectTab(index){
      tabs.forEach((tab,i)=>{ tab.classList.toggle('is-active',i===index);tab.setAttribute('aria-selected',String(i===index)); tab.tabIndex=i===index?0:-1;panes[i].hidden=i!==index; });
    }
    tabs.forEach((tab,i)=>{
      tab.addEventListener('click',()=>selectTab(i));
      tab.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();const next=(i+(e.key==='ArrowRight'?1:-1)+2)%2;selectTab(next);tabs[next].focus();}});
    });
    visitorsHtml();
  }
  async function showCollection() {
    try {
      const lib=await readJson('library.json');
      const rows=(await Promise.all((lib.series||[]).map(async item=>{
        try {return {item,meta:await readJson(item.meta)};}catch(_){return null;}
      }))).filter(Boolean).filter(({meta})=>meta.publish!=='draft' && (meta.kind===view||meta.section===view));
      content.innerHTML=rows.length?rows.map(({meta})=>`<a class="aux-card" href="book.html?series=${encodeURIComponent(meta.id)}"><small>${esc((meta.kind||view).toUpperCase())}</small><h2>${esc(meta.title)}</h2><p>${esc(meta.description||'')}</p></a>`).join(''):`<div class="aux-empty">아직 공개된 ${view==='diary'?'일기':'문헌 노트'}가 없습니다.</div>`;
    } catch(e) { content.textContent=`목록을 열 수 없어: ${e.message}`; }
  }
  if (view==='about') showAbout(); else showCollection();
})();
