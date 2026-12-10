(() => {
  'use strict';
  const Archive = window.NocturnSentenceArchive;
  if (!Archive) return;

  const $ = id => document.getElementById(id);
  const tools = $('reader-selection-tools');
  const captureBtn = $('sentence-capture-button');
  const markBtn = $('sentence-mark-button');
  const cleanupBtn = $('sentence-cleanup-button');
  const editBtn = $('sentence-edit-button');
  const imageBtn = $('sentence-image-button');
  const blockBtn = $('sentence-block-button');
  const editDialog = $('reader-edit-dialog');
  const editOriginal = $('reader-edit-original');
  const editReplacement = $('reader-edit-replacement');
  const imageDialog = $('reader-image-dialog');
  const imageUrl = $('reader-image-url');
  const blockDialog = $('reader-block-dialog');
  const markColorInput = $('sentence-mark-color');
  const toast = $('reader-selection-toast');
  const toastText = $('reader-selection-toast-text');
  const undoBtn = $('reader-selection-undo');
  const captureDialog = $('sentence-capture-dialog');
  const captureText = $('sentence-capture-text');
  const captureStatus = $('sentence-capture-status');
  const archiveToggle = $('sentence-archive-toggle');
  const archiveDialog = $('sentence-archive-dialog');
  const archiveList = $('sentence-archive-list');
  const archiveCount = $('sentence-archive-count');
  const reader = $('reader');

  const ADMIN_KEY = 'nocturn:reader-admin:v1';
  const CLEANUP_KEY = 'nocturn:cleanup-queue:v1';
  const MARK_COLOR_KEY = 'nocturn:reader-mark-color:v1';
  let pendingText = '';
  let pendingRange = null;
  let toastTimer = 0;
  let lastAction = null;

  const ESSENCE_LABEL = {logic:'논리',pathos:'감성',arcane:'신비',memory:'기억',will:'의지',void:'관조'};
  const CATEGORY_LABEL = {'basic-med':'기초의학','clin-med':'임상의학','science':'자연과학','math-cs':'수학·전산','law':'법학·제도','pol-econ':'정치·경제','philosophy':'철학·사상','religion':'신비·종교','language':'어학·언어','history':'역사·지리','soc-edu':'사회·교육','culture':'교양·처세'};

  function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
  function loadJson(key, fallback){try{const v=JSON.parse(localStorage.getItem(key)||'');return v??fallback;}catch{return fallback;}}
  function saveJson(key, value){localStorage.setItem(key,JSON.stringify(value));}
  function uid(){return `cln-${Date.now().toString(36)}-${Math.random().toString(36).slice(2,8)}`;}

  function syncAdminFromUrl(){
    const value=new URLSearchParams(location.search).get('admin');
    if(value==='1') localStorage.setItem(ADMIN_KEY,'1');
    if(value==='0') localStorage.removeItem(ADMIN_KEY);
  }
  syncAdminFromUrl();
  const isAdmin=()=>localStorage.getItem(ADMIN_KEY)==='1';
  for(const btn of [cleanupBtn,editBtn,imageBtn,blockBtn]) if(btn) btn.hidden=!isAdmin();
  document.documentElement.classList.toggle('reader-admin-mode',isAdmin());
  const markColor = localStorage.getItem(MARK_COLOR_KEY) || '#d6b35d';
  if(markColorInput) markColorInput.value = /^#[0-9a-f]{6}$/i.test(markColor) ? markColor : '#d6b35d';
  document.documentElement.style.setProperty('--reader-mark-color', markColorInput?.value || '#d6b35d');
  markColorInput?.addEventListener('input',()=>{
    localStorage.setItem(MARK_COLOR_KEY,markColorInput.value);
    document.documentElement.style.setProperty('--reader-mark-color',markColorInput.value);
  });

  function selectionHit(){
    const sel=window.getSelection();
    if(!sel || sel.rangeCount===0 || sel.isCollapsed) return null;
    const range=sel.getRangeAt(0);
    const node=range.commonAncestorContainer.nodeType===1?range.commonAncestorContainer:range.commonAncestorContainer.parentElement;
    if(!node || !reader?.contains(node)) return null;
    if(node.closest?.('.reader-selection-mark,.reader-cleanup-hidden')) return null;
    const text=sel.toString().replace(/\s+/g,' ').trim();
    const len=[...text].length;
    if(len<1 || len>500) return null;
    return {text,len,range:range.cloneRange()};
  }
  function hideTools(){if(tools)tools.hidden=true;}
  function showToolsFromSelection(){
    const hit=selectionHit();
    if(!hit){hideTools();return;}
    pendingText=hit.text; pendingRange=hit.range;
    if(captureBtn){
      const canCapture=hit.len>=5 && hit.len<=60;
      captureBtn.hidden=!canCapture;
      captureBtn.disabled=!canCapture;
    }
    for(const btn of [cleanupBtn,editBtn,imageBtn,blockBtn]) if(btn) btn.hidden=!isAdmin();
    const rect=hit.range.getBoundingClientRect();
    tools.style.left=`${Math.min(window.innerWidth-tools.offsetWidth-8,Math.max(8,rect.left+rect.width/2-(tools.offsetWidth||150)/2))}px`;
    tools.style.top=`${Math.min(window.innerHeight-48,Math.max(8,rect.bottom+8))}px`;
    tools.hidden=false;
  }
  function clearSelection(){window.getSelection()?.removeAllRanges();pendingRange=null;pendingText='';hideTools();}
  function showToast(message, canUndo=false){
    clearTimeout(toastTimer); toastText.textContent=message; undoBtn.hidden=!canUndo; toast.hidden=false;
    toastTimer=setTimeout(()=>{toast.hidden=true;undoBtn.hidden=true;},4200);
  }

  function textSegmentsForRange(range){
    const walker=document.createTreeWalker(reader,NodeFilter.SHOW_TEXT,{acceptNode(node){
      if(!node.nodeValue) return NodeFilter.FILTER_REJECT;
      try{return range.intersectsNode(node)?NodeFilter.FILTER_ACCEPT:NodeFilter.FILTER_REJECT;}catch{return NodeFilter.FILTER_REJECT;}
    }});
    const rows=[]; let node;
    while((node=walker.nextNode())){
      let start=0,end=node.nodeValue.length;
      if(node===range.startContainer) start=range.startOffset;
      if(node===range.endContainer) end=range.endOffset;
      if(end>start) rows.push({node,start,end});
    }
    return rows;
  }
  function wrapRange(range,className){
    const rows=textSegmentsForRange(range); const wrappers=[];
    for(let i=rows.length-1;i>=0;i--){
      const {node,start,end}=rows[i];
      if(!node.isConnected) continue;
      const r=document.createRange();r.setStart(node,start);r.setEnd(node,end);
      const span=document.createElement('span');span.className=className;
      try{r.surroundContents(span);wrappers.push(span);}catch(_){ }
    }
    return wrappers;
  }
  function unwrapAll(wrappers){
    for(const span of wrappers||[]){if(!span?.isConnected)continue;const parent=span.parentNode;while(span.firstChild)parent.insertBefore(span.firstChild,span);span.remove();parent.normalize();}
  }
  function contextForRange(range){
    try{
      const before=document.createRange();before.selectNodeContents(reader);before.setEnd(range.startContainer,range.startOffset);
      const after=document.createRange();after.selectNodeContents(reader);after.setStart(range.endContainer,range.endOffset);
      return {before:before.toString().replace(/\s+/g,' ').trim().slice(-100),after:after.toString().replace(/\s+/g,' ').trim().slice(0,100)};
    }catch{return {before:'',after:''};}
  }

  function editorialBase(type){
    if(!isAdmin()||!pendingRange||!pendingText)return null;
    const ctx=window.NocturnReaderContext?.(); if(!ctx)return null;
    const context=contextForRange(pendingRange);
    return {id:uid(),type,text:pendingText,seriesId:ctx.seriesId,seriesTitle:ctx.seriesTitle,lectureId:ctx.lectureId,lectureTitle:ctx.lectureTitle,category:ctx.category,sectionIndex:ctx.sectionIndex,before:context.before,after:context.after,createdAt:new Date().toISOString()};
  }
  function enqueueEditorial(item,message,wrappers=[]){
    if(!item)return;
    const queue=loadJson(CLEANUP_KEY,[]); queue.unshift(item); saveJson(CLEANUP_KEY,queue.slice(0,300));
    lastAction={type:'editorial',item,wrappers}; clearSelection(); showToast(`${message} (${queue.length})`,true);
    window.dispatchEvent(new CustomEvent('nocturn:cleanup-queue-change'));
  }

  reader?.addEventListener('mouseup',()=>setTimeout(showToolsFromSelection,0));
  reader?.addEventListener('keyup',()=>setTimeout(showToolsFromSelection,0));
  document.addEventListener('mousedown',e=>{if(!tools?.contains(e.target)&&!reader?.contains(e.target))hideTools();});
  window.addEventListener('scroll',hideTools,true);
  tools?.addEventListener('mousedown',e=>{if(!e.target.closest('input,.reader-mark-color'))e.preventDefault();});

  captureBtn?.addEventListener('click',()=>{
    if(!pendingText || [...pendingText].length<5 || [...pendingText].length>60)return;
    captureText.textContent=`「${pendingText}」`;
    captureStatus.textContent=`${Archive.load().length} / ${Archive.MAX_ITEMS}`;
    captureDialog.showModal(); hideTools();
  });

  markBtn?.addEventListener('click',()=>{
    if(!pendingRange)return;
    const wrappers=wrapRange(pendingRange,'reader-selection-mark');
    const color=markColorInput?.value || '#d6b35d';
    const markId=`mark-${Date.now().toString(36)}-${Math.random().toString(36).slice(2,6)}`;
    wrappers.forEach(span=>{span.style.setProperty('--reader-mark-color',color);span.dataset.readerMarkId=markId;span.title='클릭하여 표시 지우기';});
    clearSelection();
    if(wrappers.length){lastAction={type:'mark',wrappers};showToast('▧ 이번 읽기 동안 표시했습니다.',true);}
  });

  reader?.addEventListener('click',e=>{
    const mark=e.target.closest?.('.reader-selection-mark');
    if(!mark||!reader.contains(mark))return;
    e.preventDefault();e.stopPropagation();
    const id=mark.dataset.readerMarkId;
    const wrappers=id?[...reader.querySelectorAll(`.reader-selection-mark[data-reader-mark-id="${CSS.escape(id)}"]`)]:[mark];
    unwrapAll(wrappers);
    if(lastAction?.type==='mark'&&lastAction.wrappers?.some(span=>wrappers.includes(span)))lastAction=null;
    showToast('▧ 표시를 지웠습니다.');
  });

  cleanupBtn?.addEventListener('click',()=>{
    const item=editorialBase('delete'); if(!item)return;
    const wrappers=wrapRange(pendingRange,'reader-cleanup-hidden');
    enqueueEditorial(item,'× 삭제 요청을 Editorial inbox에 보냈습니다.',wrappers);
  });

  editBtn?.addEventListener('click',()=>{
    if(!isAdmin()||!pendingRange||!pendingText)return;
    editOriginal.textContent=`「${pendingText}」`; editReplacement.value=pendingText;
    editDialog?.showModal(); hideTools(); setTimeout(()=>{editReplacement?.focus();editReplacement?.select();},0);
  });
  $('reader-edit-submit')?.addEventListener('click',()=>{
    const replacement=String(editReplacement?.value||'').trim(); if(!replacement){alert('바꿀 문장을 입력하세요.');return;}
    const item=editorialBase('replace'); if(!item)return; item.replacement=replacement;
    editDialog?.close(); enqueueEditorial(item,'✎ 수정 요청을 Editorial inbox에 보냈습니다.');
  });

  imageBtn?.addEventListener('click',()=>{
    if(!isAdmin()||!pendingRange||!pendingText)return;
    imageUrl.value=''; imageDialog?.showModal(); hideTools(); setTimeout(()=>imageUrl?.focus(),0);
  });
  $('reader-image-submit')?.addEventListener('click',()=>{
    const url=String(imageUrl?.value||'').trim();
    if(!/^https?:\/\//i.test(url)){alert('http:// 또는 https:// direct image URL을 입력하세요.');return;}
    const item=editorialBase('image'); if(!item)return; item.url=url; item.position='after-paragraph';
    imageDialog?.close(); enqueueEditorial(item,'▧ 이미지 삽입 요청을 Editorial inbox에 보냈습니다.');
  });

  blockBtn?.addEventListener('click',()=>{if(!isAdmin()||!pendingRange||!pendingText)return;blockDialog?.showModal();hideTools();});
  blockDialog?.addEventListener('click',e=>{
    const btn=e.target.closest('[data-block-type]'); if(!btn)return;
    const item=editorialBase('block'); if(!item)return; item.blockType=btn.dataset.blockType;
    blockDialog.close(); enqueueEditorial(item,`◫ ${item.blockType} 변경 요청을 Editorial inbox에 보냈습니다.`);
  });

  undoBtn?.addEventListener('click',()=>{
    if(!lastAction)return;
    if(lastAction.type==='editorial'){
      const queue=loadJson(CLEANUP_KEY,[]).filter(x=>x.id!==lastAction.item.id);saveJson(CLEANUP_KEY,queue);
      unwrapAll(lastAction.wrappers);
      window.dispatchEvent(new CustomEvent('nocturn:cleanup-queue-change'));
    } else if(lastAction.type==='mark') {
      unwrapAll(lastAction.wrappers);
    }
    lastAction=null; toast.hidden=true; undoBtn.hidden=true;
  });

  document.addEventListener('keydown',e=>{
    if(tools?.hidden||!pendingRange)return;
    const target=e.target; if(target?.matches?.('input,textarea,select')||target?.isContentEditable)return;
    if(e.key==='Escape'){hideTools();return;}
    if((e.key==='r'||e.key==='R')&&!e.ctrlKey&&!e.metaKey&&!e.altKey){e.preventDefault();markBtn?.click();}
    if((e.key==='x'||e.key==='X')&&isAdmin()&&!e.ctrlKey&&!e.metaKey&&!e.altKey){e.preventDefault();cleanupBtn?.click();}
    if((e.key==='e'||e.key==='E')&&isAdmin()&&!e.ctrlKey&&!e.metaKey&&!e.altKey){e.preventDefault();editBtn?.click();}
    if((e.key==='i'||e.key==='I')&&isAdmin()&&!e.ctrlKey&&!e.metaKey&&!e.altKey){e.preventDefault();imageBtn?.click();}
    if((e.key==='b'||e.key==='B')&&isAdmin()&&!e.ctrlKey&&!e.metaKey&&!e.altKey){e.preventDefault();blockBtn?.click();}
  });

  $('sentence-capture-close')?.addEventListener('click',()=>captureDialog.close());
  captureDialog?.addEventListener('click',e=>{if(e.target===captureDialog)captureDialog.close();});
  $('sentence-essence-grid')?.addEventListener('click',e=>{
    const btn=e.target.closest('[data-essence]'); if(!btn||!pendingText)return;
    const ctx=window.NocturnReaderContext?.(); if(!ctx)return;
    const source={...ctx,url:`study.html?series=${encodeURIComponent(ctx.seriesId)}&lecture=${encodeURIComponent(ctx.lectureId)}&section=${ctx.sectionIndex}`};
    const result=Archive.add({text:pendingText,category:ctx.category,essence:btn.dataset.essence,source});
    if(!result.ok){captureStatus.textContent=result.reason==='full'?'문장 서고가 가득 찼습니다. (20 / 20)':'저장하지 못했습니다.';return;}
    captureStatus.textContent=`✦ ${ESSENCE_LABEL[btn.dataset.essence]}로 채집했습니다. ${result.items.length} / ${Archive.MAX_ITEMS}`;
    setTimeout(()=>captureDialog.close(),420); clearSelection();
  });

  function renderArchive(){
    const items=Archive.load(); const teamCount=items.filter(x=>x.battle).length;
    archiveCount.textContent=`${items.length} / ${Archive.MAX_ITEMS} · 출전 ${teamCount} / ${Archive.MAX_TEAM}`;
    archiveList.innerHTML=items.length?items.map(item=>`<article class="sentence-archive-item ${item.battle?'is-battle':''}" data-id="${esc(item.id)}">\n      <div class="sentence-archive-main"><blockquote>「${esc(item.text)}」</blockquote><p>${esc(CATEGORY_LABEL[item.category]||item.category)} · <b>${esc(ESSENCE_LABEL[item.essence]||item.essence)}</b><span>${esc(item.source?.seriesTitle||'')} ${item.source?.lectureTitle?'· '+esc(item.source.lectureTitle):''}</span></p></div>\n      <div class="sentence-archive-actions"><button type="button" data-action="battle">${item.battle?'✦ 출전 중':'출전'}</button>${item.source?.url?`<a href="${esc(item.source.url)}">원문</a>`:''}<button type="button" data-action="remove" title="문장 삭제">×</button></div>\n    </article>`).join(''):'<div class="sentence-archive-empty">아직 채집한 문장이 없습니다.<br>Reader 본문에서 마음에 드는 문장을 드래그해보세요.</div>';
  }
  archiveToggle?.addEventListener('click',()=>{renderArchive();archiveDialog.showModal();});
  $('sentence-archive-close')?.addEventListener('click',()=>archiveDialog.close());
  archiveDialog?.addEventListener('click',e=>{if(e.target===archiveDialog)archiveDialog.close();});
  archiveList?.addEventListener('click',e=>{
    const row=e.target.closest('[data-id]'); const action=e.target.closest('[data-action]')?.dataset.action; if(!row||!action)return;
    if(action==='remove') Archive.remove(row.dataset.id);
    if(action==='battle'){
      const item=Archive.load().find(x=>x.id===row.dataset.id); if(!item)return;
      const r=Archive.setBattle(item.id,!item.battle);
      if(!r.ok && r.reason==='team-full'){alert('출전 문장은 최대 3개입니다.');return;}
    }
    renderArchive();
  });
  window.addEventListener('nocturn:sentence-archive-change',()=>{if(archiveDialog?.open)renderArchive();});
})();
