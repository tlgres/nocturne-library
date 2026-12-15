/* Nata's Clock v0.44 — independent of ED/MUTE and the Reader engine.
 * Local-only Pomodoro with wall-clock deadlines and a future garden ledger.
 */
(() => {
  'use strict';
  const TIMER_KEY = 'nocturn:nata-clock:v1';
  const REWARD_KEY = 'nocturn:nata-rewards:v1';
  const focusChoices = [15, 25, 50];
  const breakChoices = [5, 10];
  const $ = id => document.getElementById(id);
  const isReader = Boolean(document.body.classList.contains('study-page') || document.body.classList.contains('question-room-page'));
  const ui = isReader ? {
    toggle: $('nata-clock-toggle'), panel: $('nata-clock-panel'), close: $('nata-clock-close'),
    display: $('nata-clock-time'), caption: $('nata-clock-caption'), message: $('nata-clock-message'),
    start: $('nata-clock-start'), pause: $('nata-clock-pause'), reset: $('nata-clock-reset'),
    modeButtons: [...document.querySelectorAll('[data-nata-mode]')],
    durationButtons: [...document.querySelectorAll('[data-nata-minutes]')],
    durationGroup: $('nata-clock-durations')
  } : null;
  const safeJson = key => { try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch { return null; } };
  const save = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; } };
  const id = () => (globalThis.crypto && crypto.randomUUID) ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const clampMinutes = (val, options, fallback) => options.includes(Number(val)) ? Number(val) : fallback;
  const initial = () => ({version:1, mode:'focus', focusMinutes:25, breakMinutes:5, phase:'idle', endAt:null, remainingMs:25*60000, totalMs:25*60000, sessionId:null, finishedAt:null});
  function read() {
    const raw = safeJson(TIMER_KEY);
    if (!raw || raw.version !== 1) return initial();
    const state = {
      ...initial(),
      mode: raw.mode === 'break' ? 'break' : 'focus',
      focusMinutes: clampMinutes(raw.focusMinutes, focusChoices, 25),
      breakMinutes: clampMinutes(raw.breakMinutes, breakChoices, 5),
      phase: ['idle','running','paused','finished'].includes(raw.phase) ? raw.phase : 'idle',
      endAt: Number.isFinite(raw.endAt) ? raw.endAt : null,
      remainingMs: Number.isFinite(raw.remainingMs) ? Math.max(0,raw.remainingMs) : 0,
      totalMs: Number.isFinite(raw.totalMs) ? Math.max(1000,raw.totalMs) : 25*60000,
      sessionId: typeof raw.sessionId === 'string' ? raw.sessionId : null,
      finishedAt: Number.isFinite(raw.finishedAt) ? raw.finishedAt : null
    };
    if (state.phase === 'running' && !state.endAt) state.phase = 'paused';
    return state;
  }
  let state = read();
  let message = '';
  let ringPercent = 0;
  const currentDuration = s => (s.mode === 'break' ? s.breakMinutes : s.focusMinutes) * 60000;
  function remaining(s) { return s.phase === 'running' ? Math.max(0, s.endAt - Date.now()) : s.remainingMs; }
  function formatted(ms) {
    const seconds = Math.max(0, Math.ceil(ms/1000));
    return `${String(Math.floor(seconds/60)).padStart(2,'0')}:${String(seconds%60).padStart(2,'0')}`;
  }
  async function grantPoint(sessionId) {
    if (!sessionId) return;
    const award = () => {
      // Keep a bounded history to deduplicate a session when tabs reopen.
      const old = safeJson(REWARD_KEY);
      const ledger = old && old.version === 1 ? old : {version:1,totalEarned:0,balance:0,completedSessions:0,awardedSessionIds:[],lastCompletedAt:null};
      if (!Array.isArray(ledger.awardedSessionIds)) ledger.awardedSessionIds = [];
      if (ledger.awardedSessionIds.includes(sessionId)) return;
      ledger.totalEarned = Math.max(0,Number(ledger.totalEarned)||0) + 1;
      ledger.balance = Math.max(0,Number(ledger.balance)||0) + 1;
      ledger.completedSessions = Math.max(0,Number(ledger.completedSessions)||0) + 1;
      ledger.awardedSessionIds = [...ledger.awardedSessionIds.slice(-999),sessionId];
      ledger.lastCompletedAt = new Date().toISOString();
      save(REWARD_KEY,ledger);
    };
    // Chromium's Web Locks serialize localStorage awards across open tabs.
    // In other browsers the session-ID ledger still prevents ordinary replays.
    try {
      if (navigator.locks?.request) { await navigator.locks.request('nocturn-nata-points-v1',award); return; }
    } catch (_) { /* Unsupported lock API / unavailable context */ }
    award();
  }
  let completing = false;
  async function reconcile() {
    if (completing) return;
    const latest = read();
    if (latest.phase !== 'running' || !latest.endAt || latest.endAt > Date.now()) {
      // An update in another tab wins over stale in-memory UI.
      state = latest;
      return;
    }
    completing = true;
    try {
      const finishedSession = latest.sessionId;
      latest.phase = 'finished'; latest.endAt = null; latest.remainingMs = 0; latest.finishedAt = Date.now();
      if (latest.mode === 'focus') await grantPoint(finishedSession);
      save(TIMER_KEY,latest); state = latest;
      message = latest.mode === 'focus' ? '집중이 끝났어. 여기까지 읽었으면 잠깐 쉬어도 괜찮겠지.' : '휴식이 끝났어. 다시 시작할 준비가 됐을까?';
      if (ui && ui.toggle && ui.panel?.hidden) ui.toggle.classList.add('nata-has-finished');
    } finally { completing = false; }
  }
  function persist() { save(TIMER_KEY,state); render(); }
  function changeMode(mode) {
    if (state.phase === 'running' || state.phase === 'paused' || !['focus','break'].includes(mode)) return;
    state = {...state,mode,phase:'idle',sessionId:null,endAt:null,finishedAt:null,remainingMs: (mode==='focus'?state.focusMinutes:state.breakMinutes)*60000,totalMs:(mode==='focus'?state.focusMinutes:state.breakMinutes)*60000};
    message = '';persist();
  }
  function changeDuration(minutes) {
    if (state.phase === 'running' || state.phase === 'paused') return;
    const choices = state.mode === 'focus' ? focusChoices : breakChoices;
    if (!choices.includes(minutes)) return;
    if (state.mode === 'focus') state.focusMinutes = minutes; else state.breakMinutes = minutes;
    state.phase='idle';state.sessionId=null;state.endAt=null;state.finishedAt=null;state.remainingMs=minutes*60000;state.totalMs=minutes*60000;
    message='';persist();
  }
  function start() {
    if (state.phase === 'running') return;
    if (state.phase === 'paused') {
      state.endAt=Date.now()+Math.max(1000,state.remainingMs);
    } else {
      state.sessionId=id(); state.totalMs=currentDuration(state);
      state.remainingMs=state.totalMs;state.endAt=Date.now()+state.totalMs;
    }
    state.phase='running';state.finishedAt=null;message='';persist();
  }
  function pause() {
    if (state.phase !== 'running') return;
    if (remaining(state) <= 0) { void reconcile().then(render); return; }
    state.remainingMs=remaining(state);state.endAt=null;state.phase='paused';persist();
  }
  function reset() {
    state.phase='idle';state.sessionId=null;state.endAt=null;state.finishedAt=null;
    state.totalMs=currentDuration(state);state.remainingMs=state.totalMs;message='';persist();
  }
  function render() {
    if (!ui?.toggle) return;
    const rem=remaining(state), total=Math.max(1,state.totalMs);
    ringPercent = state.phase==='idle' ? 0 : Math.max(0,Math.min(100,(1-rem/total)*100));
    ui.toggle.style.setProperty('--nata-progress',`${ringPercent}%`);
    ui.toggle.classList.toggle('nata-is-running',state.phase==='running');
    ui.toggle.title = state.phase==='running' ? `Nata의 시계 · ${formatted(rem)} 남음` : 'Nata의 시계';
    if (ui.panel?.hidden) return;
    ui.display.textContent=formatted(rem);
    const type = state.mode==='focus' ? '집중' : '휴식';
    ui.caption.textContent=state.phase==='running' ? `${type} 중` : state.phase==='paused' ? `${type} · 일시정지` : state.phase==='finished' ? `${type} 완료` : `${type} 준비`;
    ui.message.textContent=message || (state.phase==='finished' ? (state.mode==='focus'?'집중 완료. 다음 시간은 직접 시작하면 돼.':'휴식 완료. 다음 시간은 직접 시작하면 돼.') : '시간이 끝나도 자동으로 다음 단계가 시작되지는 않아.');
    const locked = state.phase==='running' || state.phase==='paused';
    for(const b of ui.modeButtons){b.classList.toggle('is-active',b.dataset.nataMode===state.mode);b.setAttribute('aria-pressed',String(b.dataset.nataMode===state.mode));b.disabled=locked;}
    const chosen=state.mode==='focus' ? state.focusMinutes : state.breakMinutes;
    for(const b of ui.durationButtons){const active=Number(b.dataset.nataMinutes)===chosen;b.hidden=!(state.mode==='focus'?focusChoices:breakChoices).includes(Number(b.dataset.nataMinutes));b.classList.toggle('is-active',active);b.setAttribute('aria-pressed',String(active));b.disabled=locked;}
    ui.start.hidden=state.phase==='running';ui.start.textContent=state.phase==='paused'?'계속':state.phase==='finished'?'다시 시작':'시작';
    ui.pause.hidden=state.phase!=='running';
    ui.reset.disabled=state.phase==='idle';
  }
  function initUi() {
    if (!ui?.toggle || !ui.panel) return;
    const open = () => {ui.panel.hidden=false;ui.toggle.setAttribute('aria-expanded','true');ui.toggle.classList.remove('nata-has-finished');render();ui.close.focus();};
    const close = () => {ui.panel.hidden=true;ui.toggle.setAttribute('aria-expanded','false');ui.toggle.focus();};
    ui.toggle.addEventListener('click',()=>ui.panel.hidden?open():close());
    ui.close.addEventListener('click',close);
    ui.modeButtons.forEach(b=>b.addEventListener('click',()=>changeMode(b.dataset.nataMode)));
    ui.durationButtons.forEach(b=>b.addEventListener('click',()=>changeDuration(Number(b.dataset.nataMinutes))));
    ui.start.addEventListener('click',start);ui.pause.addEventListener('click',pause);ui.reset.addEventListener('click',reset);
    document.addEventListener('keydown',e=>{if(e.key==='Escape' && !ui.panel.hidden){e.stopPropagation();close();}});
    document.addEventListener('pointerdown',e=>{if(!ui.panel.hidden && !ui.panel.contains(e.target) && !ui.toggle.contains(e.target))close();});
    render();
  }
  initUi();
  window.addEventListener('storage',e=>{if(e.key===TIMER_KEY || e.key===REWARD_KEY){state=read();render();}});
  window.addEventListener('pageshow',()=>{void reconcile().then(render);});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)void reconcile().then(render);});
  // No per-second writes. The deadline is persisted only on user action / completion.
  setInterval(()=>{if(state.phase==='running' && remaining(state)<=0){void reconcile().then(render);}else{render();}},250);
  void reconcile().then(render);
})();
