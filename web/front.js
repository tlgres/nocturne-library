(() => {
  'use strict';

  const $ = id => document.getElementById(id);
  const ui = {
    ring:$('ring'), scene:$('ring-scene'), dots:$('ring-dots'), prev:$('ring-prev'), next:$('ring-next'),
    title:$('category-title'), en:$('category-en'), description:$('category-description'), stats:$('category-stats'),
    enter:$('enter-shelf'), constellation:$('constellation-host'), satellites:$('satellite-field'), nebula:$('focus-nebula'),
    panel:$('nav-panel'), panelTitle:$('nav-panel-title'), panelKicker:$('nav-panel-kicker'), searchView:$('panel-search'), recentView:$('panel-recent'), allView:$('panel-all'),
    search:$('library-search'), searchResults:$('search-results'), recentResults:$('recent-results'), allCategories:$('all-categories'),
    farStars:$('far-stars'), midStars:$('mid-stars'), nearStars:$('near-stars'),
    portal:$('portal-panel'), portalSymbol:$('portal-panel-symbol'), portalLabel:$('portal-panel-label'), portalTitle:$('portal-panel-title'), portalContent:$('portal-panel-content'), portalMore:$('portal-panel-more'),
    liteHome:$('lite-home'), liteCategories:$('lite-category-grid'), liteRecent:$('lite-recent-list'),
    entrance:$('entrance-overlay'), entranceEnter:$('entrance-enter'), entranceTitle:$('entrance-title'), entranceNotice:$('entrance-notice')
  };

  const state = {
    categories:[], series:[], index:6, angle:0, searchPage:0, recentPage:0,
    dragging:false, dragMoved:false, dragStartX:0, dragStartAngle:0, dragStartIndex:-1, lastWheel:0,
    constellationToken:0, parallaxRAF:0, frontMode:'full', starsReady:false
  };

  const descriptions = {
    'basic-med':'인체의 구조와 기능, 병태생리와 기초 의생명과학을 다루는 서가.',
    'clin-med':'환자와 질병, 진단과 치료를 중심으로 임상의학을 읽는 서가.',
    'science':'물질과 생명, 자연의 법칙을 따라가는 과학 강의의 서가.',
    'math-cs':'수학적 구조와 계산, 알고리즘과 컴퓨터의 언어를 다루는 서가.',
    'language':'언어의 구조와 사용, 외국어와 언어학을 함께 탐색하는 서가.',
    'history':'시간과 장소, 문명과 지리의 층위를 따라가는 서가.',
    'philosophy':'개념과 논증, 사상과 세계관을 길게 사유하는 서가.',
    'religion':'종교와 신화, 신비주의와 초월의 언어를 다루는 서가.',
    'law':'법과 규칙, 제도와 권리의 구조를 읽는 서가.',
    'pol-econ':'권력과 시장, 국가와 경제의 움직임을 살피는 서가.',
    'soc-edu':'사회와 집단, 교육과 제도의 작동 방식을 다루는 서가.',
    'culture':'교양과 취향, 생활의 기술과 처세를 가볍고 넓게 다루는 서가.'
  };

  const zodiacGlyphs = ['♈','♉','♊','♋','♌','♍','♎','♏','♐','♑','♒','♓'];
  const categoryColors = ['#a9c7d6','#8eb4cf','#8aa7b6','#aa91c7','#a38fc0','#9db9ac','#9d91d2','#c5a373','#a8a0c8','#c89a9f','#829eb0','#bc92ae'];
  const constellationNames = { 'Capricorn':'capricorn', 'Scorpio':'scorpio' };
  const satellitePositions = [
    {x:-178,y:-76,tilt:-5,dx:7,dy:-8,d:18},
    {x:176,y:-80,tilt:5,dx:-8,dy:7,d:21},
    {x:-218,y:34,tilt:-7,dx:9,dy:6,d:24},
    {x:216,y:40,tilt:7,dx:-7,dy:-8,d:19},
    {x:-132,y:112,tilt:-3,dx:6,dy:-7,d:22},
    {x:136,y:116,tilt:4,dx:-8,dy:6,d:26}
  ];

  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const fetchJson = async url => { const r=await fetch(url,{cache:'no-store'}); if(!r.ok) throw new Error(`${url}: ${r.status}`); return r.json(); };
  const cyclicDistance = (a,b,n) => { const d=Math.abs(a-b); return Math.min(d,n-d); };
  const normalizedIndex = i => ((i % state.categories.length)+state.categories.length)%state.categories.length;

  async function boot() {
    try { state.frontMode = localStorage.getItem('nocturne:front-mode:v1') === 'lite' ? 'lite' : 'full'; } catch(e) { state.frontMode = 'full'; }
    const [cats, library, about] = await Promise.all([fetchJson('categories.json'), fetchJson('library.json'), fetchJson('about.json').catch(()=>({}))]);
    state.categories = cats.categories || [];
    state.series = (await Promise.all((library.series || []).map(async item => { const data=await fetchJson(item.meta); data.lectures=(data.lectures||[]).filter(l=>l.publish!=='draft'); return {...item,data}; }))).filter(item => item.data?.publish !== 'draft');
    const saved = localStorage.getItem('nocturne:front-category:v1');
    const fromSaved = state.categories.findIndex(x => x.slug === saved);
    state.index = fromSaved >= 0 ? fromSaved : Math.max(0,state.categories.findIndex(x => x.slug === 'philosophy'));
    buildRing();
    bind();
    renderLiteHome();
    applyFrontMode(state.frontMode, false);
    select(state.index, false);
    renderAllCategories();
    renderRecentPanel();
    setupEntrance(about);
  }

  function setupEntrance(about={}) {
    if(!ui.entrance) return;
    if(ui.entranceTitle && about.libraryTitle) ui.entranceTitle.textContent=about.libraryTitle;
    const notice=String(about.entranceNotice||'').trim();
    if(ui.entranceNotice){ ui.entranceNotice.textContent=notice; ui.entranceNotice.hidden=!notice; }
    let seen=false; try{seen=sessionStorage.getItem('nocturne:front-entered:v1')==='1'}catch(e){}
    if(state.frontMode==='lite' || seen){ ui.entrance.hidden=true; return; }
    ui.entrance.hidden=false; ui.entrance.setAttribute('aria-hidden','false');
    const enter=()=>{
      if(ui.entrance.classList.contains('opening')) return;
      ui.entrance.classList.add('opening');
      try{sessionStorage.setItem('nocturne:front-entered:v1','1')}catch(e){}
      setTimeout(()=>{ui.entrance.hidden=true;ui.entrance.setAttribute('aria-hidden','true');},1450);
    };
    ui.entranceEnter?.addEventListener('click',enter,{once:true});
    ui.entrance.addEventListener('click',e=>{if(e.target===ui.entrance || e.target.classList.contains('entrance-door')) enter();});
  }

  function buildRing() {
    const n=state.categories.length;
    ui.ring.innerHTML=state.categories.map((cat,i)=>`<button class="ring-item" type="button" data-index="${i}" style="--accent:${categoryColors[i % categoryColors.length]};transform:rotateY(${i*360/n}deg) translateZ(var(--ring-radius))">
      <span class="ring-copy"><strong>${esc(cat.ko)}</strong><em>${esc(cat.en)}</em></span></button>`).join('');
    ui.dots.innerHTML=state.categories.map((cat,i)=>`<button class="ring-dot" type="button" data-index="${i}" aria-label="${esc(cat.ko)}"></button>`).join('');
  }

  function closestTargetAngle(index) {
    const n=state.categories.length;
    const canonical = -index * 360/n;
    const candidates=[canonical-360,canonical,canonical+360,canonical+720,canonical-720];
    return candidates.reduce((best,x)=>Math.abs(x-state.angle)<Math.abs(best-state.angle)?x:best,candidates[0]);
  }

  function select(index, animate=true) {
    if (!state.categories.length) return;
    state.index=normalizedIndex(index);
    state.angle=closestTargetAngle(state.index);
    ui.ring.classList.toggle('no-animate',!animate);
    ui.ring.style.transform=`rotateY(${state.angle}deg)`;
    requestAnimationFrame(()=>ui.ring.classList.remove('no-animate'));
    updateVisibility();
    updateFocus();
    localStorage.setItem('nocturne:front-category:v1',state.categories[state.index].slug);
  }

  function updateVisibility() {
    const n=state.categories.length;
    ui.ring.querySelectorAll('.ring-item').forEach((el,i)=>{
      const d=cyclicDistance(i,state.index,n);
      el.classList.toggle('is-focus',d===0);
      el.classList.toggle('is-adjacent',d===1);
      el.classList.toggle('is-near',d===2);
      el.classList.toggle('is-far',d>2);
      el.tabIndex=d<=2?0:-1;
    });
    ui.dots.querySelectorAll('.ring-dot').forEach((el,i)=>el.classList.toggle('active',i===state.index));
  }

  function seriesForCategory(slug) { return state.series.filter(s=>s.data.category===slug && !['diary','journal'].includes(s.data.kind)); }
  function stampOf(s) {
    const raw=s.data.updatedAt || s.data.createdAt || s.data.publishedAt || '';
    const t=raw?Date.parse(raw):NaN;
    return Number.isFinite(t)?t:0;
  }
  function sortedRecent(items) { return [...items].sort((a,b)=>stampOf(b)-stampOf(a) || state.series.indexOf(b)-state.series.indexOf(a)); }

  function renderLiteHome() {
    if(!ui.liteCategories || !ui.liteRecent) return;
    ui.liteCategories.innerHTML = state.categories.map((cat,i)=>{
      const items=seriesForCategory(cat.slug);
      const lectures=items.reduce((sum,x)=>sum+(x.data.lectures?.length||0),0);
      return `<a class="lite-category-card" href="shelf.html?category=${encodeURIComponent(cat.slug)}"><span class="lite-zodiac" aria-hidden="true"><span class="lite-zodiac-glyph">${zodiacGlyphs[i % zodiacGlyphs.length]}</span></span><span><strong>${esc(cat.ko)}</strong><em>${esc(cat.en)}</em></span><b>${items.length} · ${lectures}</b></a>`;
    }).join('');
    const recent=sortedRecent(state.series.filter(s=>!['diary','journal'].includes(s.data.kind))).slice(0,8);
    ui.liteRecent.innerHTML=recent.length?recent.map(s=>{
      const cat=state.categories.find(c=>c.slug===s.data.category);
      return `<a href="book.html?series=${encodeURIComponent(s.data.id)}"><span>${esc(cat?.ko||'')}</span><strong>${esc(s.data.title)}</strong><em>${s.data.lectures?.length||0}강</em></a>`;
    }).join(''):'<div class="empty-series">아직 공개된 시리즈가 없습니다.</div>';
  }

  function clearStarLayers(){
    [ui.farStars,ui.midStars].forEach(canvas=>{
      if(!canvas) return;
      const ctx=canvas.getContext?.('2d');
      if(ctx) ctx.clearRect(0,0,canvas.width,canvas.height);
    });
    if(ui.nearStars) ui.nearStars.replaceChildren();
  }

  function applyFrontMode(mode, persist=true){
    state.frontMode = mode === 'lite' ? 'lite' : 'full';
    document.documentElement.dataset.frontMode=state.frontMode;
    if(ui.liteHome) ui.liteHome.hidden = state.frontMode !== 'lite';
    document.querySelectorAll('[data-front-mode]').forEach(btn=>{
      const on=btn.dataset.frontMode===state.frontMode;
      btn.classList.toggle('active',on);
      btn.setAttribute('aria-pressed',on?'true':'false');
    });
    if(persist){ try{localStorage.setItem('nocturne:front-mode:v1',state.frontMode)}catch(e){} }
    if(state.frontMode==='lite'){
      if(ui.entrance) ui.entrance.hidden=true;
      state.constellationToken++;
      if(ui.constellation) ui.constellation.replaceChildren();
      if(ui.satellites) ui.satellites.replaceChildren();
      clearStarLayers();
    }else{
      if(!state.starsReady){ setupStarLayers(); state.starsReady=true; }
      const cat=state.categories[state.index];
      if(cat){ renderConstellation(cat); renderSatellites(seriesForCategory(cat.slug)); }
    }
  }

  function updateFocus() {
    const cat=state.categories[state.index]; if(!cat) return;
    const items=seriesForCategory(cat.slug);
    const lectures=items.reduce((sum,s)=>sum+(s.data.lectures?.length||0),0);
    const accent=categoryColors[state.index % categoryColors.length];
    document.documentElement.style.setProperty('--focus-accent',accent);
    document.documentElement.dataset.category=cat.slug;
    ui.title.textContent=cat.ko;
    ui.en.textContent=cat.en;
    ui.description.textContent=cat.description || descriptions[cat.slug] || '';
    ui.stats.textContent=`${items.length} books · ${lectures} lectures`;
    const shelf=`shelf.html?category=${encodeURIComponent(cat.slug)}`;
    ui.enter.href=shelf;
    if(state.frontMode==='full'){ renderConstellation(cat); renderSatellites(items); }
  }

  async function renderConstellation(cat) {
    if(state.frontMode!=='full' || !ui.constellation) return;
    const token=++state.constellationToken;
    const raw=(constellationNames[cat.constellation] || String(cat.constellation||'').toLowerCase()).replace(/[^a-z-]/g,'');
    if(!raw){ ui.constellation.replaceChildren(); return; }
    ui.constellation.classList.remove('is-visible');
    try{
      const r=await fetch(`assets/constellations/${raw}.svg?v=0.18.1`,{cache:'force-cache'});
      if(!r.ok) throw new Error(`constellation ${raw}: ${r.status}`);
      const svg=await r.text();
      if(token!==state.constellationToken) return;
      ui.constellation.innerHTML=svg;
      requestAnimationFrame(()=>ui.constellation.classList.add('is-visible'));
    }catch(err){
      if(token===state.constellationToken) ui.constellation.replaceChildren();
      console.warn(err);
    }
  }

  function renderSatellites(items) {
    if(state.frontMode!=='full' || !ui.satellites) return;
    const withCovers=sortedRecent(items).filter(s=>s.data.cover).slice(0,6);
    ui.satellites.innerHTML=withCovers.map((s,i)=>{
      const p=satellitePositions[i];
      const cover=new URL(`${s.path}/${s.data.cover}`,location.href).href;
      return `<span class="satellite-anchor satellite-${i+1}" style="--sx:${p.x}px;--sy:${p.y}px;--tilt:${p.tilt}deg;--dx0:${(-p.dx*.45).toFixed(2)}px;--dy0:${(-p.dy*.45).toFixed(2)}px;--dx1:${p.dx}px;--dy1:${p.dy}px;--ty0:${(p.tilt*.45).toFixed(2)}deg;--ty1:${(-p.tilt*.35).toFixed(2)}deg;--tz1:${(-p.tilt*.55).toFixed(2)}deg;--drift:${p.d}s;--delay:${-i*3.1}s">
        <a class="book-satellite" href="book.html?series=${encodeURIComponent(s.data.id)}" aria-label="${esc(s.data.title)}">
          <img src="${esc(cover)}" alt="" loading="eager" decoding="async" onerror="this.closest('.satellite-anchor').remove()">
          <span>${esc(s.data.title)}</span>
        </a>
      </span>`;
    }).join('');
    ui.satellites.classList.toggle('is-empty',withCovers.length===0);
  }

  function bind() {
    document.querySelectorAll('[data-front-mode]').forEach(btn=>btn.addEventListener('click',()=>applyFrontMode(btn.dataset.frontMode)));
    ui.prev.addEventListener('click',()=>select(state.index-1));
    ui.next.addEventListener('click',()=>select(state.index+1));
    ui.dots.addEventListener('click',e=>{ const dot=e.target.closest('.ring-dot'); if(dot) select(Number(dot.dataset.index)); });
    ui.scene.addEventListener('keydown',e=>{
      if(e.key==='ArrowLeft'){e.preventDefault();select(state.index-1);}
      if(e.key==='ArrowRight'){e.preventDefault();select(state.index+1);}
      if(e.key==='Enter'){location.href=ui.enter.href;}
    });
    ui.scene.addEventListener('wheel',e=>{
      if(Math.abs(e.deltaY)<5 && Math.abs(e.deltaX)<5) return;
      e.preventDefault(); const now=performance.now(); if(now-state.lastWheel<180) return; state.lastWheel=now;
      const delta=Math.abs(e.deltaY)>=Math.abs(e.deltaX)?e.deltaY:e.deltaX; select(state.index+(delta>0?1:-1));
    },{passive:false});
    ui.scene.addEventListener('pointerdown',e=>{
      const item=e.target.closest('.ring-item');
      state.dragging=true; state.dragMoved=false; state.dragStartIndex=item?Number(item.dataset.index):-1;
      state.dragStartX=e.clientX; state.dragStartAngle=state.angle;
      ui.ring.classList.add('is-dragging');
      ui.scene.setPointerCapture(e.pointerId);
    });
    ui.scene.addEventListener('pointermove',e=>{
      if(!state.dragging)return;
      const dx=e.clientX-state.dragStartX;
      if(Math.abs(dx)>6) state.dragMoved=true;
      state.angle=state.dragStartAngle+dx*.18;
      ui.ring.style.transform=`rotateY(${state.angle}deg)`;
    });
    const endDrag=e=>{
      if(!state.dragging)return;
      const wasTap=!state.dragMoved && state.dragStartIndex>=0;
      const tapIndex=state.dragStartIndex;
      state.dragging=false; state.dragStartIndex=-1;
      ui.ring.classList.remove('is-dragging');
      try{ui.scene.releasePointerCapture(e.pointerId);}catch{}
      if(wasTap){
        const cat=state.categories[tapIndex];
        if(cat){ location.href=`shelf.html?category=${encodeURIComponent(cat.slug)}`; return; }
      }
      const step=360/state.categories.length;
      const nearest=normalizedIndex(Math.round(-state.angle/step));
      select(nearest);
    };
    ui.scene.addEventListener('pointerup',endDrag);
    ui.scene.addEventListener('pointercancel',e=>{ state.dragMoved=true; endDrag(e); });

    document.querySelectorAll('[data-open-panel]').forEach(b=>b.addEventListener('click',()=>openPanel(b.dataset.openPanel)));
    document.querySelectorAll('[data-open-portal]').forEach(b=>b.addEventListener('click',()=>openPortal(b.dataset.openPortal)));
    document.querySelectorAll('[data-close-portal]').forEach(b=>b.addEventListener('click',closePortal));
    document.querySelectorAll('[data-close-panel]').forEach(b=>b.addEventListener('click',closePanel));
    document.addEventListener('keydown',e=>{ if(e.key==='Escape'){ if(!ui.panel.hidden)closePanel(); if(ui.portal && !ui.portal.hidden)closePortal(); } });
    ui.search.addEventListener('input',()=>{state.searchPage=0;renderSearch();});

    if(matchMedia('(pointer:fine)').matches && !matchMedia('(prefers-reduced-motion: reduce)').matches){
      addEventListener('pointermove',handleParallax,{passive:true});
      addEventListener('pointerleave',()=>setParallax(0,0),{passive:true});
    }
  }

  function handleParallax(e){
    if(state.parallaxRAF) return;
    const nx=(e.clientX/innerWidth-.5)*2;
    const ny=(e.clientY/innerHeight-.5)*2;
    state.parallaxRAF=requestAnimationFrame(()=>{state.parallaxRAF=0;setParallax(nx,ny);});
  }
  function setParallax(nx,ny){
    const root=document.documentElement.style;
    root.setProperty('--mid-x',`${(-nx*3).toFixed(2)}px`);
    root.setProperty('--mid-y',`${(-ny*3).toFixed(2)}px`);
    root.setProperty('--near-x',`${(-nx*7).toFixed(2)}px`);
    root.setProperty('--near-y',`${(-ny*7).toFixed(2)}px`);
  }

  function openPanel(view) {
    ui.panel.hidden=false; [ui.searchView,ui.recentView,ui.allView].forEach(x=>x.hidden=true);
    if(view==='search'){ui.searchView.hidden=false;ui.panelTitle.textContent='검색';ui.panelKicker.textContent='서재에서 찾기';setTimeout(()=>ui.search.focus(),0);renderSearch();}
    if(view==='recent'){ui.recentView.hidden=false;ui.panelTitle.textContent='최근 강의';ui.panelKicker.textContent='최근 등록';state.recentPage=0;renderRecentPanel();}
    if(view==='all'){ui.allView.hidden=false;ui.panelTitle.textContent='전체 서가';ui.panelKicker.textContent='12개 카테고리';}
  }
  function closePanel(){ui.panel.hidden=true;}

  async function openPortal(view) {
    const cfg={
      about:{symbol:'◐',label:'관측소',title:'관측소',more:'auxiliary.html?view=about'},
      diary:{symbol:'☄',label:'유성 기록',title:'유성 기록',more:'auxiliary.html?view=diary'},
      journal:{symbol:'◉',label:'궤도 문헌실',title:'궤도 문헌실',more:'auxiliary.html?view=journal'}
    }[view];
    if(!cfg || !ui.portal) return;
    ui.portal.hidden=false; ui.portalSymbol.textContent=cfg.symbol; ui.portalLabel.textContent=cfg.label; ui.portalTitle.textContent=cfg.title; ui.portalMore.href=cfg.more;
    if(view==='about'){
      try{
        const data=await fetchJson('about.json');
        const manifesto=(data.manifesto||[]).map(line=>line?`<p>${esc(line)}</p>`:'<div class="manifesto-gap"></div>').join('');
        const stats=await fetchJson('observatory-data.json').catch(()=>null);
        const statLine=stats?`<div class="portal-census"><small>LIBRARY CENSUS</small><div><span><b>${Number(stats.books||0).toLocaleString('ko-KR')}</b> books</span><span><b>${Number(stats.lectures||0).toLocaleString('ko-KR')}</b> lectures</span></div></div>`:'';
        ui.portalContent.innerHTML=`${statLine}<div class="portal-library-intro"><strong>${esc(data.libraryTitle||'해체된 의미의 서재')}</strong><span>${esc(data.libraryDescription||'')}</span></div><div class="manifesto">${manifesto}</div><div class="portal-about-meta"><strong>${esc(data.author||'저자')}</strong><span>${esc(data.bio||'')}</span></div>`;
      }catch(e){ui.portalContent.textContent=e.message;}
      return;
    }
    const rows=state.series.filter(s => (s.data.kind||s.data.section)===view);
    ui.portalContent.innerHTML=rows.length?rows.slice(0,6).map(s=>`<a class="portal-series" href="book.html?series=${encodeURIComponent(s.data.id)}"><strong>${esc(s.data.title)}</strong><span>${esc(s.data.description||'')}</span></a>`).join(''):`<div class="empty-series">아직 공개된 ${view==='diary'?'기록':'문헌 노트'}가 없습니다.</div>`;
  }
  function closePortal(){ if(ui.portal) ui.portal.hidden=true; }

  function paginationHtml(total,page,kind){
    const pages=Math.ceil(total/10); if(pages<=1) return '';
    return `<div class="panel-pager"><button type="button" data-${kind}-page="${page-1}" ${page<=0?'disabled':''}>←</button><span>${page+1} / ${pages}</span><button type="button" data-${kind}-page="${page+1}" ${page>=pages-1?'disabled':''}>→</button></div>`;
  }

  function renderSearch() {
    const q=ui.search.value.trim().toLowerCase();
    if(!q){ui.searchResults.innerHTML='<div class="empty-series">시리즈·강의 제목이나 카테고리를 입력하세요.</div>';return;}
    const results=[];
    state.series.forEach(s=>{
      const cat=state.categories.find(c=>c.slug===s.data.category);
      if([s.data.title,s.data.description,cat?.ko,cat?.en].some(x=>String(x||'').toLowerCase().includes(q))) results.push({type:'series',s,cat});
      (s.data.lectures||[]).forEach((lec,i)=>{ if(String(lec.title||'').toLowerCase().includes(q)) results.push({type:'lecture',s,cat,lec,i}); });
    });
    const pages=Math.max(1,Math.ceil(results.length/10)); state.searchPage=Math.min(state.searchPage,pages-1);
    const rows=results.slice(state.searchPage*10,state.searchPage*10+10);
    ui.searchResults.innerHTML=(rows.map(r=> r.type==='series'
      ? `<a class="result-row" href="book.html?series=${encodeURIComponent(r.s.data.id)}"><small>${esc(r.cat?.ko||'')}</small><strong>${esc(r.s.data.title)}</strong><span>시리즈 →</span></a>`
      : `<a class="result-row" href="study.html?series=${encodeURIComponent(r.s.data.id)}&lecture=${encodeURIComponent(r.lec.id)}"><small>${esc(r.s.data.title)}</small><strong>${esc(r.lec.title||r.lec.id)}</strong><span>강의 →</span></a>`).join('') || '<div class="empty-series">검색 결과가 없습니다.</div>') + paginationHtml(results.length,state.searchPage,'search');
    ui.searchResults.querySelectorAll('[data-search-page]').forEach(b=>b.addEventListener('click',()=>{state.searchPage=Number(b.dataset.searchPage);renderSearch();}));
  }

  function renderRecentPanel() {
    const recent=sortedRecent(state.series.filter(s => !['diary','journal'].includes(s.data.kind)));
    const pages=Math.max(1,Math.ceil(recent.length/10)); state.recentPage=Math.min(state.recentPage,pages-1);
    const rows=recent.slice(state.recentPage*10,state.recentPage*10+10);
    ui.recentResults.innerHTML=(rows.map(s=>{const c=state.categories.find(x=>x.slug===s.data.category);return `<a class="result-row" href="book.html?series=${encodeURIComponent(s.data.id)}"><small>${esc(c?.ko||'')}</small><strong>${esc(s.data.title)}</strong><span>${s.data.lectures?.length||0}강</span></a>`}).join('') || '<div class="empty-series">아직 등록된 시리즈가 없습니다.</div>') + paginationHtml(recent.length,state.recentPage,'recent');
    ui.recentResults.querySelectorAll('[data-recent-page]').forEach(b=>b.addEventListener('click',()=>{state.recentPage=Number(b.dataset.recentPage);renderRecentPanel();}));
  }

  function renderAllCategories() {
    ui.allCategories.innerHTML=state.categories.map((c,i)=>`<a class="category-mini" href="shelf.html?category=${encodeURIComponent(c.slug)}"><small>${String(i+1).padStart(2,'0')}</small><strong>${esc(c.ko)}</strong></a>`).join('');
  }

  function setupStarLayers() {
    const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
    const coarse=matchMedia('(pointer:coarse)').matches;
    const dpr=Math.min(devicePixelRatio||1,1.5);

    function draw(canvas,count,minR,maxR,minA,maxA){
      if(!canvas) return;
      const ctx=canvas.getContext('2d'); if(!ctx) return;
      canvas.width=Math.max(1,Math.floor(innerWidth*dpr));
      canvas.height=Math.max(1,Math.floor(innerHeight*dpr));
      canvas.style.width=innerWidth+'px'; canvas.style.height=innerHeight+'px';
      ctx.setTransform(dpr,0,0,dpr,0,0); ctx.clearRect(0,0,innerWidth,innerHeight);
      let seed=1337 + count;
      const rand=()=>{ seed=(seed*1664525+1013904223)>>>0; return seed/4294967296; };
      for(let i=0;i<count;i++){
        const x=rand()*innerWidth, y=rand()*innerHeight;
        const r=minR+rand()*(maxR-minR), a=minA+rand()*(maxA-minA);
        ctx.beginPath(); ctx.arc(x,y,r,0,Math.PI*2);
        ctx.fillStyle=`rgba(217,230,245,${a.toFixed(3)})`; ctx.fill();
      }
    }

    const redraw=()=>{
      const area=innerWidth*innerHeight;
      const far=Math.min(coarse?125:230,Math.max(70,Math.floor(area/(coarse?9000:6500))));
      const mid=Math.min(coarse?38:78,Math.max(24,Math.floor(area/(coarse?26000:19000))));
      draw(ui.farStars,far,.35,1.05,.12,.50);
      draw(ui.midStars,mid,.55,1.5,.18,.62);
      renderNearStars(coarse?8:14,reduce);
    };
    addEventListener('resize',redraw,{passive:true});
    redraw();
  }

  function renderNearStars(count,reduce){
    if(!ui.nearStars) return;
    let seed=90817;
    const rand=()=>{ seed=(seed*1103515245+12345) & 0x7fffffff; return seed/0x80000000; };
    ui.nearStars.innerHTML=Array.from({length:count},(_,i)=>{
      const x=(3+rand()*94).toFixed(2), y=(4+rand()*90).toFixed(2), size=(1.1+rand()*1.5).toFixed(2);
      const dur=(7+rand()*8).toFixed(1), delay=(-rand()*10).toFixed(1), alpha=(.24+rand()*.42).toFixed(2);
      return `<i style="left:${x}%;top:${y}%;width:${size}px;height:${size}px;--a:${alpha};--a0:${(Number(alpha)*.58).toFixed(2)};--tw:${reduce?'0s':dur+'s'};--td:${delay}s"></i>`;
    }).join('');
  }

  boot().catch(err=>{
    console.error(err);
    document.body.insertAdjacentHTML('beforeend',`<pre style="position:fixed;left:20px;bottom:20px;color:#e8a7b4">${esc(err.message)}</pre>`);
  });
})();
