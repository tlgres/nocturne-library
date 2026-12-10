/* v0.45 - local, persistent reader annotations.
 * The public reader is static; annotations never mutate Markdown or GitHub.
 * Each anchor is scoped to a lecture/section and is restored from a text
 * fingerprint with context-based disambiguation after every section render.
 */
(() => {
  'use strict';
  const KEY = 'nocturn:reader-annotations:v1';
  const ADMIN_KEY = 'nocturn:reader-admin:v1';
  const reader = document.getElementById('reader');
  const tools = document.getElementById('reader-selection-tools');
  const button = document.getElementById('sentence-annotation-button');
  const dialog = document.getElementById('reader-annotation-dialog');
  const textarea = document.getElementById('reader-annotation-input');
  const quote = document.getElementById('reader-annotation-quote');
  const saveButton = document.getElementById('reader-annotation-save');
  const deleteButton = document.getElementById('reader-annotation-delete');
  const exportButton = document.getElementById('reader-annotation-export');
  const importInput = document.getElementById('reader-annotation-import');
  const popup = document.getElementById('reader-annotation-tooltip');
  if (!reader || !tools || !button || !dialog || !popup) return;

  const isAdmin = () => localStorage.getItem(ADMIN_KEY) === '1';
  const uid = () => `ann-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  let pendingRange = null;
  let currentId = null;
  let activeId = null;
  let renderedKey = '';
  let scheduled = false;
  const normalize = s => String(s || '').replace(/\s+/g, ' ').trim();

  function validAnnotation(x) {
    return x && typeof x.id === 'string' && typeof x.seriesId === 'string' && typeof x.lectureId === 'string'
      && Number.isInteger(x.sectionIndex) && Number.isInteger(x.anchor?.start) && x.anchor.start >= 0
      && typeof x.anchor.exact === 'string' && x.anchor.exact.length > 0 && x.anchor.exact.length <= 500
      && typeof x.anchor.before === 'string' && typeof x.anchor.after === 'string'
      && typeof x.note === 'string' && x.note.length <= 10000;
  }
  function load() {
    try { const data = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(data) ? data.filter(validAnnotation) : []; }
    catch (_) { return []; }
  }
  function persist(rows) {
    try { localStorage.setItem(KEY, JSON.stringify(rows)); return true; }
    catch (_) { alert('주석을 저장하지 못했습니다. 브라우저 저장 공간을 확인해주세요.'); return false; }
  }
  function context() { return window.NocturnReaderContext?.() || null; }
  function contextKey(c) { return c ? `${c.seriesId}\u0000${c.lectureId}\u0000${c.sectionIndex}` : ''; }
  const sameContext = (a, c) => a.seriesId === c.seriesId && a.lectureId === c.lectureId && Number(a.sectionIndex) === Number(c.sectionIndex);

  function body() { return reader.querySelector('.section-body'); }
  function nodesIn(root) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (!node.nodeValue || !node.nodeValue.length) return NodeFilter.FILTER_REJECT;
        if (node.parentElement?.closest('button,input,textarea,script,style,.reader-cleanup-hidden')) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    const list = []; let node;
    while ((node = walker.nextNode())) list.push(node);
    return list;
  }
  function stream(root) {
    const nodes = nodesIn(root);
    let text = '';
    const offsets = [];
    for (const node of nodes) { offsets.push(text.length); text += node.nodeValue; }
    return {nodes,offsets,text};
  }
  function position(s, node, offset) {
    if (node.nodeType === Node.TEXT_NODE) {
      const index = s.nodes.indexOf(node);
      if (index !== -1) return s.offsets[index] + offset;
    }
    // Fallback for a Range whose endpoint is an element boundary.
    const r = document.createRange();
    try { r.setStart(node, offset); r.collapse(true); }
    catch (_) { return null; }
    for (let i = 0; i < s.nodes.length; i++) {
      const n = s.nodes[i];
      const end = document.createRange(); end.selectNodeContents(n); end.collapse(false);
      if (r.compareBoundaryPoints(Range.START_TO_START, end) <= 0) {
        const begin = document.createRange(); begin.selectNodeContents(n); begin.collapse(true);
        if (r.compareBoundaryPoints(Range.START_TO_START, begin) <= 0) return s.offsets[i];
        return s.offsets[i] + n.length;
      }
    }
    return s.text.length;
  }
  function anchorForRange(range) {
    const root = body(); if (!root || !root.contains(range.commonAncestorContainer)) return null;
    const s = stream(root);
    const start = position(s, range.startContainer, range.startOffset);
    const end = position(s, range.endContainer, range.endOffset);
    if (start == null || end == null || end <= start) return null;
    const exact = s.text.slice(start, end);
    if (!normalize(exact) || [...exact].length > 500) return null;
    return {start, exact, before:s.text.slice(Math.max(0,start-72),start),after:s.text.slice(end,end+72)};
  }
  function selectRange(root, s, start, end) {
    const find = (offset, isEnd) => {
      for (let i=0; i<s.nodes.length; i++) {
        const base = s.offsets[i], len = s.nodes[i].nodeValue.length;
        if (offset >= base && (offset < base + len || (isEnd && offset === base + len))) return [s.nodes[i],offset-base];
      }
      if (s.nodes.length && offset === s.text.length) return [s.nodes.at(-1),s.nodes.at(-1).length];
      return null;
    };
    const a = find(start, false), b = find(end, true); if (!a || !b) return null;
    const range = document.createRange();
    try { range.setStart(...a);range.setEnd(...b); return range; }
    catch (_) { return null; }
  }
  function bestMatch(s, anchor) {
    const q = anchor.exact || '';
    if (!q) return null;
    // First try original offsets, which are stable for unchanged content.
    if (s.text.slice(anchor.start, anchor.start + q.length) === q) return [anchor.start,anchor.start+q.length];
    let at = -1; const matches = [];
    while ((at = s.text.indexOf(q, at+1)) !== -1) {matches.push(at); if(matches.length > 100) break;}
    if (!matches.length) return null;
    if (matches.length === 1) return [matches[0],matches[0]+q.length];
    const score = i => {
      let n=0;
      for(let k=1;k<=Math.min(40,anchor.before.length,i);k++) {if(s.text[i-k]!==anchor.before[anchor.before.length-k]) break;n++;}
      for(let k=0;k<Math.min(40,anchor.after.length);k++) {if(s.text[i+q.length+k]!==anchor.after[k]) break;n++;}
      return n;
    };
    const ranked=matches.map(i=>({i,n:score(i)})).sort((a,b)=>b.n-a.n);
    // Ambiguous repeated quotes must remain unmarked, not mis-anchored.
    if (ranked.length>1 && ranked[0].n===ranked[1].n) return null;
    return [ranked[0].i,ranked[0].i+q.length];
  }
  function unwrap(spans) {
    for(const span of spans){if(!span.isConnected)continue;const parent=span.parentNode;while(span.firstChild)parent.insertBefore(span.firstChild,span);span.remove();}
  }
  function wrap(range, id) {
    const root=body();if(!root)return [];
    const s=stream(root), rows=[];
    for(let i=0;i<s.nodes.length;i++) {
      const n=s.nodes[i],r=document.createRange();r.selectNodeContents(n);
      if(!range.intersectsNode(n))continue;
      let a=0,b=n.length;
      if(n===range.startContainer)a=range.startOffset;
      if(n===range.endContainer)b=range.endOffset;
      if (b>a) rows.push({node:n,a,b});
    }
    const spans=[];
    for(let i=rows.length-1;i>=0;i--){
      const {node,a,b}=rows[i];if(!node.isConnected)continue;
      const r=document.createRange();r.setStart(node,a);r.setEnd(node,b);
      const span=document.createElement('span');span.className='reader-annotation-mark';span.dataset.annotationId=id;
      try{r.surroundContents(span);spans.push(span);}catch(_){}
    }
    return spans;
  }
  function refresh() {
    const c=context(), root=body(), k=contextKey(c);
    if(!c||!root)return;
    hidePopup();
    const existing=[...root.querySelectorAll('.reader-annotation-mark')];
    unwrap(existing);
    const items=load().filter(x=>sameContext(x,c));
    // Resolve all anchors before DOM mutation so offsets stay consistent.
    const s=stream(root);
    const located=items.map(item=>({item,match:bestMatch(s,item.anchor)})).filter(x=>x.match);
    located.sort((a,b)=>b.match[0]-a.match[0]);
    for(const {item,match} of located){
      const live=stream(root);
      const r=selectRange(root,live,...match);
      if(r)wrap(r,item.id);
    }
    renderedKey=k;
  }
  function requestRefresh() {
    if(scheduled)return;scheduled=true;
    requestAnimationFrame(()=>{scheduled=false;refresh();});
  }
  // The Reader replaces its direct child on block navigation. Listening only
  // to direct child changes avoids a mutation-observer loop from annotation spans.
  new MutationObserver(()=>requestRefresh()).observe(reader,{childList:true});
  requestRefresh();

  function showPopup(mark){
    const item=load().find(x=>x.id===mark.dataset.annotationId);if(!item)return;
    popup.textContent=item.note;
    // Short notes remain small; long/list-form notes gain horizontal room.
    const lines=item.note.split('\n');
    const longest=Math.max(...lines.map(line=>line.length),0);
    const width=Math.min(660,Math.max(290,Math.round(235+Math.sqrt(item.note.length)*21),longest>48?420:0));
    popup.style.setProperty('--annotation-width',`${Math.min(width,innerWidth-24)}px`);
    popup.hidden=false; activeId=item.id;
    const r=mark.getBoundingClientRect();
    popup.style.left=`${Math.max(10,Math.min(innerWidth-popup.offsetWidth-10,r.left))}px`;
    const above=r.top-popup.offsetHeight-10;
    popup.style.top=`${above>10?above:Math.min(innerHeight-popup.offsetHeight-10,r.bottom+10)}px`;
  }
  function hidePopup(){popup.hidden=true;activeId=null;}
  reader.addEventListener('pointerover',e=>{
    const mark=e.target.closest?.('.reader-annotation-mark');if(mark&&reader.contains(mark))showPopup(mark);
  });
  reader.addEventListener('pointerout',e=>{
    const mark=e.target.closest?.('.reader-annotation-mark');
    if(mark && !e.relatedTarget?.closest?.(`.reader-annotation-mark[data-annotation-id="${mark.dataset.annotationId}"]`))hidePopup();
  });
  reader.addEventListener('click',e=>{
    const mark=e.target.closest?.('.reader-annotation-mark');if(!mark||!reader.contains(mark))return;
    e.preventDefault();e.stopPropagation();
    const item=load().find(x=>x.id===mark.dataset.annotationId);if(!item)return;
    if(!isAdmin()){showPopup(mark);return;}
    openEditor(item);
  });
  window.addEventListener('scroll',hidePopup,true);

  function rememberSelection(){
    const sel=window.getSelection();
    if(!sel||sel.isCollapsed||!sel.rangeCount){pendingRange=null;return;}
    const range=sel.getRangeAt(0).cloneRange();
    const root=body();
    if(!root||!root.contains(range.commonAncestorContainer)||!normalize(sel.toString())){pendingRange=null;return;}
    pendingRange=range;
  }
  reader.addEventListener('mouseup',()=>setTimeout(rememberSelection,0));
  reader.addEventListener('keyup',()=>setTimeout(rememberSelection,0));
  document.addEventListener('selectionchange',()=>{
    // Preserve selection while clicking toolbar or entering the editor.
    if(!tools.hidden && window.getSelection()?.isCollapsed)return;
  });
  button.hidden=!isAdmin();
  function openEditor(item=null) {
    if(!isAdmin())return;
    currentId=item?.id||null;
    quote.textContent=item?`「${item.anchor.exact}」`:`「${normalize(pendingRange?.toString())}」`;
    textarea.value=item?.note||'';
    deleteButton.hidden=!item;
    hidePopup();dialog.showModal();setTimeout(()=>textarea.focus(),0);
  }
  button.addEventListener('click',()=>{
    if(!isAdmin())return;
    rememberSelection();
    if(!pendingRange && !normalize(window.getSelection()?.toString()))return;
    if(!pendingRange)pendingRange=window.getSelection().getRangeAt(0).cloneRange();
    tools.hidden=true;openEditor();
  });
  document.addEventListener('keydown',e=>{
    if(!isAdmin()||tools.hidden||!['n','N'].includes(e.key)||e.ctrlKey||e.metaKey||e.altKey)return;
    if(e.target?.closest?.('input,textarea,select,[contenteditable]'))return;
    e.preventDefault();button.click();
  });
  saveButton.addEventListener('click',()=>{
    const note=textarea.value.trim();if(!note){textarea.focus();return;}
    const rows=load();
    if(currentId){const row=rows.find(x=>x.id===currentId);if(!row)return;row.note=note;row.updatedAt=new Date().toISOString();}
    else {
      const c=context(),range=pendingRange,anchor=range&&anchorForRange(range);
      if(!c||!anchor){alert('선택 위치를 확인할 수 없습니다. 본문을 다시 드래그해 주세요.');return;}
      rows.push({id:uid(),seriesId:c.seriesId,lectureId:c.lectureId,sectionIndex:c.sectionIndex,anchor,note,createdAt:new Date().toISOString()});
    }
    if(!persist(rows))return;
    dialog.close();pendingRange=null;window.getSelection()?.removeAllRanges();tools.hidden=true;
    requestRefresh();
  });
  deleteButton.addEventListener('click',()=>{
    if(!currentId||!isAdmin())return;
    if(!persist(load().filter(x=>x.id!==currentId)))return;
    dialog.close();requestRefresh();
  });
  dialog.addEventListener('close',()=>{pendingRange=null;});
  exportButton.addEventListener('click',()=>{
    const blob=new Blob([JSON.stringify({format:'nocturn-reader-annotations',version:1,annotations:load()},null,2)],{type:'application/json'});
    const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='nocturn-reader-annotations.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);
  });
  importInput.addEventListener('change',async()=>{
    const file=importInput.files?.[0];importInput.value='';if(!file)return;
    let parsed;try{parsed=JSON.parse(await file.text());}catch(_){alert('올바른 JSON 파일이 아닙니다.');return;}
    if(parsed?.format!=='nocturn-reader-annotations'||parsed.version!==1||!Array.isArray(parsed.annotations)){alert('Nocturn 주석 JSON 형식이 아닙니다.');return;}
    const safe=parsed.annotations.filter(validAnnotation);
    const merged=new Map(load().map(x=>[x.id,x]));safe.forEach(x=>merged.set(x.id,x));
    if(persist([...merged.values()])){alert(`${safe.length}개 주석을 가져왔습니다. (동일 ID는 갱신)`);dialog.close();requestRefresh();}
  });
})();
