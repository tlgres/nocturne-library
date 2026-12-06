(()=>{'use strict';
const $=id=>document.getElementById(id);const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const json=async u=>{const r=await fetch(u,{cache:'no-store'});if(!r.ok)throw new Error(`${u}: ${r.status}`);return r.json()};
const text=async u=>{const r=await fetch(u,{cache:'no-store'});if(!r.ok)throw new Error(`${u}: ${r.status}`);return r.text()};
const readMinutes=chars=>Math.max(1,Math.ceil(Number(chars||0)/550));
function studyHref(s,l){return`study.html?series=${encodeURIComponent(s)}&lecture=${encodeURIComponent(l)}`}
function publicLectures(meta){return (meta.lectures||[]).filter(l=>l.publish!=='draft').slice().sort((a,b)=>String(a.id)==='00'?-1:String(b.id)==='00'?1:0)}
function completionKey(meta,lec){const group=meta.kind==='diary'?'__diary':meta.kind==='journal'?'__journal':meta.category||'';return `nocturne:webcomplete:v1:${group}:${meta.id}:${lec.id}`}
function isCompleted(meta,lec){return localStorage.getItem(completionKey(meta,lec))==='1'}


function characterAudioEnabled(){
  try { return JSON.parse(localStorage.getItem('nocturne:webprefs:v1')||'{}').characterAudio === true; } catch { return false; }
}
function playBookIntro(entry,meta){
  if(!characterAudioEnabled())return;
  const rel=String(meta.bookIntroAudio||'').trim();
  if(!rel)return;
  const src=new URL(`${entry.path}/${rel}`,location.href).href;
  const audio=new Audio(src); audio.preload='auto';
  let armed=true;
  const cleanup=()=>{document.removeEventListener('pointerdown',resume,true);document.removeEventListener('keydown',resume,true)};
  const resume=()=>{if(!armed)return;const p=audio.play();if(p?.then)p.then(()=>{armed=false;cleanup()}).catch(()=>{})};
  audio.addEventListener('ended',cleanup,{once:true});
  audio.addEventListener('error',()=>{armed=false;cleanup()},{once:true});
  const p=audio.play();
  if(p?.then)p.then(()=>{armed=false}).catch(()=>{document.addEventListener('pointerdown',resume,{capture:true,once:false});document.addEventListener('keydown',resume,{capture:true,once:false})});
}

function setSeo(meta){
  const description=String(meta.description||meta.prologue||'해체된 의미의 서재의 책.').replace(/\s+/g,' ').trim().slice(0,180);
  const canonical=new URL(`book.html?series=${encodeURIComponent(meta.id)}`,location.href).href;
  const desc=document.getElementById('seo-description'); if(desc) desc.setAttribute('content',description);
  const canon=document.getElementById('seo-canonical'); if(canon) canon.setAttribute('href',canonical);
  const ogTitle=document.getElementById('seo-og-title'); if(ogTitle) ogTitle.setAttribute('content',`${meta.title} · 해체된 의미의 서재`);
  const ogDesc=document.getElementById('seo-og-description'); if(ogDesc) ogDesc.setAttribute('content',description);
}
async function lectureStats(entry,lec){let chars=Number(lec.characters||0);if(!chars){try{const src=await text(`${entry.path}/${lec.file}`);chars=src.replace(/\[\[[\s\S]*?\]\]/g,'').length||src.length}catch{}}return{chars,minutes:Number(lec.readMinutes||0)||readMinutes(chars),date:lec.publishedAt||lec.createdAt||''}}
async function boot(){const p=new URLSearchParams(location.search),id=p.get('series');const [cats,lib]=await Promise.all([json('categories.json'),json('library.json')]);const entry=(lib.series||[]).find(x=>x.path?.split('/').pop()===id)||null;if(!entry)throw new Error('시리즈를 찾지 못했습니다.');const meta=await json(entry.meta);if(meta.publish==='draft')throw new Error('이 책은 아직 공개되지 않았습니다.');const cat=(cats.categories||[]).find(x=>x.slug===meta.category);const portal=meta.kind==='diary'?'diary':meta.kind==='journal'?'journal':'';document.title=`${meta.title} · 해체된 의미의 서재`;setSeo(meta);$('category-name').textContent=portal==='diary'?'유성 기록':portal==='journal'?'궤도 문헌실':(cat?.ko||meta.category||'서재');$('book-title').textContent=meta.title;$('book-description').textContent=meta.description||'';const visibleLectures=publicLectures(meta);$('book-meta').textContent=`${visibleLectures.length} lectures${meta.updatedAt?` · updated ${meta.updatedAt}`:''}`;$('back-shelf').href=portal?`auxiliary.html?view=${portal}`:`shelf.html?category=${encodeURIComponent(meta.category)}`;renderCover(entry,meta,cat,portal);playBookIntro(entry,meta);if(meta.prologue){$('prologue-wrap').hidden=false;$('book-prologue').textContent=meta.prologue}const lecs=visibleLectures;if(lecs.length){$('start-reading').href=studyHref(meta.id,lecs[0].id);const saved=localStorage.getItem(`deconstructed:lastlecture:v1:${meta.id}`);const target=lecs.find(x=>x.id===saved);if(target&&target.id!==lecs[0].id){$('continue-reading').hidden=false;$('continue-reading').href=studyHref(meta.id,target.id);$('continue-reading').textContent=`이어서 읽기 · ${target.title||target.id}`}}else{$('start-reading').hidden=true}const completedCount=lecs.filter(l=>isCompleted(meta,l)).length;const pct=lecs.length?Math.round(completedCount/lecs.length*100):0;const metaLine=$('book-meta');if(metaLine&&lecs.length){const wrap=document.createElement('div');wrap.className='book-progress';wrap.innerHTML=`<div class="book-progress-copy"><span>${completedCount} / ${lecs.length} lectures</span><strong>${pct}%</strong></div><div class="book-progress-track"><i style="width:${pct}%"></i></div>`;metaLine.insertAdjacentElement('afterend',wrap)}const stats=await Promise.all(lecs.map(l=>lectureStats(entry,l)));$('lecture-list').innerHTML=lecs.length?lecs.map((l,i)=>{const st=stats[i],done=isCompleted(meta,l);return`<a class="lecture-link ${done?'is-completed':''}" href="${studyHref(meta.id,l.id)}"><small>${esc(l.id==='00'?'00':String(i+1).padStart(2,'0'))}</small><span class="lecture-title-meta"><strong>${esc(l.title||l.id)}</strong></span><span class="lecture-link-tail">${done?'<em class="lecture-done" title="읽음">✓</em>':''}${st.date?`<em class="lecture-date">${esc(st.date)}</em>`:''}${st.minutes?`<em class="lecture-time">약 ${st.minutes}분</em>`:''}<span class="lecture-read">읽기 →</span></span></a>`}).join(''):'<div class="empty">아직 등록된 강의가 없습니다.</div>'}
function renderCover(entry,meta,cat,portal){const box=$('cover');if(meta.cover){const img=document.createElement('img');img.alt=`${meta.title} 표지`;img.src=new URL(`${entry.path}/${meta.cover}`,location.href).href;img.onerror=()=>fallback(box,meta,cat,portal);box.replaceChildren(img)}else fallback(box,meta,cat,portal)}
function fallback(box,meta,cat,portal){box.innerHTML=`<div class="cover-fallback"><small>${esc(portal==='diary'?'유성 기록':portal==='journal'?'궤도 문헌실':(cat?.ko||meta.category||'서재'))}</small><strong>${esc(meta.title)}</strong><span>${publicLectures(meta).length} LECTURES</span></div>`}
boot().catch(err=>{console.error(err);$('book-title').textContent='책을 불러오지 못했습니다.';$('book-description').textContent=err.message})})();
