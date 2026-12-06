(() => {
  'use strict';

  const ORIGIN_BY_CATEGORY = {
    'basic-med':'LIFE','clin-med':'LIFE','science':'LIFE',
    'math-cs':'ORDER','law':'ORDER','pol-econ':'ORDER',
    'philosophy':'IDEA','religion':'IDEA','language':'IDEA',
    'history':'WORLD','soc-edu':'WORLD','culture':'WORLD'
  };

  const CATEGORIES = [
    ['basic-med','기초의학'],['clin-med','임상의학'],['science','자연과학'],
    ['math-cs','수학·전산'],['law','법학·제도'],['pol-econ','정치·경제'],
    ['philosophy','철학·사상'],['religion','신비·종교'],['language','어학·언어'],
    ['history','역사·지리'],['soc-edu','사회·교육'],['culture','교양·처세']
  ];

  const ESSENCES = [
    ['logic','논리'],['pathos','감성'],['arcane','신비'],
    ['memory','기억'],['will','의지'],['void','관조']
  ];

  const SYNTAX_RULES = [
    ['question','반문', t => /[?？]/.test(t)],
    ['negation','부정', t => /(않|아니(?:다|었|라고)|없(?:다|었|는|다면)|못(?:하|했|한다|하는))/.test(t)],
    ['number','계량', t => /[0-9０-９]/.test(t)],
    ['quote','인용', t => /[“”‘’「」『』]/.test(t)],
    ['contrast','전환', t => /(그러나|하지만|그렇지만|반면(?:에)?|반대로|오히려|그럼에도(?: 불구하고)?|지만,)/.test(t)],
    ['condition','가정', t => /(이라면|라면|한다면|된다면|있다면|없다면|하면|경우에는|경우라면)/.test(t)],
    ['cause','귀결', t => /(때문(?:에|이다)|따라서|그러므로|그러니|그러니까|기에|므로|그 결과)/.test(t)],
    ['enumeration','열거', t => /(첫째|둘째|셋째|첫 번째|두 번째|세 번째|[①②③④⑤⑥⑦⑧⑨])/.test(t)],
    ['imperative','명령', t => /(하라|말라|하자)[.!。！]?\s*$/.test(t)]
  ];

  const ORIGIN_BASIC = {
    LIFE: {name:'생체반응', weight:6},
    ORDER:{name:'정식화', weight:6},
    IDEA:{name:'사유전개', weight:6},
    WORLD:{name:'맥락화', weight:6}
  };

  const STATUS_KO = {
    humility:'겸손', pride:'교만', charity:'자선', greed:'탐욕', kindness:'선행', envy:'질투',
    patience:'인내', wrath:'분노', purity:'순결', lust:'색욕', temperance:'절제', gluttony:'폭식', diligence:'근면', sloth:'나태'
  };

  const CATEGORY_SKILLS = {
    'basic-med':[
      skill('모든 세포는 세포에서',3,'fixed-heal-status',{fixed:8,healPct:.08,status:'patience',level:1}),
      skill('개체발생은 계통발생을 되풀이한다',1,'repeat',{scale:.55}),
      skill('항상성',2,'cleanse-reduce-status',{reduce:.12,duration:2,status:'temperance',level:2})
    ],
    'clin-med':[
      skill('먼저 해를 끼치지 말라',2,'ally-heal-guard',{healPct:.12,guard:.20,status:'humility',level:2,target:'lowestAlly'}),
      skill('자연이 치료하고 의사는 돕는다',2,'ally-regen',{regen:.04,ticks:3,status:'patience',level:1,target:'lowestAlly'}),
      skill('흔한 것은 흔하다',3,'damage-dispel',{scale:.90,dispel:1,status:'purity',level:1,target:'mostBuffedEnemy'})
    ],
    'science':[
      skill('자연은 도약하지 않는다',3,'damage-slow-push',{scale:.72,spdDown:.06,gaugeDown:.05,status:'sloth',level:1}),
      skill('진화의 빛 아래에서',2,'self-cleanse-buff',{atkUp:.08,duration:2,status:'diligence',level:1,target:'self'}),
      skill('적자생존',2,'execute',{scale:1.00,lowScale:1.22,threshold:.40,killHeal:.04,status:'greed',level:1,target:'lowestEnemy'})
    ],
    'math-cs':[
      skill('신은 정수를 만들었다',3,'fixed-precision',{base:10,atkScale:.35,status:'purity',level:1}),
      skill('지도는 영토가 아니다',2,'dispel-evasion',{dispel:1,evasionDown:.08,duration:2,status:'humility',level:1}),
      skill('충분히 큰 수는 다르다',2,'time-damage',{min:.80,max:1.50,status:'diligence',level:1})
    ],
    'law':[
      skill('누구도 자신의 사건의 재판관일 수 없다',2,'reflect-debuff',{charges:2,guard:.08,duration:2,status:'humility',level:1,target:'self'}),
      skill('무죄는 추정된다',2,'debuff-immunity',{charges:1,healPct:.08,status:'purity',level:2,target:'self'}),
      skill('법 앞의 평등',2,'strip-top-buff',{fixed:16,gaugeDown:.04,status:'temperance',level:1,target:'highestAtkEnemy'})
    ],
    'pol-econ':[
      skill('권력은 부패하는 경향이 있다',2,'corrupt-power',{atkDown:.10,duration:2,status:'pride',level:2,target:'highestAtkEnemy'}),
      skill('인간은 자유롭게 태어났으나 어디서나 사슬에 묶여 있다',2,'cleanse-gauge',{gauge:.18,status:'diligence',level:1,target:'self'}),
      skill('모든 역사는 계급투쟁의 역사다',3,'atk-gap',{min:.90,max:1.50,status:'envy',level:2,target:'highestAtkEnemy'})
    ],
    'philosophy':[
      skill('성찰하지 않는 삶은 살 가치가 없다',2,'reflect-self',{boost:.09,duration:2,status:'humility',level:1,target:'self'}),
      skill('나는 생각한다, 고로 존재한다',1,'endure',{charges:1,gauge:.15,status:'patience',level:1,target:'self'}),
      skill('실존은 본질에 앞선다',2,'lowhp-buff',{maxBoost:.18,status:'wrath',level:1,target:'self'})
    ],
    'religion':[
      skill('별이 빛나는 하늘과 마음속의 도덕법칙',1,'team-guard-selfbuff',{guard:.04,atkUp:.04,duration:2,status:'kindness',level:1,target:'allAllies'}),
      skill('신은 죽었다',1,'dispel-fixed',{dispel:1,fixed:4,status:'pride',level:1,target:'mostBuffedEnemy'}),
      skill('말할 수 없는 것에는 침묵하라',2,'evade-gauge',{evadeCharges:1,gauge:.03,status:'sloth',level:1,target:'self'})
    ],
    'language':[
      skill('언어의 한계는 세계의 한계다',1,'disable-skill',{gaugeDown:.10,status:'sloth',level:2}),
      skill('매체가 곧 메시지다',2,'copy-last-status',{scale:.60,status:'envy',level:1,target:'lastEnemy'}),
      skill('기호는 대상을 대신한다',2,'copy-last-attack',{scale:.50,status:'greed',level:1,target:'lastEnemy'})
    ],
    'history':[
      skill('역사는 반복되지 않지만 운율을 맞춘다',2,'repeat-random',{scale:.65}),
      skill('과거는 낯선 나라다',1,'invert-buff',{status:'envy',level:2,target:'mostBuffedEnemy'}),
      skill('모든 길은 로마로 통한다',2,'team-gauge',{gauge:.08,status:'charity',level:2,target:'allAllies'})
    ],
    'soc-edu':[
      skill('인간은 사회적 동물이다',3,'social-buff',{atkPer:.055,guardPer:.04,duration:2,status:'kindness',level:1,target:'self'}),
      skill('개인적인 것이 정치적인 것이다',2,'share-buff',{scale:.70,fallbackAtk:.05,duration:2,status:'charity',level:2,target:'allAllies'}),
      skill('교육은 경험의 재구성이다',2,'recover-last-hit',{recover:.45,minHeal:.06,nextDamage:.20,status:'patience',level:1,target:'self'})
    ],
    'culture':[
      skill('너 자신을 알라',3,'boost-lowest',{boost:.15,duration:2,status:'humility',level:2,target:'self'}),
      skill('중용',2,'moderate',{healPct:.08,status:'temperance',level:2,target:'self'}),
      skill('운명은 준비된 자를 돕는다',2,'wait-damage',{min:.80,max:1.60,status:'diligence',level:2})
    ]
  };

  const SAMPLE_SENTENCES = [
    ['그러나 정말 인간은 자유로운가?','philosophy','logic'],
    ['세계는 설명된 만큼 작아지지 않았다.','philosophy','arcane'],
    ['1945년 이후에도 역사는 끝나지 않았다.','history','memory'],
    ['말할 수 없는 것에는 침묵하라.','language','void'],
    ['자연은 도약하지 않는다.','science','memory'],
    ['인간은 사회적 동물이다.','soc-edu','will'],
    ['우리는 아는 만큼만 두려워하지 않는다.','basic-med','logic'],
    ['별은 사라지지 않지만, 우리는 그것을 다르게 읽는다.','religion','pathos'],
    ['법은 가장 강한 자에게도 같은 문장이어야 한다.','law','logic'],
    ['권력은 스스로의 한계를 잊을 때 가장 위험하다.','pol-econ','arcane'],
    ['첫째, 살아남는다. 둘째, 다시 배운다.','clin-med','will'],
    ['운명은 준비된 자를 돕는다.','culture','void']
  ];

  function skill(name, weight, kind, data={}) { return {name,weight,kind,...data}; }
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const clamp = (n,a,b) => Math.max(a,Math.min(b,n));
  const pick = arr => arr[Math.floor(Math.random()*arr.length)];
  const round = n => Math.round(n);

  const BASE_TICK_DELAY = 12; // 100ms of battle time at 1x visual scale
  let watchSlowFactor = 8;
  let battleDelay = BASE_TICK_DELAY * watchSlowFactor;
  let instantMode = false;
  let commentaryMode = false;
  let silentMode = false;
  let pendingVisuals = [];
  let currentBattle = null;
  let lastEnemyActor = {A:null,B:null};
  let commentaryResolver = null;

  function cleanLength(text){ return [...text.replace(/\s/g,'')].length; }
  function detectSyntax(text){ return SYNTAX_RULES.filter(([, ,test]) => test(text)).map(([id,label])=>({id,label})); }
  function complexityMultiplier(n){ return n===0?1.12:n===1?1.06:n===2?1:n===3?.95:n===4?.90:.85; }
  function makeStats(text, syntaxCount){
    const L = clamp(cleanLength(text),5,60);
    return { maxHp:70 + 2*L, atk:round(30*complexityMultiplier(syntaxCount)), spd:clamp(120-L,60,115), accuracy:.90, evasion:.10 };
  }

  function renderCards(){
    const tpl = $('#sentenceCardTemplate');
    ['A','B'].forEach((team,ti)=>{
      const root = $('#team'+team); root.innerHTML='';
      for(let i=0;i<3;i++){
        const node=tpl.content.firstElementChild.cloneNode(true);
        node.dataset.team=team; node.dataset.slot=i;
        node.querySelector('.slot-label').textContent=`${team}-${i+1}`;
        fillSelect(node.querySelector('.category-select'),CATEGORIES);
        fillSelect(node.querySelector('.essence-select'),ESSENCES);
        root.appendChild(node);
      }
    });
    randomizeSamples();
    renderGameArchive();
    loadArchiveTeam(true);
    $$('.sentence-input,.category-select,.essence-select').forEach(el=>el.addEventListener('input',()=>refreshCard(el.closest('.sentence-card'))));
  }

  function fillSelect(sel,items){ sel.innerHTML=items.map(([v,l])=>`<option value="${v}">${l}</option>`).join(''); }

  const ARCHIVE_ESSENCE_LABEL = Object.fromEntries(ESSENCES);
  const ARCHIVE_CATEGORY_LABEL = Object.fromEntries(CATEGORIES);

  function renderGameArchive(){
    const archive=window.NocturnSentenceArchive;
    const root=$('#gameArchiveList'); if(!archive||!root)return;
    const items=archive.load();
    root.innerHTML=items.length?items.map(item=>`<article class="game-archive-item ${item.battle?'active':''}" data-archive-id="${escapeHtml(item.id)}"><blockquote>「${escapeHtml(item.text)}」</blockquote><small>${escapeHtml(ARCHIVE_CATEGORY_LABEL[item.category]||item.category)} · ${escapeHtml(ARCHIVE_ESSENCE_LABEL[item.essence]||item.essence)}${item.battle?' · ✦ 출전 중':''}</small><button type="button" data-archive-toggle>${item.battle?'출전 해제':'출전 지정'}</button></article>`).join(''):'<div class="game-archive-empty">Reader에서 아직 채집한 문장이 없습니다.</div>';
    renderArenaHome();
  }

  function loadArchiveTeam(quiet=false){
    const archive=window.NocturnSentenceArchive; if(!archive)return false;
    const team=archive.team();
    if(team.length!==3){if(!quiet)alert(`출전 문장을 3개 지정해주세요. (현재 ${team.length}/3)`);return false;}
    const cards=$$('#teamA .sentence-card');
    team.forEach((item,i)=>{
      const card=cards[i]; if(!card)return;
      card.querySelector('.sentence-input').value=item.text;
      card.querySelector('.category-select').value=item.category;
      card.querySelector('.essence-select').value=item.essence;
      refreshCard(card);
    });
    resetBattleDisplay();
    return true;
  }


  function renderArenaHome(){
    const archive=window.NocturnSentenceArchive;
    const items=archive?.load?.() || [];
    const team=archive?.team?.() || [];
    const squadRoot=$('#homeSquadCards');
    if(squadRoot){
      const slots=[0,1,2].map(i=>{
        const item=team[i];
        if(!item)return `<article class="home-party-card empty"><div><b>EMPTY SLOT ${i+1}</b><br><small>문장 서고에서 출전 문장을 지정하세요.</small></div></article>`;
        const origin=ORIGIN_BY_CATEGORY[item.category] || 'WORLD';
        const syntax=detectSyntax(item.text);
        return `<article class="home-party-card"><div><div class="party-top"><span>P${i+1}</span><span>${escapeHtml(origin)}</span></div><blockquote>「${escapeHtml(item.text)}」</blockquote></div><div class="party-meta"><span class="essence">${escapeHtml(ARCHIVE_ESSENCE_LABEL[item.essence]||item.essence)}</span><span>${escapeHtml(ARCHIVE_CATEGORY_LABEL[item.category]||item.category)}</span>${syntax.slice(0,2).map(x=>`<span>${escapeHtml(x.label)}</span>`).join('')}</div></article>`;
      });
      squadRoot.innerHTML=slots.join('');
    }
    const count=$('#homeCollectionCount'); if(count)count.textContent=`${items.length} / ${archive?.MAX_ITEMS||20}`;
    const recent=$('#homeRecentSentences');
    if(recent){
      const shown=items.slice(0,3);
      recent.innerHTML=shown.length?shown.map(item=>`<div class="home-recent-item"><span class="source-mark">${item.source?.acquisition==='battle'?'⚔':'✦'}</span><q>${escapeHtml(item.text)}</q><small>${escapeHtml(ARCHIVE_CATEGORY_LABEL[item.category]||item.category)} · ${escapeHtml(ARCHIVE_ESSENCE_LABEL[item.essence]||item.essence)}</small></div>`).join(''):'<div class="home-recent-empty">아직 수집한 문장이 없습니다. Reader에서 마음에 드는 문장을 드래그해 보세요.</div>';
    }
  }

  function showHomeNotice(text){
    const el=$('#homeNotice'); if(!el)return; el.textContent=text; el.hidden=false;
  }

  function openArenaHome(){
    $('#arenaHome').hidden=false; $('#duelView').hidden=true; document.body.classList.remove('duel-open');
    $('#dungeonPreview').hidden=true; renderArenaHome(); window.scrollTo({top:0,behavior:'smooth'});
  }

  function openDuelView(target){
    $('#arenaHome').hidden=true; $('#duelView').hidden=false; document.body.classList.add('duel-open');
    renderGameArchive(); loadArchiveTeam(true);
    requestAnimationFrame(()=>{
      if(target){const el=$(target); if(el)el.scrollIntoView({behavior:'smooth',block:'start'});}
      else window.scrollTo({top:0,behavior:'smooth'});
    });
  }

  function randomizeSamples(){
    const samples=[...SAMPLE_SENTENCES].sort(()=>Math.random()-.5).slice(0,6);
    $$('.sentence-card').forEach((card,i)=>{
      const [text,cat,ess]=samples[i];
      card.querySelector('.sentence-input').value=text;
      card.querySelector('.category-select').value=cat;
      card.querySelector('.essence-select').value=ess;
      refreshCard(card);
    });
    resetBattleDisplay();
  }

  function refreshCard(card){
    const text=card.querySelector('.sentence-input').value.trim();
    const category=card.querySelector('.category-select').value;
    const essence=card.querySelector('.essence-select').value;
    const origin=ORIGIN_BY_CATEGORY[category];
    const syntax=detectSyntax(text);
    const stats=makeStats(text,syntax.length);
    card.querySelector('.origin-badge').textContent=origin;
    const syntaxRoot=card.querySelector('.syntax-list');
    syntaxRoot.innerHTML=syntax.length?syntax.map(s=>`<span class="chip syntax">${s.label}</span>`).join(''):'<span class="chip none">PLAIN · ATK BONUS</span>';
    card.querySelector('.stats-row').innerHTML=`<span class="stat">HP <b>${stats.maxHp}</b></span><span class="stat">ATK <b>${stats.atk}</b></span><span class="stat">SPD <b>${stats.spd}</b></span>`;
    const skills=CATEGORY_SKILLS[category];
    card.querySelector('.skill-preview').innerHTML=`<strong>${ORIGIN_BASIC[origin].name}</strong> · ${skills.map(s=>s.name).join(' · ')}`;
    card._data={text,category,essence,origin,syntax,stats};
  }

  function fighterObject(d,team,index,extra={}){
    const stats={...d.stats};
    return {
      id:`${team}${index}`, team, index,
      text:d.text || '(빈 문장)', category:d.category, essence:d.essence, origin:d.origin, syntax:d.syntax,
      maxHp:stats.maxHp,hp:stats.maxHp,atk:stats.atk,spd:stats.spd,accuracy:stats.accuracy,evasion:stats.evasion,
      gauge:Math.random()*120,lastActAt:0,lastDamageTaken:0,alive:true,
      buffs:[],debuffs:[],statuses:[],flags:{},history:[],disabledSkills:new Map(), nextDamageBonus:0,
      metrics:{damageDealt:0,damageTaken:0,healingReceived:0,actions:0,kills:0,buffs:0,debuffs:0},
      ...extra
    };
  }

  function buildFighter(card,index){
    return fighterObject(card._data,card.dataset.team,index);
  }

  function buildLabFighter(spec,team,index){
    const text=spec.text || '인간은 세계를 이해한다.';
    const category=spec.category || 'basic-med';
    const essence=spec.essence || 'logic';
    const syntax=spec.syntaxOverride ? spec.syntaxOverride.map(id=>{const r=SYNTAX_RULES.find(x=>x[0]===id);return {id,label:r?.[1]||id};}) : detectSyntax(text);
    const origin=spec.originOverride || ORIGIN_BY_CATEGORY[category];
    const stats=makeStats(text,syntax.length);
    return fighterObject({text,category,essence,origin,syntax,stats},team,index,{labBasicOnly:!!spec.basicOnly});
  }

  function collectTeams(){
    return {
      A:$$('#teamA .sentence-card').map((c,i)=>buildFighter(c,i)),
      B:$$('#teamB .sentence-card').map((c,i)=>buildFighter(c,i))
    };
  }

  function getBuffValue(f,stat){ return f.buffs.filter(b=>b.stat===stat).reduce((s,b)=>s+b.value,0) - f.debuffs.filter(b=>b.stat===stat).reduce((s,b)=>s+b.value,0); }
  function statusStacks(f,id){ return f.statuses.filter(s=>s.id===id).reduce((n,s)=>n+s.level,0); }

  function derived(f){
    let atk=f.atk*(1+getBuffValue(f,'atk')+(f._tempAtk||0));
    let spd=f.spd*(1+getBuffValue(f,'spd'));
    let accuracy=f.accuracy+getBuffValue(f,'accuracy');
    let evasion=f.evasion+getBuffValue(f,'evasion');
    let damage=1+getBuffValue(f,'damage')+(f._tempDamage||0);
    let reduction=clamp(getBuffValue(f,'reduction')+(f._tempReduction||0),-.5,.65);
    let pierce=clamp(getBuffValue(f,'pierce'),0,.80);
    let heal=1;

    // Virtue/Vice v0.1: 상태축 자체의 방향 + 시전자의 Essence가 해석 채널을 정한다.
    // 세부 수치는 의도적으로 임시값이며 이후 밸런싱 대상으로 둔다.
    for(const st of f.statuses){
      const L=st.level||1, positive=isVirtue(st.id), e=st.sourceEssence||f.essence;
      const sign=positive?1:-1;
      if(st.id==='humility') { accuracy+=.015*L; reduction+=.015*L; }
      if(st.id==='pride')    { damage+=.025*L; reduction-=.025*L; }
      if(st.id==='charity')  { heal+=.035*L; }
      if(st.id==='greed')    { heal-=.035*L; }
      if(st.id==='kindness') { damage+=.015*L*Math.max(0,livingSafe(f.team)-1); }
      if(st.id==='envy')     { accuracy-=.015*L; }
      if(st.id==='patience') { reduction+=.03*L; }
      if(st.id==='wrath')    { damage+=.035*L; reduction-=.015*L; }
      if(st.id==='purity')   { evasion+=.012*L; }
      if(st.id==='lust')     { evasion-=.018*L; }
      if(st.id==='temperance'){ heal+=.03*L; reduction+=.01*L; }
      if(st.id==='gluttony') { heal-=.025*L; damage+=.02*L; }
      if(st.id==='diligence'){ spd*=1+.035*L; }
      if(st.id==='sloth')    { spd*=Math.max(.65,1-.04*L); }

      // Essence channel: 같은 상태라도 '어떤 본질의 문장이 걸었는가'에 따라 맛이 달라진다.
      if(e==='logic'){ accuracy+=sign*.012*L; pierce=clamp(pierce+(positive?.012:-.006)*L,0,.8); }
      if(e==='pathos'){ damage+=sign*.018*L; }
      if(e==='arcane'){ evasion+=sign*.006*L; }
      if(e==='memory'){ heal+=sign*.025*L; }
      if(e==='will'){ spd*=Math.max(.7,1+sign*.018*L); }
      if(e==='void'){ reduction+=sign*.014*L; evasion+=sign*.006*L; }
    }

    if(f.syntax.some(s=>s.id==='number')) accuracy+=.12;
    return {atk,spd:Math.max(10,spd),accuracy:clamp(accuracy,.45,1),evasion:clamp(evasion,0,.55),damage:Math.max(.45,damage),reduction:clamp(reduction,-.5,.75),pierce,heal:Math.max(.4,heal)};
  }

  function isVirtue(id){ return ['humility','charity','kindness','patience','purity','temperance','diligence'].includes(id); }
  function livingSafe(team){ return currentBattle?.teams?.[team]?.filter(f=>f.alive).length || 1; }

  function living(team){ return currentBattle.teams[team].filter(f=>f.alive); }
  function other(team){ return team==='A'?'B':'A'; }
  function selectTarget(actor,rule='randomEnemy'){
    const enemies=living(other(actor.team)), allies=living(actor.team);
    if(rule==='self') return actor;
    if(rule==='allAllies') return allies;
    if(rule==='allEnemies') return enemies;
    if(rule==='lowestAlly') return [...allies].sort((a,b)=>a.hp/a.maxHp-b.hp/b.maxHp)[0];
    if(rule==='lowestEnemy') return [...enemies].sort((a,b)=>a.hp/a.maxHp-b.hp/b.maxHp)[0];
    if(rule==='highestAtkEnemy') return [...enemies].sort((a,b)=>derived(b).atk-derived(a).atk)[0];
    if(rule==='mostBuffedEnemy') return [...enemies].sort((a,b)=>b.buffs.length-a.buffs.length)[0]||pick(enemies);
    if(rule==='lastEnemy') return lastEnemyActor[actor.team] && lastEnemyActor[actor.team].alive ? lastEnemyActor[actor.team] : pick(enemies);
    return pick(enemies);
  }

  function overlapScore(a,b){
    const A=new Set([...a.replace(/[\s\p{P}\p{S}]/gu,'')]); const B=new Set([...b.replace(/[\s\p{P}\p{S}]/gu,'')]);
    if(!A.size||!B.size) return 0;
    let n=0; A.forEach(ch=>{if(B.has(ch)) n++;});
    return n/Math.min(A.size,B.size);
  }

  function hitCheck(actor,target,bonus=0){ return Math.random() < clamp(derived(actor).accuracy+bonus-derived(target).evasion,.15,.99); }
  function queueVisual(ev){ if(!silentMode && currentBattle?.running) pendingVisuals.push(ev); }

  function doDamage(actor,target,amount,{fixed=false,pierce=0,label=''}={}){
    if(!target?.alive) return 0;
    if(target.flags.evadeCharges>0){ target.flags.evadeCharges--; log(`${name(target)}가 공격을 흘렸다.`, 'system', target); queueVisual({kind:'miss',actorId:actor?.id,targetId:target.id,label:'EVADE'}); return 0; }
    if(!fixed && !hitCheck(actor,target)){ log(`${name(actor)}의 ${label||'공격'} — 빗나갔다.`, 'system', actor); queueVisual({kind:'miss',actorId:actor?.id,targetId:target.id,label:'MISS'}); return 0; }
    const ad=derived(actor), td=derived(target);
    let dmg=amount;
    if(!fixed){
      const effectiveReduction=td.reduction*(1-clamp(ad.pierce+pierce,0,1));
      const nextBonus=Math.max(0,actor?.nextDamageBonus||0);
      dmg*=ad.damage*(1+nextBonus)*(1-effectiveReduction);
      if(actor) actor.nextDamageBonus=0;
    }
    dmg=Math.max(1,round(dmg));
    const before=target.hp; target.hp=Math.max(0,target.hp-dmg); target.lastDamageTaken=dmg;
    const actual=Math.min(before,dmg);
    if(actor?.metrics) actor.metrics.damageDealt+=actual;
    if(target.metrics) target.metrics.damageTaken+=actual;
    queueVisual({kind:'damage',actorId:actor?.id,targetId:target.id,value:actual,label});
    if(target.hp<=0 && target.flags.endureCharges>0){ target.flags.endureCharges--; target.hp=1; target.gauge+=250; log(`${name(target)}는 <span class="status">인내</span>로 HP 1에서 버텼다.`, 'system', target); queueVisual({kind:'status',targetId:target.id,label:'인내'}); }
    if(target.hp<=0){ target.alive=false; target.gauge=0; if(actor?.metrics) actor.metrics.kills++; log(`${name(target)}가 소멸했다.`, 'system log-death', target); queueVisual({kind:'ko',targetId:target.id,label:'소멸'}); }
    return actual;
  }

  function heal(target,amount){ if(!target?.alive)return 0; const d=derived(target); const v=Math.max(1,round(amount*d.heal)); const before=target.hp; target.hp=Math.min(target.maxHp,target.hp+v); const actual=target.hp-before; if(actual>0){ if(target.metrics)target.metrics.healingReceived+=actual; queueVisual({kind:'heal',targetId:target.id,value:actual}); } return actual; }
  function addBuff(target,stat,value,duration=2){ target.buffs.push({stat,value,duration}); if(target.metrics)target.metrics.buffs++; queueVisual({kind:'buff',targetId:target.id,label:`${stat.toUpperCase()} ↑`}); }
  function addDebuff(target,stat,value,duration=2,source=null){
    if(target.flags.debuffImmunity>0){ target.flags.debuffImmunity--; log(`${name(target)}가 debuff를 무효화했다.`, 'system', target); return false; }
    if(target.flags.reflectDebuff>0 && source?.alive){
      target.flags.reflectDebuff--;
      source.debuffs.push({stat,value,duration});
      if(source.metrics)source.metrics.debuffs++;
      log(`${name(target)}가 debuff를 ${name(source)}에게 되돌렸다.`, 'system', target);
      queueVisual({kind:'debuff',targetId:source.id,label:`${stat.toUpperCase()} ↓`});
      return 'reflect';
    }
    target.debuffs.push({stat,value,duration}); if(target.metrics)target.metrics.debuffs++; queueVisual({kind:'debuff',targetId:target.id,label:`${stat.toUpperCase()} ↓`}); return true;
  }
  function cleanse(target,n=1){ const removed=target.debuffs.splice(0,n); return removed.length; }
  function dispel(target,n=1){ target.buffs.sort((a,b)=>b.value-a.value); return target.buffs.splice(0,n).length; }
  function applyStatus(target,id,level=1,duration=3,sourceEssence=null){ if(!target?.alive)return; target.statuses.push({id,level,duration,sourceEssence}); log(`${name(target)}에게 <span class="status">${STATUS_KO[id]||id} ${roman(level)}</span>.`, 'system', target); queueVisual({kind:'status',targetId:target.id,label:`${STATUS_KO[id]||id} ${roman(level)}`}); }
  function roman(n){return ['','I','II','III'][clamp(n,1,3)];}

  function syntaxOnBeforeAction(actor){
    const ids=actor.syntax.map(s=>s.id);
    if(ids.includes('contrast') && actor.hp/actor.maxHp<=.5){ actor._tempDamage=(actor._tempDamage||0)+.15; actor.gauge+=80; }
    if(ids.includes('condition')){ if(actor.hp/actor.maxHp>=.5) actor._tempAtk=(actor._tempAtk||0)+.10; else actor._tempReduction=(actor._tempReduction||0)+.10; }
  }
  function syntaxOnAfterHit(actor,target,didDamage){
    if(!didDamage)return;
    const ids=actor.syntax.map(s=>s.id);
    if(ids.includes('negation') && Math.random()<.30){ const n=dispel(target,1); if(n) log(`「부정」이 ${name(target)}의 강화 1개를 지웠다.`, 'system', target); }
    if(ids.includes('cause')) actor.gauge+=100;
  }
  function syntaxOnDamaged(target,attacker){
    const ids=target.syntax.map(s=>s.id);
    if(ids.includes('question') && target.alive && attacker?.alive && Math.random()<.25){ const dmg=doDamage(target,attacker,derived(target).atk*.60,{label:'반문'}); log(`${name(target)}의 <span class="skill">반문</span> → ${name(attacker)} <span class="damage">-${dmg}</span>`, '', target); }
  }
  function syntaxModifyHit(actor){ return actor.syntax.some(s=>s.id==='number')?.12:0; }

  function chooseAction(actor){
    const basic={name:ORIGIN_BASIC[actor.origin].name,weight:ORIGIN_BASIC[actor.origin].weight,kind:'basic'};
    const signatures=actor.labBasicOnly?[]:CATEGORY_SKILLS[actor.category].filter(s=>!actor.disabledSkills.has(s.name));
    const available=[basic,...signatures];
    const total=available.reduce((s,a)=>s+a.weight,0); let r=Math.random()*total;
    for(const a of available){ r-=a.weight; if(r<=0)return a; }
    return basic;
  }

  function basicAttack(actor){
    const target=selectTarget(actor); if(!target)return;
    const overlap=overlapScore(actor.text,target.text);
    let scale=.8+.8*overlap;
    if(actor.syntax.some(s=>s.id==='enumeration')){
      let total=0;
      for(let i=0;i<3 && target.alive;i++) total+=doDamage(actor,target,derived(actor).atk*.36*scale,{label:'열거'});
      log(`${name(actor)}의 <span class="skill">${ORIGIN_BASIC[actor.origin].name} · 열거</span> → ${name(target)} <span class="damage">-${total}</span> <small>(공통 ${round(overlap*100)}%)</small>`, '', actor);
      syntaxOnAfterHit(actor,target,total>0); if(total>0) syntaxOnDamaged(target,actor); return;
    }
    let dmg=doDamage(actor,target,derived(actor).atk*scale,{label:ORIGIN_BASIC[actor.origin].name});
    if(actor.origin==='LIFE' && dmg) heal(actor,dmg*.08);
    if(actor.origin==='WORLD') actor.gauge+=10;
    if(actor.origin==='IDEA' && dmg && Math.random()<.25) addDebuff(target,Math.random()<.5?'atk':'spd',.05,2,actor);
    log(`${name(actor)}의 <span class="skill">${ORIGIN_BASIC[actor.origin].name}</span> → ${name(target)} <span class="damage">-${dmg}</span> <small>(공통 ${round(overlap*100)}%)</small>`, '', actor);
    syntaxOnAfterHit(actor,target,dmg>0); if(dmg>0) syntaxOnDamaged(target,actor);
  }

  function performSkill(actor,s){
    const t=selectTarget(actor,s.target); let dmg=0,h=0;
    const atk=derived(actor).atk;
    switch(s.kind){
      case 'fixed-heal-status': dmg=doDamage(actor,t,s.fixed,{fixed:true,label:s.name}); h=heal(actor,actor.maxHp*s.healPct); break;
      case 'repeat': return repeatLast(actor,s.scale,s.name);
      case 'cleanse-reduce-status': cleanse(actor,1); addBuff(actor,'reduction',s.reduce,s.duration); break;
      case 'ally-heal-guard': h=heal(t,t.maxHp*s.healPct); addBuff(t,'reduction',s.guard,1); break;
      case 'ally-regen': t.flags.regen={pct:s.regen,ticks:s.ticks}; break;
      case 'damage-dispel': dmg=doDamage(actor,t,atk*s.scale,{label:s.name}); if(dmg)dispel(t,s.dispel); break;
      case 'damage-slow-push': dmg=doDamage(actor,t,atk*s.scale,{label:s.name}); if(dmg){addDebuff(t,'spd',s.spdDown,2,actor);t.gauge=Math.max(0,t.gauge-1000*s.gaugeDown);} break;
      case 'self-cleanse-buff': cleanse(actor,1); addBuff(actor,'atk',s.atkUp,s.duration); break;
      case 'execute': {const scale=t.hp/t.maxHp<s.threshold?s.lowScale:s.scale; dmg=doDamage(actor,t,atk*scale,{label:s.name}); if(!t.alive)h=heal(actor,actor.maxHp*s.killHeal);break;}
      case 'fixed-precision': dmg=doDamage(actor,t,s.base+atk*s.atkScale,{fixed:true,label:s.name}); break;
      case 'dispel-evasion': dispel(t,s.dispel); addDebuff(t,'evasion',s.evasionDown,s.duration,actor); break;
      case 'time-damage': {const scale=clamp(s.min+(currentBattle.time/30000)*(s.max-s.min),s.min,s.max);dmg=doDamage(actor,t,atk*scale,{label:s.name});break;}
      case 'reflect-debuff': actor.flags.reflectDebuff=(actor.flags.reflectDebuff||0)+s.charges; addBuff(actor,'reduction',s.guard,s.duration); break;
      case 'debuff-immunity': actor.flags.debuffImmunity=(actor.flags.debuffImmunity||0)+s.charges; h=heal(actor,actor.maxHp*s.healPct);break;
      case 'strip-top-buff': {const removed=dispel(t,1);dmg=doDamage(actor,t,s.fixed,{fixed:true,label:s.name});if(!removed)t.gauge=Math.max(0,t.gauge-1000*s.gaugeDown);break;}
      case 'corrupt-power': dispel(t,1);addDebuff(t,'atk',s.atkDown,s.duration,actor);break;
      case 'cleanse-gauge': cleanse(actor,1);actor.gauge+=1000*s.gauge;break;
      case 'atk-gap': {const gap=Math.abs(derived(actor).atk-derived(t).atk)/Math.max(derived(actor).atk,derived(t).atk);const scale=s.min+(s.max-s.min)*gap;dmg=doDamage(actor,t,atk*scale,{label:s.name});break;}
      case 'reflect-self': cleanse(actor,1); {const vals=['atk','spd','accuracy','evasion']; const stat=vals.sort((a,b)=>statValue(actor,a)-statValue(actor,b))[0]; addBuff(actor,stat,s.boost,s.duration);} break;
      case 'endure': actor.flags.endureCharges=(actor.flags.endureCharges||0)+s.charges; actor.flags.endureGauge=s.gauge;break;
      case 'lowhp-buff': {const miss=1-actor.hp/actor.maxHp; addBuff(actor,'atk',s.maxBoost*miss,2);addBuff(actor,'spd',s.maxBoost*miss,2);break;}
      case 'team-guard-selfbuff': t.forEach(x=>addBuff(x,'reduction',s.guard,s.duration));addBuff(actor,'atk',s.atkUp,s.duration);break;
      case 'dispel-fixed': dispel(t,s.dispel);dmg=doDamage(actor,t,s.fixed,{fixed:true,label:s.name});break;
      case 'evade-gauge': actor.flags.evadeCharges=(actor.flags.evadeCharges||0)+s.evadeCharges;actor.gauge+=1000*s.gauge;break;
      case 'disable-skill': {const candidates=CATEGORY_SKILLS[t.category].filter(x=>!t.disabledSkills.has(x.name)).sort((a,b)=>a.weight-b.weight);if(candidates[0])t.disabledSkills.set(candidates[0].name,1);t.gauge=Math.max(0,t.gauge-1000*s.gaugeDown);break;}
      case 'copy-last-status': {const copied=copyLastStatus(actor,t,s.scale);if(!copied)addBuff(actor,'evasion',.06,2);break;}
      case 'copy-last-attack': dmg=doDamage(actor,t,atk*s.scale,{label:s.name});break;
      case 'repeat-random': return repeatRandom(actor,s.scale,s.name);
      case 'invert-buff': {const inverted=invertStrongestBuff(t);if(!inverted)addDebuff(t,'atk',.08,2,actor);break;}
      case 'team-gauge': t.forEach(x=>x.gauge+=1000*s.gauge);break;
      case 'social-buff': {const n=living(actor.team).length;addBuff(actor,'atk',s.atkPer*n,s.duration);addBuff(actor,'reduction',s.guardPer*n,s.duration);break;}
      case 'share-buff': {const shared=shareBuff(actor,t,s.scale);if(!shared)t.forEach(x=>addBuff(x,'atk',s.fallbackAtk,s.duration));break;}
      case 'recover-last-hit': {const base=Math.max(actor.lastDamageTaken*s.recover,actor.maxHp*s.minHeal);h=heal(actor,base);actor.nextDamageBonus+=s.nextDamage;break;}
      case 'boost-lowest': {const vals=['atk','spd','accuracy','evasion'];const stat=vals.sort((a,b)=>statValue(actor,a)-statValue(actor,b))[0];addBuff(actor,stat,s.boost,s.duration);break;}
      case 'moderate': moderate(actor);h=heal(actor,actor.maxHp*s.healPct);break;
      case 'wait-damage': {const wait=clamp((currentBattle.time-actor.lastActAt)/9000,0,1);dmg=doDamage(actor,t,atk*(s.min+(s.max-s.min)*wait),{label:s.name});break;}
    }
    if(s.status){
      const vice=!isVirtue(s.status);
      let targetForStatus;
      if(s.target==='self') targetForStatus=actor;
      else if(Array.isArray(t)) targetForStatus=actor;
      else targetForStatus=vice ? (t||selectTarget(actor)) : actor;
      applyStatus(targetForStatus,s.status,s.level||1,3,actor.essence);
    }
    const bits=[]; if(dmg)bits.push(`<span class="damage">-${dmg}</span>`); if(h)bits.push(`<span class="heal">+${h}</span>`);
    log(`${name(actor)}의 <span class="skill">${s.name}</span>${Array.isArray(t)?'':` → ${name(t)}`} ${bits.join(' ')}`, '', actor);
    if(dmg){syntaxOnAfterHit(actor,t,true);syntaxOnDamaged(t,actor);} actor.history.push({type:'skill',skill:s,targetId:t?.id});
  }

  function statValue(f,stat){ const d=derived(f); return stat==='atk'?d.atk:stat==='spd'?d.spd:stat==='accuracy'?d.accuracy:d.evasion; }
  function repeatLast(actor,scale,label){ const last=[...actor.history].reverse().find(h=>h.type==='skill'); if(!last){ const target=selectTarget(actor); const dmg=doDamage(actor,target,derived(actor).atk*Math.max(.70,scale),{label}); log(`${name(actor)}의 <span class="skill">${label}</span> → 되풀이할 기억이 없어 기본형으로 <span class="damage">-${dmg}</span>`, '', actor); return dmg; } const target=findById(last.targetId)||selectTarget(actor); const dmg=doDamage(actor,target,derived(actor).atk*scale,{label}); log(`${name(actor)}의 <span class="skill">${label}</span> → 이전 행위를 되풀이해 <span class="damage">-${dmg}</span>`, '', actor); return dmg; }
  function repeatRandom(actor,scale,label){ const pool=actor.history.filter(h=>h.type==='skill'); if(!pool.length)return repeatLast(actor,scale,label); return repeatLast(actor,scale,label); }
  function copyLastStatus(actor,target,scale){ const src=[...target.buffs,...target.debuffs].sort((a,b)=>(b.duration||0)-(a.duration||0))[0]; if(!src)return false; if(target.buffs.includes(src))addBuff(actor,src.stat,src.value*scale,Math.max(1,src.duration)); else addDebuff(actor,src.stat,src.value*scale,Math.max(1,src.duration)); return true; }
  function invertStrongestBuff(target){ if(!target.buffs.length)return false; target.buffs.sort((a,b)=>b.value-a.value); const b=target.buffs.shift(); addDebuff(target,b.stat,b.value,b.duration); return true; }
  function shareBuff(actor,allies,scale){ const b=[...actor.buffs].sort((a,b)=>b.value-a.value)[0]; if(!b)return false; allies.filter(x=>x!==actor).forEach(x=>addBuff(x,b.stat,b.value*scale,b.duration)); return true; }
  function moderate(actor){ const all=[...actor.buffs.map(x=>({arr:actor.buffs,x})),...actor.debuffs.map(x=>({arr:actor.debuffs,x}))]; if(!all.length)return; all.sort((a,b)=>b.x.value-a.x.value); all[0].x.value*=.5; }
  function findById(id){ return [...currentBattle.teams.A,...currentBattle.teams.B].find(x=>x.id===id); }
  function name(f){ if(!f)return '—'; const s=f.text.replace(/\s+/g,' '); return `「${s.length>18?s.slice(0,18)+'…':s}」`; }

  function tickStatuses(f){
    if(f.flags.regen?.ticks>0){ const h=heal(f,f.maxHp*f.flags.regen.pct); if(h)log(`${name(f)}의 재생 <span class="heal">+${h}</span>`,'system',f); f.flags.regen.ticks--; }
    [...f.buffs,...f.debuffs,...f.statuses].forEach(x=>x.duration--);
    f.buffs=f.buffs.filter(x=>x.duration>0); f.debuffs=f.debuffs.filter(x=>x.duration>0); f.statuses=f.statuses.filter(x=>x.duration>0);
    for(const [k,v] of [...f.disabledSkills.entries()]){ if(v<=1)f.disabledSkills.delete(k); else f.disabledSkills.set(k,v-1); }
  }

  function actorTurn(actor){
    if(!actor.alive)return;
    tickStatuses(actor); syntaxOnBeforeAction(actor);
    if(actor.metrics)actor.metrics.actions++;
    let action=chooseAction(actor);
    if(actor.syntax.some(s=>s.id==='quote') && action.kind==='basic' && Math.random()<.30){ const enemy=lastEnemyActor[actor.team]; if(enemy?.alive){ const dmg=doDamage(actor,enemy,derived(actor).atk*1.00,{label:'인용'});log(`${name(actor)}의 <span class="skill">인용</span> → ${name(enemy)} <span class="damage">-${dmg}</span>`, '', actor); if(dmg)syntaxOnDamaged(enemy,actor); } else basicAttack(actor); }
    else if(action.kind==='basic') basicAttack(actor); else performSkill(actor,action);
    if(actor.syntax.some(s=>s.id==='imperative'))actor.gauge+=120;
    actor.lastActAt=currentBattle.time; actor._tempDamage=actor._tempAtk=actor._tempReduction=0;
    lastEnemyActor[other(actor.team)]=actor;
  }

  function battleSnapshot(){
    const all=[...currentBattle.teams.A,...currentBattle.teams.B];
    const fighters={};
    all.forEach(f=>fighters[f.id]={hp:f.hp,maxHp:f.maxHp,alive:f.alive,gauge:f.gauge,buffs:f.buffs.length,debuffs:f.debuffs.length});
    const team=t=>({alive:living(t).length,hp:currentBattle.teams[t].reduce((n,f)=>n+f.hp/f.maxHp,0),gauge:currentBattle.teams[t].reduce((n,f)=>n+f.gauge,0)});
    return {fighters,A:team('A'),B:team('B')};
  }

  function keyMoment(before,after,actor){
    const deaths=[]; let big=null;
    for(const f of [...currentBattle.teams.A,...currentBattle.teams.B]){
      const b=before.fighters[f.id], a=after.fighters[f.id]; if(!b||!a)continue;
      if(b.alive&&!a.alive)deaths.push(f);
      const loss=b.hp-a.hp;
      if(loss>0 && loss/b.maxHp>=.28 && (!big||loss/b.maxHp>big.ratio))big={fighter:f,loss,ratio:loss/b.maxHp};
    }
    if(deaths.length){
      const d=deaths[0], a=after.A.alive,b=after.B.alive;
      let extra=`현재 생존 문장은 PLAYER ${a}, ENEMY ${b}.`;
      if(a!==b)extra+=` ${a<b?'PLAYER':'ENEMY'}가 수적 열세에 들어갔습니다.`;
      return {title:'문장 하나가 소멸했습니다',text:`${name(d)}가 전장에서 사라졌습니다. ${extra} 한 문장의 소멸은 HP뿐 아니라 이후 행동 기회 자체를 줄이므로 판세에 큰 영향을 줍니다.`};
    }
    const leadBefore=before.A.hp-before.B.hp, leadAfter=after.A.hp-after.B.hp;
    if(Math.sign(leadBefore)!==Math.sign(leadAfter) && Math.abs(leadAfter-leadBefore)>.28){
      return {title:'체력 우세가 뒤집혔습니다',text:`이번 행동으로 양 팀의 총 체력 우세가 역전되었습니다. ${leadAfter>0?'PLAYER':'ENEMY'}가 현재 체력 총량에서 앞섭니다. 아직 행동 게이지와 상태효과가 남아 있으므로 승패가 확정된 것은 아닙니다.`};
    }
    if(big){
      return {title:'큰 피해가 들어갔습니다',text:`${name(big.fighter)}가 한 행동 사이에 최대 HP의 약 ${round(big.ratio*100)}%를 잃었습니다. 단일 행동이 체력의 1/4 이상을 지운 경우로, 다음 몇 번의 타겟 선택에 따라 조기 소멸로 이어질 수 있습니다.`};
    }
    const gapBefore=Math.abs(before.A.alive-before.B.alive), gapAfter=Math.abs(after.A.alive-after.B.alive);
    if(gapAfter>gapBefore && gapAfter>=1){
      return {title:'행동 수의 균형이 기울었습니다',text:`생존 문장 수가 PLAYER ${after.A.alive} : ENEMY ${after.B.alive}가 되었습니다. 수적 우세는 같은 시간 동안 발생하는 행동 횟수의 우세로 이어질 가능성이 큽니다.`};
    }
    return null;
  }

  function pauseForCommentary(info){
    if(!commentaryMode||!info||silentMode)return Promise.resolve();
    const panel=$('#commentaryPanel'); $('#commentaryTitle').textContent=info.title; $('#commentaryText').textContent=info.text; panel.hidden=false;
    return new Promise(resolve=>{ commentaryResolver=()=>{panel.hidden=true;commentaryResolver=null;resolve();}; });
  }

  function summarizeBattle(winnerTeam){
    if(silentMode)return;
    const all=[...currentBattle.teams.A,...currentBattle.teams.B];
    const score=f=>f.metrics.damageDealt+f.metrics.kills*50+f.metrics.actions*2+(f.alive?20:0);
    const mvp=[...all].sort((a,b)=>score(b)-score(a))[0];
    const teamStats=t=>currentBattle.teams[t].reduce((o,f)=>{o.damage+=f.metrics.damageDealt;o.heal+=f.metrics.healingReceived;o.actions+=f.metrics.actions;o.kills+=f.metrics.kills;o.survivors+=f.alive?1:0;return o;},{damage:0,heal:0,actions:0,kills:0,survivors:0});
    const A=teamStats('A'),B=teamStats('B');
    const cards=all.map(f=>`<div class="summary-card"><b>${f.team==='A'?'🧑':'👾'} ${escapeHtml(f.text)}</b><small>${f.origin} · ${ESSENCES.find(x=>x[0]===f.essence)?.[1]||f.essence}</small><div class="summary-metrics"><span>DMG ${round(f.metrics.damageDealt)}</span><span>ACT ${f.metrics.actions}</span><span>KO ${f.metrics.kills}</span><span>RECOV ${round(f.metrics.healingReceived)}</span></div></div>`).join('');
    const root=$('#battleSummary'); root.hidden=false; root.innerHTML=`<div class="summary-head"><h3>${winnerTeam==='A'?'🧑 PLAYER':winnerTeam==='B'?'👾 ENEMY':'DRAW'} · 전투 분석</h3><small>MVP ${mvp?escapeHtml(name(mvp)): '—'}</small></div><div class="summary-grid">${cards}</div><div class="summary-team"><div>🧑 PLAYER · Damage <strong>${round(A.damage)}</strong> · Actions <strong>${A.actions}</strong> · Survivors <strong>${A.survivors}</strong></div><div>👾 ENEMY · Damage <strong>${round(B.damage)}</strong> · Actions <strong>${B.actions}</strong> · Survivors <strong>${B.survivors}</strong></div></div>`;
  }

  function resolveWinnerTeam(){
    const a=living('A').length,b=living('B').length;
    if(a&&!b)return 'A'; if(b&&!a)return 'B'; if(!a&&!b)return null;
    const hp=t=>currentBattle.teams[t].reduce((n,f)=>n+f.hp/f.maxHp,0);
    const diff=hp('A')-hp('B'); return Math.abs(diff)<.05?null:(diff>0?'A':'B');
  }

  async function runBattle(){
    if(currentBattle?.running)return;
    const teams=collectTeams();
    currentBattle={teams,time:0,running:true,actions:0}; lastEnemyActor={A:null,B:null}; pendingVisuals=[];
    $('#battleSummary').hidden=true; $('#commentaryPanel').hidden=true;
    $('#battleLog').innerHTML=''; $('#battleTitle').textContent='문장들이 서로를 읽기 시작합니다.'; renderStage(true);
    log('3 vs 3 전투 시작.','system');
    while(currentBattle.running && currentBattle.actions<220){
      if(!living('A').length||!living('B').length)break;
      currentBattle.time+=100;
      const actors=[...living('A'),...living('B')];
      actors.forEach(f=>f.gauge+=derived(f).spd);
      updateGaugeVisuals();
      if(!instantMode && battleDelay) await sleep(battleDelay);
      const ready=actors.filter(f=>f.gauge>=1000).sort((a,b)=>b.gauge-a.gauge);
      for(const f of ready){
        if(!f.alive)continue;
        const before=battleSnapshot();
        f.gauge-=1000; pendingVisuals=[]; actorTurn(f); currentBattle.actions++;
        const after=battleSnapshot();
        renderStage(false);
        await playPendingVisuals(f);
        if(commentaryMode){const info=keyMoment(before,after,f); if(info)await pauseForCommentary(info);}
        if(!living('A').length||!living('B').length)break;
      }
    }
    currentBattle.running=false;
    const winnerTeam=resolveWinnerTeam();
    const winner=winnerTeam==='A'?'🧑 PLAYER':winnerTeam==='B'?'👾 ENEMY':'DRAW';
    $('#battleTitle').textContent=`${winner} · ${currentBattle.actions} actions`;
    log(`${winner} 승리.`, 'system'); renderStage(false); summarizeBattle(winnerTeam);
  }

  function runOneSilentBattle(){
    currentBattle={teams:collectTeams(),time:0,running:true,actions:0}; lastEnemyActor={A:null,B:null}; pendingVisuals=[];
    while(currentBattle.actions<220 && living('A').length && living('B').length){
      currentBattle.time+=100;
      const actors=[...living('A'),...living('B')]; actors.forEach(f=>f.gauge+=derived(f).spd);
      const ready=actors.filter(f=>f.gauge>=1000).sort((a,b)=>b.gauge-a.gauge);
      for(const f of ready){if(!f.alive)continue;f.gauge-=1000;actorTurn(f);currentBattle.actions++;if(!living('A').length||!living('B').length)break;}
    }
    const winner=resolveWinnerTeam()||'D'; currentBattle.running=false;
    return {winner,actions:currentBattle.actions,surviveA:living('A').length,surviveB:living('B').length};
  }

  async function runBatch(runs){
    if(currentBattle?.running)return;
    const buttons=$$('.batch-btn'); buttons.forEach(b=>b.disabled=true); const out=$('#batchResult'); out.textContent=`${runs}회 모의전투 계산 중…`;
    const savedBattle=currentBattle, savedLast=lastEnemyActor, savedSilent=silentMode; silentMode=true;
    let a=0,b=0,d=0,actions=0,sa=0,sb=0;
    for(let i=0;i<runs;i++){
      const r=runOneSilentBattle(); if(r.winner==='A')a++; else if(r.winner==='B')b++; else d++; actions+=r.actions;sa+=r.surviveA;sb+=r.surviveB;
      if(i%100===99)await sleep(0);
    }
    silentMode=savedSilent; currentBattle=savedBattle; lastEnemyActor=savedLast; pendingVisuals=[]; buttons.forEach(x=>x.disabled=false);
    out.innerHTML=`<strong>PLAYER ${((a/runs)*100).toFixed(1)}%</strong> · ENEMY ${((b/runs)*100).toFixed(1)}% · DRAW ${((d/runs)*100).toFixed(1)}% &nbsp;│&nbsp; 평균 ${Math.round(actions/runs)} actions · 평균 생존 P ${(sa/runs).toFixed(2)} / E ${(sb/runs).toFixed(2)}`;
  }


  const LAB_BASELINE = {text:'인간은 세계를 이해한다.',category:'basic-med',essence:'logic',syntaxOverride:[]};
  const LAB_ORIGINS = [['LIFE','LIFE'],['ORDER','ORDER'],['IDEA','IDEA'],['WORLD','WORLD']];

  function labTeams(playerSpec,enemySpec=LAB_BASELINE){
    return {
      A:[0,1,2].map(i=>buildLabFighter(playerSpec,'A',i)),
      B:[0,1,2].map(i=>buildLabFighter(enemySpec,'B',i))
    };
  }

  function runSilentWithSpecs(playerSpec,enemySpec=LAB_BASELINE){
    currentBattle={teams:labTeams(playerSpec,enemySpec),time:0,running:true,actions:0}; lastEnemyActor={A:null,B:null}; pendingVisuals=[];
    while(currentBattle.actions<220 && living('A').length && living('B').length){
      currentBattle.time+=100;
      const actors=[...living('A'),...living('B')]; actors.forEach(f=>f.gauge+=derived(f).spd);
      const ready=actors.filter(f=>f.gauge>=1000).sort((a,b)=>b.gauge-a.gauge);
      for(const f of ready){if(!f.alive)continue;f.gauge-=1000;actorTurn(f);currentBattle.actions++;if(!living('A').length||!living('B').length)break;}
    }
    const winner=resolveWinnerTeam()||'D';
    const result={winner,actions:currentBattle.actions,surviveA:living('A').length,surviveB:living('B').length,time:currentBattle.time}; currentBattle.running=false; return result;
  }

  async function estimateLab(playerSpec,enemySpec,runs){
    let a=0,b=0,d=0,actions=0,sa=0,sb=0,time=0;
    for(let i=0;i<runs;i++){
      const r=runSilentWithSpecs(playerSpec,enemySpec); if(r.winner==='A')a++; else if(r.winner==='B')b++; else d++; actions+=r.actions;sa+=r.surviveA;sb+=r.surviveB;time+=r.time||0;
      if(i%120===119)await sleep(0);
    }
    return {win:a/runs,enemy:b/runs,draw:d/runs,actions:actions/runs,surviveA:sa/runs,surviveB:sb/runs,time:time/runs};
  }

  function labVariants(axis){
    if(axis==='essence') return ESSENCES.map(([id,label])=>({id,label,spec:{...LAB_BASELINE,essence:id}}));
    if(axis==='origin') return LAB_ORIGINS.map(([id,label])=>({id,label,spec:{...LAB_BASELINE,originOverride:id,basicOnly:true},enemy:{...LAB_BASELINE,originOverride:'LIFE',basicOnly:true}}));
    if(axis==='category') return CATEGORIES.map(([id,label])=>({id,label,spec:{...LAB_BASELINE,category:id}}));
    if(axis==='syntax') return SYNTAX_RULES.map(([id,label])=>({id,label,spec:{...LAB_BASELINE,syntaxOverride:[id]}}));
    return [];
  }

  function labClass(rate){ return rate>=.65?'op':rate<=.35?'weak':Math.abs(rate-.5)<=.03?'baseline':''; }

  function renderLabBars(axis,rows,runs){
    const labels={essence:'Essence',origin:'Origin 기본기',category:'Category 패키지',syntax:'Syntax 단일 trait'};
    const sorted=[...rows].sort((a,b)=>b.rate-a.rate);
    const best=sorted[0], worst=sorted[sorted.length-1];
    $('#labResult').innerHTML=`<div class="lab-note"><strong>${labels[axis]||axis}</strong><span>${runs}전 × ${rows.length}조건</span><span>최강 ${escapeHtml(best.label)} ${(best.rate*100).toFixed(1)}%</span><span>최약 ${escapeHtml(worst.label)} ${(worst.rate*100).toFixed(1)}%</span><span>⚑ 65/35% 경고선</span></div><div class="lab-bars">${rows.map(r=>`<div class="lab-row ${labClass(r.rate)} ${r.id==='logic'&&axis==='essence'?'baseline':''}"><span class="lab-name">${escapeHtml(r.label)}${r.rate>=.65?'<i class="lab-flag">OP?</i>':r.rate<=.35?'<i class="lab-flag">WEAK?</i>':''}</span><span class="lab-track"><i class="lab-fill" style="width:${(r.rate*100).toFixed(1)}%"></i></span><span class="lab-rate">${(r.rate*100).toFixed(1)}%</span></div>`).join('')}</div>`;
  }

  function labButtonsDisabled(disabled){
    ['#labRun','#labMatrix','#labOriginMatrix','#labCategoryMatrix'].forEach(sel=>{const el=$(sel);if(el)el.disabled=disabled;});
  }

  async function runLabSweep(){
    if(currentBattle?.running)return;
    const axis=$('#labAxis').value, runs=Number($('#labRuns').value)||300, variants=labVariants(axis);
    labButtonsDisabled(true);$('#labResult').innerHTML=`<p>${variants.length}개 조건 × ${runs}전 계산 중…</p>`;
    const savedBattle=currentBattle,savedLast=lastEnemyActor,savedSilent=silentMode; silentMode=true; const rows=[];
    try{
      for(let i=0;i<variants.length;i++){const v=variants[i];const r=await estimateLab(v.spec,v.enemy||LAB_BASELINE,runs);rows.push({id:v.id,label:v.label,rate:r.win,draw:r.draw,actions:r.actions});$('#labResult').innerHTML=`<p>${i+1}/${variants.length} · ${escapeHtml(v.label)} 계산 완료…</p>`;}
      renderLabBars(axis,rows,runs);
    } finally {silentMode=savedSilent;currentBattle=savedBattle;lastEnemyActor=savedLast;pendingVisuals=[];labButtonsDisabled(false);}
  }

  function matrixDefinitions(kind){
    if(kind==='essence') return {
      title:'Essence 6×6', items:ESSENCES,
      spec:id=>({...LAB_BASELINE,essence:id}), note:'대각선은 약 50%가 정상'
    };
    if(kind==='origin') return {
      title:'Origin 4×4', items:LAB_ORIGINS,
      spec:id=>({...LAB_BASELINE,originOverride:id,basicOnly:true}), note:'Category signature를 끈 순수 Origin 기본기 비교'
    };
    if(kind==='category') return {
      title:'Category 12×12', items:CATEGORIES,
      spec:id=>({...LAB_BASELINE,category:id}), note:'Origin + Category signature 3종을 포함한 패키지 비교'
    };
    return null;
  }

  function matrixCellTitle(r){
    return `PLAYER 승률 ${(r.win*100).toFixed(1)}% · DRAW ${(r.draw*100).toFixed(1)}% · 평균 생존 P ${r.surviveA.toFixed(2)} / E ${r.surviveB.toFixed(2)} · 평균 ${r.actions.toFixed(1)} actions · ${(r.time/1000).toFixed(2)}s`;
  }

  function renderMatchupMatrix(def,matrix,runs){
    const head=def.items.map(x=>`<th>${escapeHtml(x[1])}</th>`).join('');
    const body=matrix.map((row,i)=>`<tr><th>${escapeHtml(def.items[i][1])}</th>${row.map((r,j)=>`<td class="${labClass(r.win)} ${i===j?'even':''}" title="${escapeHtml(matrixCellTitle(r))}"><b>${(r.win*100).toFixed(0)}%</b><small>${r.surviveA.toFixed(1)}:${r.surviveB.toFixed(1)}</small></td>`).join('')}</tr>`).join('');
    const flat=matrix.flat().map((r,k)=>({r,i:Math.floor(k/def.items.length),j:k%def.items.length})).filter(x=>x.i!==x.j);
    const strongest=[...flat].sort((a,b)=>b.r.win-a.r.win)[0], weakest=[...flat].sort((a,b)=>a.r.win-b.r.win)[0];
    const strongText=strongest?`${def.items[strongest.i][1]} → ${def.items[strongest.j][1]} ${(strongest.r.win*100).toFixed(1)}%`:'';
    const weakText=weakest?`${def.items[weakest.i][1]} → ${def.items[weakest.j][1]} ${(weakest.r.win*100).toFixed(1)}%`:'';
    $('#labResult').innerHTML=`<div class="lab-note"><strong>${def.title}</strong><span>각 셀 ${runs}전</span><span>행 = PLAYER · 열 = ENEMY</span><span>${escapeHtml(def.note)}</span><span>최대 ${escapeHtml(strongText)}</span><span>최소 ${escapeHtml(weakText)}</span></div><div class="lab-matrix-wrap"><table class="lab-matrix matchup-${def.items.length}"><thead><tr><th>PLAYER \ ENEMY</th>${head}</tr></thead><tbody>${body}</tbody></table></div><p class="lab-foot">셀의 큰 숫자는 PLAYER 승률, 작은 숫자는 평균 생존자 P:E입니다. hover하면 평균 행동 수와 전투시간까지 표시됩니다.</p>`;
  }

  async function runMatchupMatrix(kind){
    if(currentBattle?.running)return;
    const def=matrixDefinitions(kind), runs=Number($('#labRuns').value)||300; if(!def)return;
    const total=def.items.length*def.items.length; labButtonsDisabled(true);$('#labResult').innerHTML=`<p>${def.title} · ${total}셀 × ${runs}전씩 계산 중…</p>`;
    const savedBattle=currentBattle,savedLast=lastEnemyActor,savedSilent=silentMode; silentMode=true; const matrix=[];
    try{
      let done=0;
      for(let i=0;i<def.items.length;i++){
        const [pid,plabel]=def.items[i], row=[];
        for(let j=0;j<def.items.length;j++){
          const [eid,elabel]=def.items[j];
          const r=await estimateLab(def.spec(pid),def.spec(eid),runs); row.push(r); done++;
          $('#labResult').innerHTML=`<p>${done}/${total} · ${escapeHtml(plabel)} vs ${escapeHtml(elabel)}…</p>`;
          if(done%3===0)await sleep(0);
        }
        matrix.push(row);
      }
      renderMatchupMatrix(def,matrix,runs);
    } finally {silentMode=savedSilent;currentBattle=savedBattle;lastEnemyActor=savedLast;pendingVisuals=[];labButtonsDisabled(false);}
  }

  async function runEssenceMatrix(){ return runMatchupMatrix('essence'); }

  function effectIcons(f){
    const d=derived(f), out=[];
    const push=(cls,txt,title)=>out.push(`<span class="effect-icon ${cls}" title="${escapeHtml(title)}">${txt}</span>`);
    const dmgDelta=d.damage-1; if(Math.abs(dmgDelta)>=.025)push(dmgDelta>0?'up':'down',dmgDelta>0?'⚔↑':'⚔↓',`주는 피해 ${(dmgDelta*100).toFixed(0)}%`);
    if(Math.abs(d.reduction)>=.025)push(d.reduction>0?'up':'down',d.reduction>0?'◇↓':'◇↑',`받는 피해 ${d.reduction>0?'-':'+'}${Math.abs(d.reduction*100).toFixed(0)}%`);
    const spdDelta=d.spd/f.spd-1; if(Math.abs(spdDelta)>=.025)push(spdDelta>0?'up':'down',spdDelta>0?'»':'«',`SPD ${(spdDelta*100).toFixed(0)}%`);
    const accDelta=d.accuracy-f.accuracy; if(Math.abs(accDelta)>=.025)push(accDelta>0?'up':'down',accDelta>0?'◎↑':'◎↓',`명중 ${(accDelta*100).toFixed(0)}%p`);
    const evaDelta=d.evasion-f.evasion; if(Math.abs(evaDelta)>=.025)push(evaDelta>0?'up':'down',evaDelta>0?'◌↑':'◌↓',`회피 ${(evaDelta*100).toFixed(0)}%p`);
    if(f.flags.regen?.ticks>0)push('up','↺',`재생 ${f.flags.regen.ticks}회 남음`);
    if(f.flags.endureCharges>0)push('state','◆',`인내 ${f.flags.endureCharges}회`);
    if(f.syntax.some(s=>s.id==='question'))push('state','↯','반문 가능');
    for(const st of f.statuses.slice(0,3))push('state',STATUS_KO[st.id]?.slice(0,1)||'·',`${STATUS_KO[st.id]||st.id} ${roman(st.level)}`);
    return out.join('');
  }

  function fighterMarkup(f){
    const pct=clamp(f.hp/f.maxHp*100,0,100), gpct=clamp(f.gauge/1000*100,0,100);
    const statuses=f.statuses.map(s=>STATUS_KO[s.id]).slice(0,4).join(' · ');
    return `<div class="fighter ${f.alive?'':'dead'}" data-fighter-id="${f.id}">
      <div class="fighter-slot">${f.team==='A'?'P':'E'}${f.index+1}</div>
      <div class="fighter-name">${escapeHtml(f.text)}</div>
      <div class="hpbar"><i style="width:${pct}%"></i></div>
      <div class="gaugebar"><i style="width:${gpct}%"></i></div>
      <div class="fighter-meta">HP <span class="hpnum">${round(f.hp)}/${f.maxHp}</span> · G <span class="gnum">${round(f.gauge)}</span></div>
      <div class="fighter-effects">${effectIcons(f)}</div>
      <div class="status-dots">${statuses||' '}</div>
    </div>`;
  }

  function renderStage(rebuild=false){
    if(!currentBattle){$('#battleStage').innerHTML='';return;}
    const root=$('#battleStage');
    if(rebuild || !root.querySelector('.arena-field')){
      root.innerHTML=`<div class="arena-field">
        <svg class="arena-fx" aria-hidden="true"><defs><marker id="arenaArrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z"></path></marker></defs><g class="arena-lines"></g></svg>
        <div class="arena-side arena-player">${currentBattle.teams.A.map(f=>fighterMarkup(f)).join('')}</div>
        <div class="arena-center"><span>VS</span><small>Sentence Arena</small></div>
        <div class="arena-side arena-enemy">${currentBattle.teams.B.map(f=>fighterMarkup(f)).join('')}</div>
        <div class="arena-floats" aria-hidden="true"></div>
      </div>`;
      return;
    }
    for(const f of [...currentBattle.teams.A,...currentBattle.teams.B]){
      const el=root.querySelector(`[data-fighter-id="${f.id}"]`); if(!el)continue;
      el.classList.toggle('dead',!f.alive);
      el.querySelector('.hpbar i').style.width=`${clamp(f.hp/f.maxHp*100,0,100)}%`;
      el.querySelector('.gaugebar i').style.width=`${clamp(f.gauge/1000*100,0,100)}%`;
      el.querySelector('.hpnum').textContent=`${round(f.hp)}/${f.maxHp}`;
      el.querySelector('.gnum').textContent=round(f.gauge);
      const fx=el.querySelector('.fighter-effects'); if(fx)fx.innerHTML=effectIcons(f);
      el.querySelector('.status-dots').textContent=f.statuses.map(s=>STATUS_KO[s.id]).slice(0,4).join(' · ')||' ';
    }
  }

  function updateGaugeVisuals(){
    if(!currentBattle)return;
    for(const f of [...currentBattle.teams.A,...currentBattle.teams.B]){
      const el=$(`#battleStage [data-fighter-id="${f.id}"]`); if(!el)continue;
      const bar=el.querySelector('.gaugebar i'); const num=el.querySelector('.gnum');
      if(bar)bar.style.width=`${clamp(f.gauge/1000*100,0,100)}%`;
      if(num)num.textContent=round(f.gauge);
    }
  }

  function visualDuration(){ return instantMode?0:clamp(120+watchSlowFactor*28,180,680); }
  function fighterEl(id){ return id?document.querySelector(`#battleStage [data-fighter-id="${id}"]`):null; }

  function drawArrow(from,to,kind='damage',duration=300){
    if(!from||!to||!duration)return;
    const field=$('#battleStage .arena-field'), svg=$('#battleStage .arena-fx'), group=$('#battleStage .arena-lines');
    if(!field||!svg||!group)return;
    const fr=from.getBoundingClientRect(), tr=to.getBoundingClientRect(), rr=field.getBoundingClientRect();
    const x1=fr.left+fr.width/2-rr.left, y1=fr.top+fr.height/2-rr.top;
    const x2=tr.left+tr.width/2-rr.left, y2=tr.top+tr.height/2-rr.top;
    svg.setAttribute('viewBox',`0 0 ${rr.width} ${rr.height}`);
    const line=document.createElementNS('http://www.w3.org/2000/svg','line');
    line.setAttribute('x1',x1);line.setAttribute('y1',y1);line.setAttribute('x2',x2);line.setAttribute('y2',y2);
    line.setAttribute('class',`fx-arrow ${kind}`);line.setAttribute('marker-end','url(#arenaArrow)');
    group.appendChild(line); requestAnimationFrame(()=>line.classList.add('show'));
    setTimeout(()=>line.remove(),duration);
  }

  function floatFx(target,text,kind='status',duration=400){
    if(!target||!text||!duration)return;
    const field=$('#battleStage .arena-field'), layer=$('#battleStage .arena-floats'); if(!field||!layer)return;
    const tr=target.getBoundingClientRect(), rr=field.getBoundingClientRect();
    const el=document.createElement('span');el.className=`float-fx ${kind}`;el.textContent=text;
    el.style.left=`${tr.left+tr.width/2-rr.left}px`;el.style.top=`${tr.top+10-rr.top}px`;layer.appendChild(el);
    requestAnimationFrame(()=>el.classList.add('show'));setTimeout(()=>el.remove(),duration);
  }

  async function playPendingVisuals(actor){
    const duration=visualDuration(); if(!duration){pendingVisuals=[];return;}
    for(const ev of pendingVisuals){
      const from=fighterEl(ev.actorId||actor?.id), to=fighterEl(ev.targetId);
      if(ev.kind==='damage'){
        drawArrow(from,to,'damage',duration); to?.classList.add('hit-damage'); floatFx(to,`-${ev.value}`,'damage',duration);
      } else if(ev.kind==='heal'){
        to?.classList.add('hit-heal'); floatFx(to,`+${ev.value}`,'heal',duration);
      } else if(ev.kind==='miss'){
        drawArrow(from,to,'miss',duration); to?.classList.add('hit-miss'); floatFx(to,ev.label||'MISS','miss',duration);
      } else if(ev.kind==='buff'){
        to?.classList.add('hit-buff'); floatFx(to,ev.label,'buff',duration);
      } else if(ev.kind==='debuff'){
        to?.classList.add('hit-debuff'); floatFx(to,ev.label,'debuff',duration);
      } else if(ev.kind==='status'){
        floatFx(to,ev.label,'status',duration);
      } else if(ev.kind==='ko'){
        floatFx(to,ev.label||'소멸','ko',duration);
      }
      await sleep(Math.max(80,duration*.48));
      to?.classList.remove('hit-damage','hit-heal','hit-miss','hit-buff','hit-debuff');
    }
    pendingVisuals=[]; renderStage(false);
  }

  function log(msg,cls='',side=null){
    if(silentMode)return;
    const root=$('#battleLog'); const p=document.createElement('p');
    const team=typeof side==='string'?side:side?.team;
    p.className=[cls,team==='A'?'side-a':team==='B'?'side-b':'side-center'].filter(Boolean).join(' ');
    const t=(currentBattle?.time||0)/1000;
    const mark=team==='A'?'<span class="team-mark">🧑 PLAYER</span>':team==='B'?'<span class="team-mark">👾 ENEMY</span>':'';
    p.innerHTML=`<span class="time">${t.toFixed(3)}s</span>${mark}<span class="log-body">${msg}</span>`;
    root.appendChild(p); root.scrollTop=root.scrollHeight;
  }
  function sleep(ms){return new Promise(r=>setTimeout(r,ms));}
  function escapeHtml(s){return s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
  function resetBattleDisplay(){currentBattle=null;$('#battleStage').innerHTML='';$('#battleLog').innerHTML='<p class="placeholder">문장을 수정한 뒤 <b>3 vs 3 전투</b>를 눌러보세요.</p>';$('#battleTitle').textContent='아직 전투가 시작되지 않았습니다.';$('#commentaryPanel').hidden=true;$('#battleSummary').hidden=true;}

  $('#duelBtn')?.addEventListener('click',()=>openDuelView());
  $('#arenaHomeBtn')?.addEventListener('click',openArenaHome);
  $('#dungeonBtn')?.addEventListener('click',()=>{ $('#dungeonPreview').hidden=false; $('#dungeonPreview').scrollIntoView({behavior:'smooth',block:'center'}); });
  $('#closeDungeonPreview')?.addEventListener('click',()=>{ $('#dungeonPreview').hidden=true; });
  const openArchive=()=>openDuelView('.archive-panel');
  $('#homeArchiveBtn')?.addEventListener('click',openArchive);
  $('#homeArchiveNav')?.addEventListener('click',openArchive);
  $('#homeSquadEdit')?.addEventListener('click',openArchive);
  $('#homeLabNav')?.addEventListener('click',()=>openDuelView('.lab-panel'));
  $('#homeRecordNav')?.addEventListener('click',()=>showHomeNotice('전적 화면은 아직 비어 있습니다. 전투 기록이 쌓이기 시작하면 이 자리에 연결됩니다.'));
  $('#loadArchiveTeam')?.addEventListener('click',()=>loadArchiveTeam(false));
  $('#gameArchiveList')?.addEventListener('click',e=>{
    const row=e.target.closest('[data-archive-id]'); if(!row||!e.target.closest('[data-archive-toggle]'))return;
    const archive=window.NocturnSentenceArchive; const item=archive?.load().find(x=>x.id===row.dataset.archiveId); if(!item)return;
    const r=archive.setBattle(item.id,!item.battle); if(!r.ok&&r.reason==='team-full'){alert('출전 문장은 최대 3개입니다.');return;}
    renderGameArchive(); loadArchiveTeam(true);
  });
  window.addEventListener('nocturn:sentence-archive-change',()=>{renderGameArchive();loadArchiveTeam(true);});
  $('#randomizeBtn').addEventListener('click',randomizeSamples);
  $('#battleBtn').addEventListener('click',runBattle);
  const instantBtn=$('#instantBtn'), watchBtn=$('#watchBtn'), commentaryBtn=$('#commentaryBtn'), watchRange=$('#watchSpeed'), watchLabel=$('#watchSpeedLabel');
  function setWatchFactor(v){
    watchSlowFactor=clamp(Number(v)||8,3,20); battleDelay=BASE_TICK_DELAY*watchSlowFactor; instantMode=false; commentaryMode=false;
    watchRange.value=watchSlowFactor; watchLabel.textContent=`${watchSlowFactor}× 느리게 · 게이지 실시간`;
    instantBtn.classList.remove('selected'); commentaryBtn.classList.remove('selected'); watchBtn.classList.add('selected');
  }
  instantBtn.addEventListener('click',()=>{battleDelay=0;instantMode=true;commentaryMode=false;instantBtn.classList.add('selected');watchBtn.classList.remove('selected');commentaryBtn.classList.remove('selected');watchLabel.textContent='즉시 진행';});
  watchBtn.addEventListener('click',()=>setWatchFactor(watchRange.value));
  commentaryBtn.addEventListener('click',()=>{instantMode=false;commentaryMode=true;battleDelay=BASE_TICK_DELAY*watchSlowFactor;commentaryBtn.classList.add('selected');instantBtn.classList.remove('selected');watchBtn.classList.remove('selected');watchLabel.textContent=`해설 · ${watchSlowFactor}× 느리게`;});
  $('#commentaryContinue').addEventListener('click',()=>commentaryResolver?.());
  watchRange.addEventListener('input',e=>setWatchFactor(e.target.value));
  $$('.batch-btn').forEach(btn=>btn.addEventListener('click',()=>runBatch(Number(btn.dataset.runs)||100)));
  $('#labRun').addEventListener('click',runLabSweep);
  $('#labMatrix').addEventListener('click',runEssenceMatrix);
  $('#labOriginMatrix').addEventListener('click',()=>runMatchupMatrix('origin'));
  $('#labCategoryMatrix').addEventListener('click',()=>runMatchupMatrix('category'));
  setWatchFactor(watchRange.value);
  renderCards();
  renderArenaHome();
})();
