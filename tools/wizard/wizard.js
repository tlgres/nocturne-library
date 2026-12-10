(() => {
  const repo = new WizardRepository.Repository();
  const $ = id => document.getElementById(id);
  const state = { series:null, existingLecture:null, validation:null, speakerDrafts:{}, dirty:false, pendingCoverFile:null, coverCleared:false, pendingBookIntroFile:null, bookIntroCleared:false, expandedCats:new Set(), expandedSeries:new Set(), cleanupReview:null };
  const el = {};
  const ids = ['repoState','reconnectBtn','chooseRepoBtn','newSeriesBtn','libraryTree','categorySelect','seriesSelect','newPrologueBtn','newLectureBtn','modeBanner','lectureTitle','lectureId','lectureFile','lectureVideoUrl','lecturePublish','sourceInput','analyzeBtn','clearBtn','speakerPanel','speakerList','validationSummary','stats','issues','preview','saveMessage','saveBtn','seriesDialog','seriesForm','newSeriesCategory','newSeriesId','newSeriesTitle','newSeriesDescription','newSeriesPublish','newSeriesKind','newSeriesCategoryField','createSeriesBtn','editSeriesBtn','seriesEditDialog','seriesEditForm','editSeriesTitle','editSeriesDescription','editSeriesPublish','editSeriesPrologue','prologueCount','coverPreview','coverPath','pickCoverBtn','clearCoverBtn','bookIntroPath','pickBookIntroBtn','clearBookIntroBtn','pageIntroBtn','pageIntroDialog','pageIntroForm','pageLibraryTitle','pageLibraryDescription','pageAuthor','pageEntranceNotice','pageBio','pageManifesto','savePageIntroBtn','refreshVoiceIndexBtn','refreshObservatoryBtn','saveSeriesMetaBtn','insertImageBtn','paragraphCleanupBtn','replaceToolBtn','stripLinksBtn','stripBoldBtn','deleteLectureBtn','deleteSeriesBtn','smartCleanupBtn','smartCleanupDialog','smartCleanupClose','smartCleanupCancel','smartCleanupItems','smartCleanupSummary','smartCleanupApply','paragraphCleanupDialog','paragraphCleanupForm','cleanupLineSpacing','cleanupShortLimit','cleanupTargetLimit','cleanupRebuildBtn','cleanupSummary','cleanupReview','cleanupApplyBtn','replaceDialog','replaceFind','replaceWith','replaceCount','replaceAllBtn','readerAdminBtn','cleanupInboxBtn','cleanupInboxCount','cleanupInboxDialog','cleanupInboxClose','cleanupInboxList','cleanupInboxExport','cleanupInboxImport','cleanupInboxFile'];

  function initEls() { ids.forEach(id => el[id] = $(id)); }
  // Header menus are layout-only; their buttons keep their existing IDs and listeners.
  document.addEventListener('click', event => {
    const openMenus = [...document.querySelectorAll('.wizard-toolbar-menu[open]')];
    for (const menu of openMenus) {
      if (!menu.contains(event.target) || event.target.closest('.wizard-menu-popover button, .wizard-menu-popover a')) menu.open=false;
    }
  });
  document.addEventListener('keydown', event => {
    if(event.key==='Escape') document.querySelectorAll('.wizard-toolbar-menu[open]').forEach(menu=>menu.open=false);
  });
  function esc(s) { return String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
  function setMessage(text, tone='') { el.saveMessage.textContent = text; el.saveMessage.dataset.tone = tone; }

  const READER_ADMIN_KEY = 'nocturn:reader-admin:v1';
  const CLEANUP_QUEUE_KEY = 'nocturn:cleanup-queue:v1';
  function cleanupQueueLoad() { try { const rows=JSON.parse(localStorage.getItem(CLEANUP_QUEUE_KEY)||'[]'); return Array.isArray(rows)?rows:[]; } catch { return []; } }
  function cleanupQueueSave(rows) { localStorage.setItem(CLEANUP_QUEUE_KEY, JSON.stringify(rows)); updateCleanupInboxCount(); }
  function updateCleanupInboxCount() { if(el.cleanupInboxCount) el.cleanupInboxCount.textContent=String(cleanupQueueLoad().length); }
  function updateReaderAdminButton() { if(!el.readerAdminBtn)return; const on=localStorage.getItem(READER_ADMIN_KEY)==='1'; el.readerAdminBtn.textContent=`Reader Admin: ${on?'ON':'OFF'}`; el.readerAdminBtn.dataset.active=on?'true':'false'; }
  function renderCleanupInbox() {
    const rows=cleanupQueueLoad(); updateCleanupInboxCount();
    if(!el.cleanupInboxList)return;
    const typeLabel={delete:'DELETE',replace:'REPLACE',image:'IMAGE',block:'BLOCK'};
    const actionLabel={delete:'원문에서 삭제',replace:'문구 교체',image:'이미지 삽입',block:'블록 변경'};
    const detail=item=>item.type==='replace'?`<div class="cleanup-inbox-detail"><b>→</b> ${esc(item.replacement||'')}</div>`:item.type==='image'?`<div class="cleanup-inbox-detail"><b>URL</b> ${esc(item.url||'')}</div>`:item.type==='block'?`<div class="cleanup-inbox-detail"><b>→</b> [[${esc(item.blockType||'NORMAL')}]]</div>`:'';
    el.cleanupInboxList.innerHTML=rows.length?rows.map(raw=>{const item={type:'delete',...raw};return `<article class="cleanup-inbox-item" data-cleanup-id="${esc(item.id)}"><div class="cleanup-inbox-meta"><b><span class="editorial-type type-${esc(item.type)}">${typeLabel[item.type]||esc(item.type)}</span> ${esc(item.seriesTitle||item.seriesId||'?')}</b><span>${esc(item.lectureId||'?')} · ${esc(item.lectureTitle||'')}</span></div><blockquote>${esc(item.text||'')}</blockquote>${detail(item)}<div class="cleanup-inbox-context">${item.before?`…${esc(item.before)}`:''}<mark>${esc(item.text||'')}</mark>${item.after?`${esc(item.after)}…`:''}</div><div class="cleanup-inbox-row-actions"><button type="button" data-cleanup-action="open" class="ghost">원문 열기</button><button type="button" data-cleanup-action="apply" class="primary">${actionLabel[item.type]||'적용'}</button><button type="button" data-cleanup-action="dismiss" class="ghost danger">목록에서 제거</button></div></article>`}).join(''):'<div class="cleanup-empty">Editorial inbox가 비어 있습니다.</div>';
  }
  async function openCleanupSource(item) {
    const series=repo.getSeriesById(item.seriesId); if(!series) throw new Error('시리즈를 찾지 못했습니다.');
    const lecture=(series.meta.lectures||[]).find(x=>String(x.id)===String(item.lectureId)); if(!lecture) throw new Error('강의를 찾지 못했습니다.');
    state.expandedCats.add(series.meta.kind==='diary'?'__diary':series.meta.kind==='journal'?'__journal':series.meta.category); state.expandedSeries.add(series.meta.id);
    await loadExistingLecture(series.meta.id,lecture.id); renderTree();
    const needle=String(item.text||'').trim(); const idx=needle?el.sourceInput.value.indexOf(needle):-1;
    if(idx>=0){el.sourceInput.focus();el.sourceInput.setSelectionRange(idx,idx+needle.length);el.sourceInput.scrollTop=Math.max(0,(idx/el.sourceInput.value.length)*el.sourceInput.scrollHeight-100);}
  }
  function exportCleanupQueue(){
    const blob=new Blob([JSON.stringify({schemaVersion:1,exportedAt:new Date().toISOString(),items:cleanupQueueLoad()},null,2)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='nocturn-editorial-queue.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),500);
  }

  function populateCategorySelects() {
    const html = repo.categories.map(c => `<option value="${esc(c.slug)}">${esc(c.ko)} · ${esc(c.en)}</option>`).join('');
    const special = `${repo.series.some(s=>s.meta?.kind==='diary')?'<option value="__diary">유성 기록</option>':''}${repo.series.some(s=>s.meta?.kind==='journal')?'<option value="__journal">궤도 문헌실</option>':''}`;
    el.categorySelect.innerHTML = html + special;
    el.newSeriesCategory.innerHTML = html;
  }

  function populateSeriesSelect(preferredId = null) {
    const cat = el.categorySelect.value;
    const candidates = repo.series.filter(s => cat === '__diary' ? s.meta?.kind === 'diary' : cat === '__journal' ? s.meta?.kind === 'journal' : s.meta?.category === cat && !['diary','journal'].includes(s.meta?.kind));
    el.seriesSelect.innerHTML = candidates.map(s => `<option value="${esc(s.meta.id)}">${esc(s.meta.title)}</option>`).join('');
    if (preferredId && candidates.some(s => s.meta.id === preferredId)) el.seriesSelect.value = preferredId;
    state.series = repo.getSeriesById(el.seriesSelect.value);
    el.newLectureBtn.disabled = !state.series;
    if (el.newPrologueBtn) el.newPrologueBtn.disabled = !state.series || !!state.series?.meta?.lectures?.some(x => String(x.id) === '00');
    if (el.deleteLectureBtn) el.deleteLectureBtn.disabled = !state.existingLecture;
  }

  function renderTree() {
    if (!repo.root) return;
    const groups = [
      ...repo.categories.map(cat => ({key:cat.slug,label:cat.ko,items:repo.series.filter(s=>s.meta?.category===cat.slug&&!['diary','journal'].includes(s.meta?.kind))})),
      {key:'__diary',label:'유성 기록',items:repo.series.filter(s=>s.meta?.kind==='diary')},
      {key:'__journal',label:'궤도 문헌실',items:repo.series.filter(s=>s.meta?.kind==='journal')}
    ];
    el.libraryTree.innerHTML = groups.map(group => {
      const catOpen = state.expandedCats.has(group.key);
      const catHead = `<button class="tree-toggle" data-cat="${group.key}"><span class="tree-chevron">${catOpen?'▾':'▸'}</span><span>${esc(group.label)}</span><small>${group.items.length}</small></button>`;
      if (!group.items.length) return `<div class="tree-category empty-cat">${catHead}</div>`;
      const seriesHtml = catOpen ? group.items.map(item => {
        const seriesOpen = state.expandedSeries.has(item.meta.id);
        const lectures = seriesOpen ? `<div class="tree-lectures">${(item.meta.lectures||[]).map(l=>`<button data-series="${esc(item.meta.id)}" data-lecture="${esc(l.id)}"><span>${esc(l.id)}</span>${esc(l.title)}${l.publish==='draft'?'<small class="draft-mark">DRAFT</small>':''}</button>`).join('')}</div>` : '';
        return `<div class="tree-series"><button data-series="${esc(item.meta.id)}"><span class="tree-chevron">${seriesOpen?'▾':'▸'}</span>${esc(item.meta.title)}${item.meta.publish==='draft'?'<small class="draft-mark">DRAFT</small>':''}</button>${lectures}</div>`;
      }).join('') : '';
      return `<div class="tree-category ${catOpen?'open':''}">${catHead}${seriesHtml}</div>`;
    }).join('');
    el.libraryTree.querySelectorAll('[data-cat]').forEach(btn=>btn.addEventListener('click',()=>{const cat=btn.dataset.cat;if(state.expandedCats.has(cat))state.expandedCats.delete(cat);else state.expandedCats.add(cat);el.categorySelect.value=cat;populateSeriesSelect();renderTree();}));
    el.libraryTree.querySelectorAll('[data-series]:not([data-lecture])').forEach(btn=>btn.addEventListener('click',()=>{const id=btn.dataset.series,series=repo.getSeriesById(id);if(series)state.expandedCats.add(series.meta.kind==='diary'?'__diary':series.meta.kind==='journal'?'__journal':series.meta.category);if(state.expandedSeries.has(id))state.expandedSeries.delete(id);else state.expandedSeries.add(id);selectSeries(id);renderTree();}));
    el.libraryTree.querySelectorAll('[data-lecture]').forEach(btn=>btn.addEventListener('click',()=>{const series=repo.getSeriesById(btn.dataset.series);if(series){state.expandedCats.add(series.meta.kind==='diary'?'__diary':series.meta.kind==='journal'?'__journal':series.meta.category);state.expandedSeries.add(series.meta.id);}loadExistingLecture(btn.dataset.series,btn.dataset.lecture);}));
  }

  function selectSeries(id) {
    const series = repo.getSeriesById(id); if (!series) return;
    el.categorySelect.value = series.meta.kind==='diary'?'__diary':series.meta.kind==='journal'?'__journal':series.meta.category; populateSeriesSelect(id); beginNewLecture(false);
  }

  function suggestLecture() {
    if (!state.series) return;
    const next = repo.suggestNextLecture(state.series);
    el.lectureId.value = next.id; el.lectureFile.value = next.file;
  }

  function beginNewLecture(clearSource = true) {
    state.existingLecture = null;
    state.speakerDrafts = {};
    el.modeBanner.textContent = '새 강의'; el.modeBanner.dataset.mode = 'new';
    el.lectureTitle.value = ''; suggestLecture();
    if (el.lectureVideoUrl) el.lectureVideoUrl.value = '';
    if (el.lecturePublish) el.lecturePublish.value = 'public';
    if (clearSource) el.sourceInput.value = '';
    if (el.deleteLectureBtn) el.deleteLectureBtn.disabled = true;
    analyze();
  }

  function beginPrologue() {
    if (!state.series) return;
    if (state.series.meta.lectures?.some(x => String(x.id) === '00')) {
      setMessage('이 시리즈에는 이미 00 프롤로그가 있습니다.', 'error');
      return;
    }
    state.existingLecture = null;
    state.speakerDrafts = {};
    if (el.deleteLectureBtn) el.deleteLectureBtn.disabled = true;
    el.modeBanner.textContent = '새 프롤로그 · 00'; el.modeBanner.dataset.mode = 'new';
    el.lectureTitle.value = '프롤로그';
    el.lectureId.value = '00';
    el.lectureFile.value = '00.md';
    if (el.lectureVideoUrl) el.lectureVideoUrl.value = '';
    if (el.lecturePublish) el.lecturePublish.value = 'public';
    el.sourceInput.value = `# 프롤로그\n\n[[NORMAL]]\n\n[[END]]\n`;
    analyze();
    el.sourceInput.focus();
  }

  async function loadExistingLecture(seriesId, lectureId) {
    const series = repo.getSeriesById(seriesId); if (!series) return;
    const lecture = series.meta.lectures.find(x => x.id === lectureId); if (!lecture) return;
    el.categorySelect.value = series.meta.kind==='diary'?'__diary':series.meta.kind==='journal'?'__journal':series.meta.category; populateSeriesSelect(seriesId); state.series = series;
    const text = await repo.loadLecture(series, lecture);
    state.existingLecture = { ...lecture };
    state.expandedCats.add(series.meta.kind==='diary'?'__diary':series.meta.kind==='journal'?'__journal':series.meta.category); state.expandedSeries.add(series.meta.id); renderTree();
    el.modeBanner.textContent = `기존 강의 수정 · ${lecture.id}`; el.modeBanner.dataset.mode = 'edit';
    el.lectureTitle.value = lecture.title || '';
    el.lectureId.value = lecture.id; el.lectureFile.value = lecture.file;
    if (el.lectureVideoUrl) el.lectureVideoUrl.value = typeof lecture.video === 'string' ? lecture.video : (lecture.video?.url || '');
    if (el.lecturePublish) el.lecturePublish.value = lecture.publish === 'draft' ? 'draft' : 'public';
    el.sourceInput.value = text;
    state.speakerDrafts = structuredClone(series.meta.dialogueSpeakers || {});
    if (el.deleteLectureBtn) el.deleteLectureBtn.disabled = false;
    analyze();
  }

  function deriveTitle() {
    const src = el.sourceInput.value;
    if (!src.trim()) return;
    const title = NocturneCore.parseDocument(src).title;
    if (!state.existingLecture || !el.lectureTitle.value.trim()) el.lectureTitle.value = title;
  }

  function validateContext() {
    if (!state.series) return {};
    const id = el.lectureId.value.trim(); const file = el.lectureFile.value.trim();
    const duplicate = state.series.meta.lectures.find(x => x.id === id && x.id !== state.existingLecture?.id);
    const base = file.replace(/\.md$/i,'');
    return { duplicateLectureId: duplicate ? id : '', fileMismatch: id && base !== id ? file : '' };
  }

  function renderValidation(result) {
    const errors = result.issues.filter(x => x.level === 'error').length;
    const warnings = result.issues.filter(x => x.level === 'warning').length;
    el.validationSummary.textContent = errors ? `${errors} 오류` : warnings ? `${warnings} 경고` : '통과';
    el.validationSummary.dataset.tone = errors ? 'error' : warnings ? 'warning' : 'ok';
    const s = result.stats;
    const items = [['문자',s.characters.toLocaleString()],['블록',s.blocks],['FOCUS',s.FOCUS||0],['STOP',s.STOP||0],['QUIZ',s.QUIZ||0],['CAST',s.CAST||0],['DIALOGUE',s.DIALOGUE||0],['CLOZE',s.CLOZE||0]];
    el.stats.innerHTML = items.map(([k,v]) => `<span><b>${esc(v)}</b>${esc(k)}</span>`).join('');
    el.issues.innerHTML = result.issues.length ? result.issues.map((x,i) => `<div class="issue ${x.level}"><b>${x.level.toUpperCase()}</b><div class="issue-details"><span>${esc(x.message)}</span><small class="issue-location">${Number.isFinite(x.line) ? `${x.line}행 · ${x.column}열` : '강의 메타데이터'} · ${esc(x.code)}</small></div>${Number.isFinite(x.offset)?`<button type="button" class="ghost" data-issue-index="${i}">위치로 이동</button>`:''}</div>`).join('') : '<div class="issue ok"><b>OK</b><span>Format 1.0 검사에서 문제를 찾지 못했습니다.</span></div>';
    el.saveBtn.disabled = !repo.root || !state.series || !el.sourceInput.value.trim() || !result.valid;
  }

  function goToIssue(issue) {
    if (!issue || !Number.isFinite(issue.offset)) return;
    const start = Math.max(0, Math.min(el.sourceInput.value.length, issue.offset));
    const end = Math.min(el.sourceInput.value.length, start + Math.max(1,issue.length||1));
    el.sourceInput.focus();
    el.sourceInput.setSelectionRange(start,end);
    // Scroll the editor to the exact source line (not rendered preview position).
    const line = el.sourceInput.value.slice(0,start).split('\n').length;
    const style = getComputedStyle(el.sourceInput);
    const lineHeight = parseFloat(style.lineHeight) || 23;
    el.sourceInput.scrollTop = Math.max(0, (line-3) * lineHeight);
    el.sourceInput.scrollIntoView({ block:'center', behavior:'smooth' });
  }

  function renderSpeakers(result) {
    const ids = result.stats.dialogueSpeakers || [];
    if (!ids.length) { el.speakerPanel.classList.add('hidden'); el.speakerList.innerHTML = ''; return; }
    el.speakerPanel.classList.remove('hidden');
    for (const id of ids) if (!state.speakerDrafts[id]) state.speakerDrafts[id] = structuredClone(state.series?.meta?.dialogueSpeakers?.[id] || { name:id, thumbnail:'', side:(String(id).toUpperCase()==='A'?'left':String(id).toUpperCase()==='B'?'right':'') });
    el.speakerList.innerHTML = ids.map(id => {
      const p = state.speakerDrafts[id] || {};
      return `<div class="speaker-row" data-speaker="${esc(id)}"><div class="speaker-badge">${esc(id)}</div><div class="field"><label>표시 이름</label><input data-name value="${esc(p.name || id)}"></div><div class="field speaker-side-field"><label>위치</label><select data-side><option value="" ${!p.side?'selected':''}>자동</option><option value="left" ${p.side==='left'?'selected':''}>왼쪽</option><option value="right" ${p.side==='right'?'selected':''}>오른쪽</option><option value="minor" ${p.side==='minor'?'selected':''}>보조</option></select></div><div class="speaker-thumb"><span>${p.thumbnail ? esc(p.thumbnail) : 'thumbnail 없음'}</span><button class="ghost" data-pick>파일 선택</button></div></div>`;
    }).join('');
    el.speakerList.querySelectorAll('.speaker-row').forEach(row => {
      const id = row.dataset.speaker;
      row.querySelector('[data-name]').addEventListener('input', e => state.speakerDrafts[id].name = e.target.value);
      row.querySelector('[data-side]').addEventListener('change', e => state.speakerDrafts[id].side = e.target.value);
      row.querySelector('[data-pick]').addEventListener('click', async () => {
        try {
          const [handle] = await showOpenFilePicker({ multiple:false, types:[{ description:'Image', accept:{ 'image/*':['.png','.jpg','.jpeg','.webp','.gif'] } }] });
          const file = await handle.getFile();
          const path = await repo.saveSpeakerAsset(state.series, id, file);
          state.speakerDrafts[id].thumbnail = path;
          renderSpeakers(state.validation);
          setMessage(`${id} thumbnail 저장: ${path}`, 'ok');
        } catch (err) { if (err.name !== 'AbortError') setMessage(err.message, 'error'); }
      });
    });
  }

  function isProtectedCleanupLine(line, blockType, inFence) {
    const t = String(line || '').trim();
    if (!t) return true;
    if (inFence) return true;
    if (['DIALOGUE','QUIZ','CAST'].includes(blockType)) return true;
    if (/^\[\[[A-Z]+(?:\|[^\]]+)?\]\]$/i.test(t) || /^\[\[END[A-Z]*\]\]$/i.test(t)) return true;
    if (/^(#{1,6}\s|>|[-*+]\s|\d+[.)]\s|```|~~~|!\[|\||[■◆◇●○▪▫]\s*)/.test(t)) return true;
    if (/^[^|\n]{1,30}\|/.test(t)) return true;
    return false;
  }

  function normalizeProseLineSpacing(source) {
    const lines = String(source || '').replace(/\r\n?/g, '\n').split('\n');
    const out = [];
    let blockType = '';
    let inFence = false;
    let added = 0;
    const blockStart = /^\[\[([A-Z]+)(?:\|[^\]]+)?\]\]$/i;
    const blockEnd = /^\[\[END([A-Z]*)\]\]$/i;
    for (let i=0;i<lines.length;i++) {
      const line = lines[i];
      const t = line.trim();
      if (/^(```|~~~)/.test(t)) inFence = !inFence;
      const sm = t.match(blockStart);
      const em = t.match(blockEnd);
      if (sm) blockType = sm[1].toUpperCase();
      out.push(line);
      if (em) blockType = '';
      if (i >= lines.length - 1) continue;
      const next = lines[i+1];
      if (!line.trim() || !next.trim()) continue;
      if (!isProtectedCleanupLine(line, blockType, inFence) && !isProtectedCleanupLine(next, blockType, inFence)) {
        out.push('');
        added++;
      }
    }
    return { source:out.join('\n'), added };
  }

  function plainParagraphLength(text) {
    return String(text || '')
      .replace(/\[([^\]]+)\]\([^\)]+\)/g, '$1')
      .replace(/[*_~`>#]/g, '')
      .replace(/\s+/g, ' ')
      .trim().length;
  }

  function isCleanupParagraphEligible(text) {
    const t = String(text || '').trim();
    if (!t || t.includes('\n')) return false;
    if (/^\[\[|\]\]$/.test(t) || /\[\[(?:END)?(?:DIALOGUE|QUIZ|CAST|NORMAL|FAST|FOCUS|STOP|SIDE)/i.test(t)) return false;
    if (/^(#{1,6}\s|>|[-*+]\s|\d+[.)]\s|```|~~~|!\[|\||[■◆◇●○▪▫]\s*)/.test(t)) return false;
    if (/^[^|\n]{1,30}\|/.test(t)) return false;
    return true;
  }

  function buildCleanupReview() {
    const shortLimit = Math.max(10, Math.min(200, Number(el.cleanupShortLimit.value) || 50));
    const targetLimit = Math.max(shortLimit, Math.min(500, Number(el.cleanupTargetLimit.value) || 180));
    el.cleanupShortLimit.value = shortLimit;
    el.cleanupTargetLimit.value = targetLimit;
    const spaced = el.cleanupLineSpacing.checked ? normalizeProseLineSpacing(el.sourceInput.value) : {source:el.sourceInput.value, added:0};
    const tokens = spaced.source.split(/(\n{2,})/);
    const groups = [];
    let run = [];
    const flush = () => {
      if (run.length >= 2) groups.push(run);
      run = [];
    };
    for (let i=0;i<tokens.length;i+=2) {
      const text = tokens[i] ?? '';
      const eligible = isCleanupParagraphEligible(text) && plainParagraphLength(text) <= shortLimit;
      if (eligible) run.push({ tokenIndex:i, text, length:plainParagraphLength(text) });
      else flush();
    }
    flush();

    let boundaryCount = 0;
    for (const group of groups) {
      let mergedLength = group[0].length;
      group.boundaries = [];
      for (let i=0;i<group.length-1;i++) {
        const next = group[i+1];
        let join = mergedLength + 1 + next.length <= targetLimit;
        if (join && /^(그러나|하지만|한편|따라서|반면|그런데|결국|다만)\b/.test(next.text.trim())) join = false;
        if (join) mergedLength += 1 + next.length;
        else mergedLength = next.length;
        const separatorTokenIndex = group[i].tokenIndex + 1;
        group.boundaries.push({ separatorTokenIndex, join });
        boundaryCount++;
      }
    }
    state.cleanupReview = { baseSource:spaced.source, tokens, groups, lineSpacingAdded:spaced.added, shortLimit, targetLimit };
    renderCleanupReview();
  }

  function renderCleanupReview() {
    const review = state.cleanupReview;
    if (!review) return;
    const groupCount = review.groups.length;
    const boundaryCount = review.groups.reduce((n,g)=>n+g.boundaries.length,0);
    const joinCount = review.groups.reduce((n,g)=>n+g.boundaries.filter(b=>b.join).length,0);
    el.cleanupSummary.textContent = `빈 줄 ${review.lineSpacingAdded}곳 보정 예정 · 짧은 문단 묶음 ${groupCount}개 · 현재 ${joinCount}/${boundaryCount}개 경계를 이어붙이도록 추천`;
    if (!groupCount) {
      el.cleanupReview.innerHTML = '<div class="cleanup-empty">현재 기준에 맞는 연속 짧은 문단이 없습니다. 기준 글자 수를 늘리거나 줄 간격 정리 옵션을 확인하세요.</div>';
      return;
    }
    el.cleanupReview.innerHTML = review.groups.map((group, gi) => {
      const total = group.reduce((n,p)=>n+p.length,0);
      let body = `<div class="cleanup-group"><div class="cleanup-group-head"><b>후보 ${gi+1}</b><span>${group.length}문단 · ${total}자</span></div>`;
      group.forEach((p, pi) => {
        body += `<div class="cleanup-paragraph">${esc(p.text.trim())}</div>`;
        if (pi < group.length-1) {
          const b = group.boundaries[pi];
          body += `<div class="cleanup-boundary"><button type="button" data-cleanup-group="${gi}" data-cleanup-boundary="${pi}" data-join="${b.join?'true':'false'}">${b.join?'이어붙임':'문단 경계'}</button></div>`;
        }
      });
      return body + '</div>';
    }).join('');
    el.cleanupReview.querySelectorAll('[data-cleanup-boundary]').forEach(btn => btn.addEventListener('click', () => {
      const g = Number(btn.dataset.cleanupGroup), b = Number(btn.dataset.cleanupBoundary);
      const boundary = state.cleanupReview?.groups?.[g]?.boundaries?.[b];
      if (!boundary) return;
      boundary.join = !boundary.join;
      renderCleanupReview();
    }));
  }

  function applyCleanupReview() {
    const review = state.cleanupReview;
    if (!review) return;
    const replacements = new Map();
    for (const group of review.groups) for (const b of group.boundaries) if (b.join) replacements.set(b.separatorTokenIndex, ' ');
    const tokens = review.tokens.slice();
    for (const [index, replacement] of replacements) tokens[index] = replacement;
    el.sourceInput.value = tokens.join('');
    el.paragraphCleanupDialog.close();
    state.cleanupReview = null;
    analyze();
    setMessage(`문단 정리 완료 · 빈 줄 ${review.lineSpacingAdded}곳 보정 · 짧은 문단 경계 ${replacements.size}곳 이어붙임`, 'ok');
  }

  function createSmartCleanup(source) {
    const rows = source.split('\n');
    const edits=[]; let fence=false;
    const citationPattern=/(?:cite[^]*|【\d+†[^】]+】|\[cite:[^\]]+\])/g;
    const texStart=/^\s*\\(?:\[(?!\[)|\]|\(|\)|begin\b|end\b|frac\b|sqrt\b|sum\b|int\b|prod\b|lim\b|text\b|alpha\b|beta\b|gamma\b|theta\b|pi\b)/;
    const entityPattern=/&#(?:x[0-9a-f]+|\d+);|&(?:nbsp|amp|lt|gt|quot);/gi;
    const entityMap={'&nbsp;':' ','&#x20;':' ','&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"'};
    const backslashCandidates = rows.filter(row=>/^\\[^\\]/.test(row) && (!texStart.test(row) || /^\\\[\[(?:NORMAL|FAST|FOCUS|STOP|SIDE|CAST|QUIZ|DIALOGUE|END)/i.test(row))).length;
    for (let i=0;i<rows.length;i++) {
      const row=rows[i]; const trim=row.trim();
      if (/^(```|~~~)/.test(trim)) { fence=!fence; continue; }
      if (fence) continue;
      if (backslashCandidates>=3 && /^\\[^\\]/.test(row) && (!texStart.test(row) || /^\\\[\[(?:NORMAL|FAST|FOCUS|STOP|SIDE|CAST|QUIZ|DIALOGUE|END)/i.test(row))) {
        edits.push({line:i,kind:'이스케이프 접두사',before:row,after:row.slice(1),selected:true});
      }
      let next = row.replace(entityPattern, token=>{
        const lower=token.toLowerCase();
        if (entityMap[lower]!==undefined) return entityMap[lower];
        const hex=/^&#x([\da-f]+);$/i.exec(token), dec=/^&#(\d+);$/.exec(token);
        const point=hex?parseInt(hex[1],16):dec?parseInt(dec[1],10):0;
        if(point===32 || point===160) return ' ';
        if(point>=33 && point<=126) return String.fromCodePoint(point);
        return token;
      });
      if (next!==row) edits.push({line:i,kind:'HTML 엔티티',before:row,after:next,selected:true});
      next=row.replace(citationPattern,'');
      if(next!==row) edits.push({line:i,kind:'AI 출처 잔해',before:row,after:next,selected:false});
    }
    return edits;
  }
  function showSmartCleanup() {
    const edits=createSmartCleanup(el.sourceInput.value);
    state.smartCleanup={base:el.sourceInput.value,edits};
    el.smartCleanupSummary.textContent=edits.length ? `${edits.length}개 후보 · 체크된 것만 적용합니다. 출처 잔해는 기본 미선택.` : '정리 후보가 없습니다.';
    el.smartCleanupItems.innerHTML=edits.map((e,i)=>`<div class="smart-cleanup-item"><input type="checkbox" data-cleanup-index="${i}" ${e.selected?'checked':''}><label><b>${e.line+1}행 · ${esc(e.kind)}</b><code>${esc(e.before.slice(0,250))}</code><small>↓ 변경 후</small><code class="after">${esc(e.after.slice(0,250))}</code></label></div>`).join('') || '<p class="muted">변경할 내용이 없습니다.</p>';
    el.smartCleanupDialog.showModal();
  }
  function applySmartCleanup() {
    const review=state.smartCleanup;
    if(!review) return;
    if(el.sourceInput.value!==review.base){setMessage('본문이 변경되었습니다. 정리 후보를 다시 계산하세요.','error');el.smartCleanupDialog.close();return;}
    const checked=[...el.smartCleanupItems.querySelectorAll('input[data-cleanup-index]:checked')].map(n=>review.edits[Number(n.dataset.cleanupIndex)]);
    const changes=new Map();
    for(const e of checked){
      // Apply distinct transformation kinds to the evolving original line.
      let line=changes.get(e.line)??review.base.split('\n')[e.line];
      if(e.kind==='이스케이프 접두사' && line.startsWith('\\')) line=line.slice(1);
      if(e.kind==='HTML 엔티티') {
        const first=createSmartCleanup(line).find(x=>x.kind==='HTML 엔티티');
        if(first)line=first.after;
      }
      if(e.kind==='AI 출처 잔해')line=line.replace(/(?:cite[^]*|【\d+†[^】]+】|\[cite:[^\]]+\])/g,'');
      changes.set(e.line,line);
    }
    const lines=review.base.split('\n');for(const [i,val] of changes)lines[i]=val;
    el.sourceInput.value=lines.join('\n');el.smartCleanupDialog.close();state.smartCleanup=null;analyze();
    setMessage(`AI 붙여넣기 정리 ${checked.length}개 적용 완료. 저장 전 본문을 확인하세요.`,'ok');
  }

  function analyze() {
    deriveTitle();
    const result = WizardValidator.validate(el.sourceInput.value, validateContext());
    state.validation = result;
    renderValidation(result); renderSpeakers(result); WizardPreview.render(el.preview, result);
  }

  async function connect(choice) {
    try {
      el.repoState.textContent = '연결 중…';
      const ok = choice === 'reconnect' ? await repo.reconnect() : !!(await repo.chooseRoot());
      if (!ok) { el.repoState.textContent = 'Repository 미선택'; return; }
      el.repoState.textContent = `연결됨 · ${repo.root.name}`;
      populateCategorySelects(); renderTree();
      const firstSeries = repo.series.find(x => x.meta);
      if (firstSeries) { el.categorySelect.value = firstSeries.meta.kind==='diary'?'__diary':firstSeries.meta.kind==='journal'?'__journal':firstSeries.meta.category; populateSeriesSelect(firstSeries.meta.id); beginNewLecture(false); }
      const sync = repo.lastIndexSync || {added:[], skipped:[]};
      if (sync.added.length) setMessage(`Repository를 읽었습니다. · 미등록 시리즈 ${sync.added.length}개를 library.json에 자동 등록했습니다.`, 'ok');
      else if (sync.skipped.length) setMessage(`Repository를 읽었습니다. · 자동 등록을 건너뛴 항목 ${sync.skipped.length}개가 있습니다.`, 'ok');
      else setMessage('Repository를 읽었습니다.', 'ok');
    } catch (err) { el.repoState.textContent = '연결 실패'; setMessage(err.message, 'error'); }
  }

  async function save() {
    try {
      analyze(); if (!state.validation?.valid) throw new Error('ERROR를 먼저 수정하세요.');
      const seriesBefore = state.series;
      const result = await repo.saveLecture({ series:seriesBefore, id:el.lectureId.value, file:el.lectureFile.value, title:el.lectureTitle.value || state.validation.parsed.title, source:el.sourceInput.value, dialogueSpeakers:state.speakerDrafts, videoUrl:el.lectureVideoUrl?.value || '', publish:el.lecturePublish?.value || 'public', existingId:state.existingLecture?.id || null });
      state.series = result;
      state.existingLecture = result.meta.lectures.find(x => x.id === el.lectureId.value) || null;
      el.modeBanner.textContent = `저장됨 · ${el.lectureId.value}`; el.modeBanner.dataset.mode = 'saved';
      renderTree(); populateSeriesSelect(result.meta.id);
      setMessage(`${el.lectureFile.value} 저장 · meta.json 갱신 완료`, 'ok');
    } catch (err) { setMessage(err.message, 'error'); }
  }

  async function createSeries(event) {
    event.preventDefault();
    try {
      const series = await repo.createSeries({ category:el.newSeriesCategory.value, id:el.newSeriesId.value, title:el.newSeriesTitle.value, description:el.newSeriesDescription.value, publish:el.newSeriesPublish?.value || 'public', kind:el.newSeriesKind.value });
      el.seriesDialog.close(); populateCategorySelects(); renderTree();
      el.categorySelect.value = series.meta.kind==='diary'?'__diary':series.meta.kind==='journal'?'__journal':series.meta.category; populateSeriesSelect(series.meta.id); state.series = series; beginNewLecture(true);
      setMessage(`새 시리즈 생성: ${series.meta.title}`, 'ok');
    } catch (err) { setMessage(err.message, 'error'); }
  }


  function renderCoverPreview(series, pendingFile = null) {
    const meta = series?.meta || {};
    el.coverPreview.innerHTML = '';
    if (pendingFile) {
      const img = document.createElement('img'); img.alt = '선택한 표지'; img.src = URL.createObjectURL(pendingFile); el.coverPreview.appendChild(img);
      el.coverPath.textContent = pendingFile.name;
    } else if (meta.cover && !state.coverCleared) {
      el.coverPreview.innerHTML = `<div class="cover-existing"><strong>${esc(meta.title)}</strong><small>${esc(meta.cover)}</small></div>`;
      el.coverPath.textContent = meta.cover;
    } else {
      el.coverPreview.innerHTML = `<div class="cover-existing"><strong>${esc(meta.title || '제목형 표지')}</strong><small>typographic cover</small></div>`;
      el.coverPath.textContent = '이미지 없음 · 제목형 표지를 사용합니다.';
    }
  }

  function openSeriesEditor() {
    if (!state.series) return setMessage('시리즈를 먼저 선택하세요.', 'error');
    state.pendingCoverFile = null; state.coverCleared = false;
    state.pendingBookIntroFile = null; state.bookIntroCleared = false;
    el.editSeriesTitle.value = state.series.meta.title || '';
    el.editSeriesDescription.value = state.series.meta.description || '';
    if (el.editSeriesPublish) el.editSeriesPublish.value = state.series.meta.publish === 'draft' ? 'draft' : 'public';
    el.editSeriesPrologue.value = state.series.meta.prologue || '';
    el.prologueCount.textContent = `${el.editSeriesPrologue.value.length} / 500`;
    renderCoverPreview(state.series);
    if (el.bookIntroPath) el.bookIntroPath.textContent = state.series.meta.bookIntroAudio || '음성 없음';
    el.seriesEditDialog.showModal();
  }

  async function saveSeriesMetadata(event) {
    event.preventDefault();
    try {
      let cover;
      if (state.pendingCoverFile) cover = await repo.saveCoverAsset(state.series, state.pendingCoverFile);
      else if (state.coverCleared) cover = null;
      else cover = state.series.meta.cover || '';
      let bookIntroAudio;
      if (state.pendingBookIntroFile) bookIntroAudio = await repo.saveBookIntroAsset(state.series, state.pendingBookIntroFile);
      else if (state.bookIntroCleared) bookIntroAudio = null;
      else bookIntroAudio = state.series.meta.bookIntroAudio || '';
      const updated = await repo.updateSeriesMetadata(state.series, { title:el.editSeriesTitle.value, description:el.editSeriesDescription.value, publish:el.editSeriesPublish?.value || 'public', prologue:el.editSeriesPrologue.value, cover, bookIntroAudio });
      await repo.refreshVoiceIndex();
      state.series = updated;
      el.seriesEditDialog.close();
      renderTree(); populateSeriesSelect(updated.meta.id);
      setMessage('책 정보 · 표지 · 음성 설정을 저장했습니다.', 'ok');
    } catch (err) { setMessage(err.message, 'error'); }
  }

  async function openPageIntroEditor() {
    try {
      const data = await repo.loadAbout();
      el.pageLibraryTitle.value = data.libraryTitle || '';
      el.pageLibraryDescription.value = data.libraryDescription || '';
      el.pageAuthor.value = data.author || '';
      if(el.pageEntranceNotice) el.pageEntranceNotice.value = data.entranceNotice || '';
      el.pageBio.value = data.bio || '';
      el.pageManifesto.value = Array.isArray(data.manifesto) ? data.manifesto.join('\n') : '';
      el.pageIntroDialog.showModal();
    } catch (err) { setMessage(err.message, 'error'); }
  }

  async function savePageIntro(event) {
    event.preventDefault();
    try {
      await repo.saveAbout({
        libraryTitle:el.pageLibraryTitle.value, libraryDescription:el.pageLibraryDescription.value,
        author:el.pageAuthor.value, entranceNotice:el.pageEntranceNotice?.value || '', bio:el.pageBio.value, manifesto:el.pageManifesto.value.split(/\r?\n/)
      });
      el.pageIntroDialog.close();
      setMessage('페이지 소개글을 web/about.json에 저장했습니다.', 'ok');
    } catch (err) { setMessage(err.message, 'error'); }
  }

  function wire() {
    el.chooseRepoBtn.addEventListener('click', () => connect('choose'));
    el.reconnectBtn.addEventListener('click', () => connect('reconnect'));
    el.pageIntroBtn?.addEventListener('click', () => { if (!repo.root) return setMessage('먼저 Repository를 선택하세요.', 'error'); openPageIntroEditor(); });
    el.savePageIntroBtn?.addEventListener('click', savePageIntro);
    el.categorySelect.addEventListener('change', () => { populateSeriesSelect(); beginNewLecture(true); });
    el.seriesSelect.addEventListener('change', () => { state.series = repo.getSeriesById(el.seriesSelect.value); beginNewLecture(true); });
    el.editSeriesBtn.addEventListener('click', openSeriesEditor);
    el.deleteSeriesBtn?.addEventListener('click', async () => {
      const series=state.series;
      if(!repo.root || !series?.meta) return setMessage('삭제할 책을 선택하세요.','error');
      if(!confirm(`책 「${series.meta.title}」 전체를 삭제합니다.\n\n포함된 강의, 이미지, 음성 파일과 서가 등록이 모두 삭제됩니다. Git 백업 여부를 확인하세요.`))return;
      const answer=prompt(`최종 확인: 책 ID ${series.meta.id} 를 정확히 입력하세요.`,'');
      if(answer!==series.meta.id){setMessage('책 삭제가 취소되었습니다.','error');return;}
      try { await repo.deleteSeries(series);state.series=null;state.existingLecture=null;state.expandedSeries.delete(series.meta.id);populateCategorySelects();populateSeriesSelect();renderTree();beginNewLecture(true);setMessage(`책 ${series.meta.id} 삭제 완료 · Git에서 복구할 수 있습니다.`,'ok'); }
      catch(err){setMessage(err.message,'error');alert(err.message);}
    });
    el.issues.addEventListener('click',e=>{const btn=e.target.closest('[data-issue-index]');if(btn)goToIssue(state.validation?.issues[Number(btn.dataset.issueIndex)]);});
    el.smartCleanupBtn?.addEventListener('click',showSmartCleanup);
    el.smartCleanupApply?.addEventListener('click',applySmartCleanup);
    el.smartCleanupCancel?.addEventListener('click',()=>el.smartCleanupDialog.close());
    el.smartCleanupClose?.addEventListener('click',()=>el.smartCleanupDialog.close());
    el.newLectureBtn.addEventListener('click', () => beginNewLecture(true));
    el.newPrologueBtn.addEventListener('click', beginPrologue);
    el.newSeriesBtn.addEventListener('click', () => { if (!repo.root) return setMessage('먼저 Repository를 선택하세요.', 'error'); el.newSeriesKind.value='lecture'; if(el.newSeriesPublish) el.newSeriesPublish.value='public'; const desired=repo.categories.some(c=>c.slug===el.categorySelect.value)?el.categorySelect.value:repo.categories[0]?.slug; el.newSeriesCategory.value=desired||''; el.newSeriesCategory.disabled=false; el.newSeriesCategoryField?.classList.remove('is-disabled'); el.seriesDialog.showModal(); });
    el.createSeriesBtn.addEventListener('click', createSeries);
    el.insertImageBtn.addEventListener('click', async () => {
      if (!state.series) return setMessage('시리즈를 먼저 선택하세요.', 'error');
      try {
        const [handle] = await showOpenFilePicker({ multiple:false, types:[{ description:'Lecture image', accept:{ 'image/*':['.png','.jpg','.jpeg','.webp','.gif','.avif'] } }] });
        const file = await handle.getFile();
        const path = await repo.saveLectureImageAsset(state.series, file);
        const altDefault = String(file.name || 'image').replace(/\.[^.]+$/, '');
        const alt = prompt('이미지 설명/캡션을 입력하세요.', altDefault);
        if (alt === null) return;
        const snippet = `\n\n![${String(alt).replace(/\]/g, '\\]')}](${path})\n\n`;
        const start = el.sourceInput.selectionStart ?? el.sourceInput.value.length;
        const end = el.sourceInput.selectionEnd ?? start;
        el.sourceInput.setRangeText(snippet, start, end, 'end');
        analyze();
        el.sourceInput.focus();
        setMessage(`이미지 저장 및 Markdown 삽입: ${path}`, 'ok');
      } catch (err) { if (err.name !== 'AbortError') setMessage(err.message, 'error'); }
    });
    el.paragraphCleanupBtn?.addEventListener('click', () => {
      if (!el.sourceInput.value.trim()) return setMessage('정리할 본문이 없습니다.');
      buildCleanupReview();
      el.paragraphCleanupDialog.showModal();
    });
    el.cleanupRebuildBtn?.addEventListener('click', buildCleanupReview);
    el.cleanupLineSpacing?.addEventListener('change', buildCleanupReview);
    el.cleanupShortLimit?.addEventListener('change', buildCleanupReview);
    el.cleanupTargetLimit?.addEventListener('change', buildCleanupReview);
    el.cleanupApplyBtn?.addEventListener('click', applyCleanupReview);
    el.analyzeBtn.addEventListener('click', analyze);
    el.clearBtn.addEventListener('click', () => { if (el.sourceInput.value && !confirm('붙여넣은 강의를 비울까요?')) return; el.sourceInput.value=''; el.lectureTitle.value=''; analyze(); });
    el.stripLinksBtn.addEventListener('click', () => {
      let count=0;
      el.sourceInput.value = el.sourceInput.value.replace(/\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/gi, (_m,label)=>{count++;return label;});
      if(!count)return setMessage('Markdown 링크가 없습니다.');
      analyze(); setMessage(`링크 ${count}개 제거 · 표시문자는 유지`, 'ok');
    });
    el.stripBoldBtn.addEventListener('click', () => {
      const count = (el.sourceInput.value.match(/\*\*/g) || []).length;
      if (!count) return setMessage('** 문자열이 없습니다.');
      el.sourceInput.value = el.sourceInput.value.split('**').join(''); analyze(); setMessage(`** ${count}개 제거`, 'ok');
    });
    const updateReplaceCount = () => { const f=el.replaceFind.value; const n=f ? el.sourceInput.value.split(f).length-1 : 0; el.replaceCount.textContent=`${n}개 발견`; };
    el.replaceToolBtn.addEventListener('click', () => { el.replaceFind.value=''; el.replaceWith.value=''; updateReplaceCount(); el.replaceDialog.showModal(); setTimeout(()=>el.replaceFind.focus(),0); });
    el.replaceFind.addEventListener('input', updateReplaceCount);
    el.replaceAllBtn.addEventListener('click', () => { const f=el.replaceFind.value; if(!f) return; const n=el.sourceInput.value.split(f).length-1; if(!n) return updateReplaceCount(); el.sourceInput.value=el.sourceInput.value.split(f).join(el.replaceWith.value); el.replaceDialog.close(); analyze(); setMessage(`${n}개 문자열 변경 완료`, 'ok'); });
    let timer; el.sourceInput.addEventListener('input', () => { clearTimeout(timer); timer=setTimeout(analyze,220); });
    [el.lectureId, el.lectureFile].forEach(x => x.addEventListener('input', analyze));
    el.pickCoverBtn.addEventListener('click', async () => { try { const [handle] = await showOpenFilePicker({multiple:false,types:[{description:'Cover image',accept:{'image/*':['.png','.jpg','.jpeg','.webp']}}]}); state.pendingCoverFile = await handle.getFile(); state.coverCleared = false; renderCoverPreview(state.series, state.pendingCoverFile); } catch(err) { if(err.name !== 'AbortError') setMessage(err.message,'error'); } });
    el.clearCoverBtn.addEventListener('click', () => { state.pendingCoverFile = null; state.coverCleared = true; renderCoverPreview(state.series); });
    el.pickBookIntroBtn?.addEventListener('click', async () => {
      try {
        const [handle] = await showOpenFilePicker({multiple:false,types:[{description:'Book intro voice',accept:{'audio/wav':['.wav'],'audio/x-wav':['.wav']}}]});
        state.pendingBookIntroFile = await handle.getFile();
        state.bookIntroCleared = false;
        if (el.bookIntroPath) el.bookIntroPath.textContent = `${state.pendingBookIntroFile.name} · 저장 시 assets/book-intro.wav`;
      } catch(err) { if(err.name !== 'AbortError') setMessage(err.message,'error'); }
    });
    el.clearBookIntroBtn?.addEventListener('click', () => {
      state.pendingBookIntroFile = null; state.bookIntroCleared = true;
      if (el.bookIntroPath) el.bookIntroPath.textContent = '음성 없음';
    });
    el.refreshVoiceIndexBtn?.addEventListener('click', async () => {
      try {
        const index = await repo.refreshVoiceIndex();
        const castCount = Object.values(index.cast.ED || {}).flat().length + Object.values(index.cast.MUTE || {}).flat().length;
        const eventCount = Object.values(index.events?.ED || {}).flat().length + Object.values(index.events?.MUTE || {}).flat().length;
        setMessage(`Voice index 갱신 · transition ${index.transition.length}개 · CAST ${castCount}개 · event ${eventCount}개 · Fairy ${(index.fairy||[]).length}개`, 'ok');
      } catch(err) { setMessage(err.message, 'error'); }
    });
    el.editSeriesPrologue.addEventListener('input', () => el.prologueCount.textContent = `${el.editSeriesPrologue.value.length} / 500`);
    el.saveSeriesMetaBtn.addEventListener('click', saveSeriesMetadata);

    el.deleteLectureBtn.addEventListener('click', async () => {
      if(!state.series || !state.existingLecture) return;
      const lec={...state.existingLecture};
      if(!confirm(`강의 ${lec.id} · ${lec.title || lec.file}

${lec.file} 파일과 목차 항목을 삭제합니다. 계속할까요?`)) return;
      try{
        const updated=await repo.deleteLecture(state.series,lec.id);
        state.series=updated; state.existingLecture=null; state.speakerDrafts={};
        populateCategorySelects(); el.categorySelect.value=updated.meta.kind==='diary'?'__diary':updated.meta.kind==='journal'?'__journal':updated.meta.category; populateSeriesSelect(updated.meta.id); renderTree(); beginNewLecture(true);
        setMessage(`${lec.file} 삭제 · meta.json 갱신 완료`,'ok');
      }catch(err){setMessage(err.message,'error');}
    });
    const syncSeriesKind = () => {
      const special=['diary','journal'].includes(el.newSeriesKind.value);
      el.newSeriesCategory.disabled=special;
      el.newSeriesCategoryField?.classList.toggle('is-disabled',special);
    };
    el.newSeriesKind.addEventListener('change',syncSeriesKind); syncSeriesKind();

    el.readerAdminBtn?.addEventListener('click',()=>{const on=localStorage.getItem(READER_ADMIN_KEY)==='1';if(on)localStorage.removeItem(READER_ADMIN_KEY);else localStorage.setItem(READER_ADMIN_KEY,'1');updateReaderAdminButton();setMessage(`Reader Admin ${on?'OFF':'ON'} · 같은 origin의 Reader에 적용됩니다.`,'ok');});
    el.cleanupInboxBtn?.addEventListener('click',()=>{renderCleanupInbox();el.cleanupInboxDialog?.showModal();});
    el.cleanupInboxClose?.addEventListener('click',()=>el.cleanupInboxDialog?.close());
    el.cleanupInboxDialog?.addEventListener('click',e=>{if(e.target===el.cleanupInboxDialog)el.cleanupInboxDialog.close();});
    el.cleanupInboxList?.addEventListener('click',async e=>{const card=e.target.closest('[data-cleanup-id]');const action=e.target.closest('[data-cleanup-action]')?.dataset.cleanupAction;if(!card||!action)return;const rows=cleanupQueueLoad();const item=rows.find(x=>x.id===card.dataset.cleanupId);if(!item)return;try{if(action==='dismiss'){cleanupQueueSave(rows.filter(x=>x.id!==item.id));renderCleanupInbox();return;}if(action==='open'){if(!repo.root)throw new Error('Repository를 먼저 연결하세요.');await openCleanupSource(item);el.cleanupInboxDialog.close();setMessage('Cleanup 후보의 원문을 열었습니다.','ok');return;}if(action==='apply'){if(!repo.root)throw new Error('Repository를 먼저 연결하세요.');const type=item.type||'delete';const labels={delete:'삭제',replace:'교체',image:'이미지 삽입',block:'블록 변경'};if(!confirm(`${labels[type]||'편집'} 작업을 원문에 적용할까요?\n\n${item.text}`))return;const result=await repo.applyEditorialItem({...item,type});cleanupQueueSave(rows.filter(x=>x.id!==item.id));renderCleanupInbox();renderTree();setMessage(`${result.file} · ${labels[type]||'편집'} 적용 완료`,'ok');}}catch(err){setMessage(err.message,'error');alert(err.message);}});
    el.cleanupInboxExport?.addEventListener('click',exportCleanupQueue);
    el.cleanupInboxImport?.addEventListener('click',()=>el.cleanupInboxFile?.click());
    el.cleanupInboxFile?.addEventListener('change',async()=>{const file=el.cleanupInboxFile.files?.[0];if(!file)return;try{const data=JSON.parse(await file.text());const incoming=Array.isArray(data)?data:Array.isArray(data.items)?data.items:[];const current=cleanupQueueLoad();const ids=new Set(current.map(x=>x.id));for(const item of incoming){if(item&&item.id&&!ids.has(item.id)){current.push(item);ids.add(item.id);}}cleanupQueueSave(current);renderCleanupInbox();setMessage(`Editorial queue ${incoming.length}개 가져오기 완료`,'ok');}catch(err){setMessage(`Editorial queue 가져오기 실패: ${err.message}`,'error');}finally{el.cleanupInboxFile.value='';}});

    el.refreshObservatoryBtn?.addEventListener('click', async () => {
      if (!repo.root) { setMessage('Repository를 먼저 연결하세요.','error'); return; }
      try {
        const data=await repo.refreshObservatoryStats();
        setMessage(`관측소 갱신 · ${data.books}권 / ${data.lectures}강 / ${data.characters.toLocaleString()}자`,'ok');
      } catch(error) { setMessage(`관측소 갱신 실패: ${error.message}`,'error'); }
    });
    el.saveBtn.addEventListener('click', save);
  }

  document.addEventListener('DOMContentLoaded', async () => {
    initEls(); wire(); analyze(); updateReaderAdminButton(); updateCleanupInboxCount();
    if (!window.showDirectoryPicker) setMessage('Chrome/Edge의 localhost 환경에서 열어주세요. File System Access API가 필요합니다.', 'error');
  });
})();
