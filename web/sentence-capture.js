(() => {
  'use strict';
  const Archive = window.NocturnSentenceArchive;
  if (!Archive) return;

  const $ = id => document.getElementById(id);
  const captureBtn = $('sentence-capture-button');
  const captureDialog = $('sentence-capture-dialog');
  const captureText = $('sentence-capture-text');
  const captureStatus = $('sentence-capture-status');
  const archiveToggle = $('sentence-archive-toggle');
  const archiveDialog = $('sentence-archive-dialog');
  const archiveList = $('sentence-archive-list');
  const archiveCount = $('sentence-archive-count');
  const reader = $('reader');
  let pendingText = '';

  const ESSENCE_LABEL = {logic:'논리',pathos:'감성',arcane:'신비',memory:'기억',will:'의지',void:'관조'};
  const CATEGORY_LABEL = {'basic-med':'기초의학','clin-med':'임상의학','science':'자연과학','math-cs':'수학·전산','law':'법학·제도','pol-econ':'정치·경제','philosophy':'철학·사상','religion':'신비·종교','language':'어학·언어','history':'역사·지리','soc-edu':'사회·교육','culture':'교양·처세'};

  function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
  function selectedText(){
    const sel=window.getSelection();
    if(!sel || sel.rangeCount===0 || sel.isCollapsed) return null;
    const range=sel.getRangeAt(0);
    const node=range.commonAncestorContainer.nodeType===1?range.commonAncestorContainer:range.commonAncestorContainer.parentElement;
    if(!node || !reader?.contains(node)) return null;
    const text=sel.toString().replace(/\s+/g,' ').trim();
    const len=[...text].length;
    if(len<5 || len>60) return null;
    return {text,range};
  }
  function hideCapture(){ if(captureBtn) captureBtn.hidden=true; }
  function showCaptureFromSelection(){
    const hit=selectedText();
    if(!hit){hideCapture();return;}
    pendingText=hit.text;
    const rect=hit.range.getBoundingClientRect();
    captureBtn.style.left=`${Math.min(window.innerWidth-130,Math.max(8,rect.left+rect.width/2-55))}px`;
    captureBtn.style.top=`${Math.max(8,rect.bottom+8)}px`;
    captureBtn.hidden=false;
  }

  reader?.addEventListener('mouseup',()=>setTimeout(showCaptureFromSelection,0));
  reader?.addEventListener('keyup',()=>setTimeout(showCaptureFromSelection,0));
  document.addEventListener('mousedown',e=>{if(e.target!==captureBtn && !reader?.contains(e.target)) hideCapture();});
  window.addEventListener('scroll',hideCapture,true);

  captureBtn?.addEventListener('click',()=>{
    if(!pendingText)return;
    captureText.textContent=`「${pendingText}」`;
    captureStatus.textContent=`${Archive.load().length} / ${Archive.MAX_ITEMS}`;
    captureDialog.showModal();
    hideCapture();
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
    setTimeout(()=>captureDialog.close(),420);
    window.getSelection()?.removeAllRanges();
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
