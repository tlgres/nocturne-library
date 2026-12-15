(() => {
  'use strict';
  const VERSION='v1';
  const DONE_KEY='nocturne:tutorial:completed:'+VERSION;
  const FRONT_KEY='nocturne:front-mode:v1';
  const PREF_KEY='nocturne:webprefs:v1';
  const pages=[
    {tag:'01 / THE LIBRARY',title:'해체된 의미의 서재',copy:'여기는 여러 분야의 글과 강의를 모아둔 작은 서재입니다. 흩어진 문장 속에서 마음에 남는 것을 발견하면, 그곳부터 읽어도 좋습니다.',image:'assets/tutorial/library.webp'},
    {tag:'02 / THE READER',title:'문장 사이를 거닐다',copy:'강의는 읽기 좋은 구간으로 나뉘어 있습니다. 앞으로 나아가고, 잠시 멈추고, 질문을 풀어보세요. 화면의 색상과 문단 간격도 정할 수 있습니다.',image:'assets/tutorial/reader.webp'},
    {tag:'03 / THE COMPANIONS',title:'동행자를 초대할까요?',copy:'이드와 뮤트는 강의 사이에 등장하는 두 동행자입니다. 혼자 조용히 읽어도, 대화를 곁에 두어도 괜찮습니다. 음악도 원하는 경우에만 재생합니다.',image:'assets/tutorial/settings.webp'}
  ];
  function readPrefs(){try{const p=JSON.parse(localStorage.getItem(PREF_KEY)||'{}');return p&&typeof p==='object'&&!Array.isArray(p)?p:{};}catch(_){return {};}}
  const prefs=readPrefs();
  const form={
    front:(()=>{try{return localStorage.getItem(FRONT_KEY)==='lite'?'lite':'full';}catch(_){return 'full';}})(),
    theme:['nocturn','ivory','slate'].includes(prefs.theme)?prefs.theme:'nocturn',
    spacing:['compact','default','wide'].includes(prefs.paragraphSpacing)?prefs.paragraphSpacing:'default',
    characters:['off','thumbnail','visual'].includes(prefs.characterMode)?prefs.characterMode:'off',
    interaction:['quiet','messages','companions'].includes(prefs.interactionMode)?prefs.interactionMode:'messages',
    bgm: prefs.bgmEnabled===true?'on':'off'
  };
  let step=0,previousFocus=null;
  const launcher=document.createElement('button');launcher.type='button';launcher.className='nata-guide-launch';launcher.title='나타 · 서재 안내 다시 보기';launcher.setAttribute('aria-label','서재 안내 다시 보기');
  launcher.innerHTML='<img src="assets/nata.png" alt="">';
  launcher.setAttribute('aria-expanded','false');
  launcher.setAttribute('aria-controls','nata-quick-actions');
  const nataHub=document.createElement('div');nataHub.className='nata-guide-hub';
  nataHub.innerHTML=`<div class="nata-guide-actions" id="nata-quick-actions" hidden>
      <button type="button" class="nata-guide-action nata-action-help" data-nata-action="tutorial" title="서재 안내 보기" aria-label="서재 안내 보기"><span aria-hidden="true">?</span><small>서재 안내</small></button>
      <button type="button" class="nata-guide-action nata-action-garden" data-nata-action="garden" title="나타의 정원 (준비 중)" aria-label="나타의 정원 (준비 중)"><span aria-hidden="true">✿</span><small>정원 · 준비 중</small></button>
      <a class="nata-guide-action nata-action-arena" href="game/" title="문장 Arena로 이동" aria-label="문장 Arena로 이동"><span aria-hidden="true">⚔</span><small>Arena</small></a>
      <a class="nata-guide-action nata-action-doctor" href="https://tlgres2.github.io/narak-doctor/" target="_blank" rel="noopener noreferrer" title="나락닥터" aria-label="나락닥터"><span aria-hidden="true">✚</span><small>나락닥터</small></a>
    </div>`;
  nataHub.appendChild(launcher);
  document.body.appendChild(nataHub);
  const nataActions=nataHub.querySelector('.nata-guide-actions');
  function setHubOpen(show){nataActions.hidden=!show;launcher.setAttribute('aria-expanded',String(show));nataHub.classList.toggle('is-open',show);}
  launcher.title='나타 · 메뉴 열기';launcher.setAttribute('aria-label','나타 메뉴 열기');

  const backdrop=document.createElement('div');backdrop.className='nata-tour';backdrop.hidden=true;
  backdrop.innerHTML=`<section class="nata-tour-card" role="dialog" aria-modal="true" aria-labelledby="nata-tour-title" aria-describedby="nata-tour-copy">
    <div class="nata-tour-header"><span id="nata-tour-tag"></span><span id="nata-tour-count"></span></div>
    <div class="nata-tour-progress" aria-hidden="true"><i></i><i></i><i></i></div>
    <h2 class="nata-tour-title" id="nata-tour-title"></h2><p class="nata-tour-copy" id="nata-tour-copy"></p>
    <img class="nata-tour-art" id="nata-tour-art" alt="해당 화면의 설명 이미지" hidden>
    <div id="nata-tour-fields"></div><p class="nata-tour-note">설정은 마지막에 한 번에 적용됩니다. 나중에 다시 바꿀 수 있습니다.</p>
    <div class="nata-tour-actions"><button type="button" class="quiet" id="nata-tour-skip">건너뛰기</button><div><button type="button" id="nata-tour-back" class="nata-tour-back">이전</button> <button type="button" class="primary" id="nata-tour-next">다음</button></div></div>
  </section>`;
  document.body.appendChild(backdrop);
  const $=id=>backdrop.querySelector('#'+id);
  const groups={
    front:{title:'서가를 어떻게 표시할까요?',items:[['full','별이 있는 서가','별자리와 움직이는 연출을 함께 표시합니다.'],['lite','간결한 서가','장식을 줄이고 책 목록을 중심으로 표시합니다.']]},
    theme:{title:'독서 화면의 색상',items:[['nocturn','깊은 밤','어두운 보랏빛 Nocturn'],['ivory','밝은 종이','밝고 따뜻한 Ivory'],['slate','차분한 석판','절제된 어두운 Slate']]},
    spacing:{title:'본문의 문단 간격',items:[['compact','촘촘하게','문단 사이를 줄여 많은 글을 한눈에 봅니다.'],['default','기본 간격','편안한 기본 문단 간격을 사용합니다.'],['wide','여유롭게','문단 사이에 여백을 더 둡니다.']]},
    characters:{title:'이드와 뮤트의 모습',items:[['off','보이지 않게','캐릭터 그림을 표시하지 않습니다.'],['thumbnail','작은 모습만','캐릭터를 작은 초상으로 보여줍니다.'],['visual','함께 읽기','캐릭터를 크게 표시합니다.']]},
    interaction:{title:'대화와 문제 표시',items:[['quiet','조용히','대화와 퀴즈를 숨기고 글에 집중합니다.'],['messages','메시지로','필요할 때 대화와 문제를 메시지로 표시합니다.'],['companions','캐릭터와 함께','캐릭터 옆에서 대화와 문제를 표시합니다. (큰 캐릭터 사용 시)']]},
    bgm:{title:'배경음악',items:[['off','음악 없이','기본값입니다.'],['on','음악과 함께','읽는 동안 배경음악을 사용합니다. (첫 재생은 클릭이 필요할 수 있습니다.)']]}
  };
  function groupHtml(key){const g=groups[key];return `<span class="nata-tour-option-label">${g.title}</span><div class="nata-tour-options" style="--choice-count:${g.items.length}">${g.items.map(([value,label,detail])=>`<label class="nata-tour-option"><input type="radio" name="nata-tour-${key}" value="${value}" ${form[key]===value?'checked':''}><span><strong>${label}</strong><small>${detail}</small></span></label>`).join('')}</div>`;}
  function updatePreview(){const box=$('nata-tour-preview');if(box){box.dataset.theme=form.theme;box.dataset.spacing=form.spacing;}}
  function draw(){
    const p=pages[step];$('nata-tour-tag').textContent=p.tag;$('nata-tour-count').textContent=`${step+1} / 3`;
    $('nata-tour-title').textContent=p.title;$('nata-tour-copy').textContent=p.copy;
    backdrop.querySelectorAll('.nata-tour-progress i').forEach((n,i)=>n.classList.toggle('active',i===step));
    const img=$('nata-tour-art');img.hidden=true;img.onload=()=>{img.hidden=false;};img.onerror=()=>{img.hidden=true;};img.src=p.image;
    $('nata-tour-fields').innerHTML=(step===0?['front']:step===1?['theme','spacing']:['characters','interaction','bgm']).map(groupHtml).join('')+(step===1?'<div class="nata-tour-preview" id="nata-tour-preview"><small>본문 미리보기 · NORMAL</small><p>문장은 서로 다른 자리에서 하나의 의미를 향해 나아갑니다.</p><p>우리는 그 사이를 천천히 걸으며, 오래 남겨둘 생각을 고릅니다.</p></div>':'');
    updatePreview();
    $('nata-tour-back').hidden=step===0;$('nata-tour-next').textContent=step===2?'서재 시작하기':'다음';
  }
  function open(){previousFocus=document.activeElement;step=0;draw();backdrop.hidden=false;document.documentElement.style.overflow='hidden';$('nata-tour-next').focus();}
  function close(){backdrop.hidden=true;document.documentElement.style.overflow='';previousFocus?.focus?.();}
  function complete(apply){
    if(apply){
      try{
        localStorage.setItem(FRONT_KEY,form.front);
        const existing=readPrefs();const interaction=form.interaction==='companions'&&form.characters!=='visual'?'messages':form.interaction;
        localStorage.setItem(PREF_KEY,JSON.stringify({...existing,theme:form.theme,paragraphSpacing:form.spacing,characterMode:form.characters,interactionMode:interaction,bgmEnabled:form.bgm==='on'}));
        if(globalThis.NocturneTheme?.set)globalThis.NocturneTheme.set(form.theme);
        const frontSwitch=document.querySelector(`[data-front-mode="${form.front}"]`);frontSwitch?.click();
      }catch(e){console.warn('Tutorial preferences were not saved',e);}
    }
    try{localStorage.setItem(DONE_KEY,'1');}catch(_){}
    // The old cinematic entrance should not become a second mandatory onboarding step.
    try{sessionStorage.setItem('nocturne:front-entered:v1','1');}catch(_){}
    const entrance=document.getElementById('entrance-overlay');if(entrance){entrance.hidden=true;entrance.setAttribute('aria-hidden','true');}
    close();
  }
  backdrop.addEventListener('change',event=>{const el=event.target;if(!el.matches('input[name^="nata-tour-"]'))return;const key=el.name.slice('nata-tour-'.length);if(Object.hasOwn(groups,key))form[key]=el.value;updatePreview();});
  $('nata-tour-next').addEventListener('click',()=>{if(step<2){step++;draw();$('nata-tour-next').focus();}else complete(true);});
  $('nata-tour-back').addEventListener('click',()=>{if(step>0){step--;draw();$('nata-tour-back').focus();}});
  $('nata-tour-skip').addEventListener('click',()=>complete(false));
  launcher.addEventListener('click',()=>setHubOpen(nataActions.hidden));
  nataHub.querySelector('[data-nata-action="tutorial"]').addEventListener('click',()=>{setHubOpen(false);open();});
  nataHub.querySelector('[data-nata-action="garden"]').addEventListener('click',()=>{
    setHubOpen(false);
    const msg=document.createElement('div');msg.className='nata-guide-toast';msg.role='status';msg.textContent='나타의 정원은 아직 준비 중이야.';
    nataHub.querySelector('.nata-guide-toast')?.remove();nataHub.appendChild(msg);
    setTimeout(()=>msg.remove(),3000);
  });
  document.addEventListener('pointerdown',event=>{if(!nataHub.contains(event.target))setHubOpen(false);});
  document.addEventListener('keydown',event=>{if(event.key==='Escape'&&backdrop.hidden&& !nataActions.hidden){setHubOpen(false);launcher.focus();}});
  backdrop.addEventListener('keydown',e=>{
    if(e.key==='Escape'){e.preventDefault();complete(false);}
    if(e.key!=='Tab')return;
    const focusable=[...backdrop.querySelectorAll('button:not([hidden]),input:not([disabled])')].filter(n=>n.getClientRects().length);
    if(!focusable.length)return;
    if(e.shiftKey&&document.activeElement===focusable[0]){e.preventDefault();focusable[focusable.length-1].focus();}
    else if(!e.shiftKey&&document.activeElement===focusable[focusable.length-1]){e.preventDefault();focusable[0].focus();}
  });
  // Tour comes before the old optional entrance animation and can be skipped.
  let seen=false;try{seen=localStorage.getItem(DONE_KEY)==='1';}catch(_){seen=true;}
  if(!seen)open();
})();
