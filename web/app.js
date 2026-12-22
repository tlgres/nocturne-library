(() => {
  'use strict';
  const Core = globalThis.NocturneCore;
  if (!Core) throw new Error('NocturneCore is not loaded.');

  const $ = id => document.getElementById(id);
  const ui = {
    categoryName: $('category-name'), seriesName: $('series-name'),
    lectureIndex: $('lecture-index'), lectureTitle: $('lecture-title'), seriesDescription: $('series-description'),
    progress: $('progress'), progressLabel: $('progress-label'), blockState: $('block-state'), notice: $('notice'), reader: $('reader'),
    prevSection: $('prev-section'), nextSection: $('next-section'), sectionCount: $('section-count'),
    prevLecture: $('prev-lecture'), nextLecture: $('next-lecture'), status: $('status'),
    stage: $('character-stage'), stageStatus: $('stage-status'), quizMessage: $('quiz-message'),
    castMessage: $('cast-message'),
    muteLayer: $('char-mute'), edLayer: $('char-ed'), muteCanvas: $('char-mute-canvas'), edCanvas: $('char-ed-canvas'),
    libraryNavToggle:$('library-navigator-toggle'), libraryNav:$('library-navigator'), libraryNavClose:$('library-navigator-close'), libraryNavBackdrop:$('library-navigator-backdrop'), libraryNavTree:$('library-navigator-tree'),
    searchToggle: $('study-search-toggle'), tocToggle:$('lecture-toc-toggle'), bookmarkToggle:$('bookmark-toggle'), noteToggle:$('lecture-note-toggle'), companionToggle: $('companion-toggle'), settingsToggle: $('reader-settings-toggle'), settingsPanel: $('reader-settings'),
    fontSelect: $('reader-font-select'), customFontWrap: $('reader-custom-font-wrap'), customFont: $('reader-custom-font'), fontSize: $('reader-font-size'), fontSizeValue: $('reader-font-size-value'),
    lineHeight: $('reader-line-height'), lineHeightValue: $('reader-line-height-value'), alignSelect: $('reader-align-select'), widthSelect: $('reader-width-select'), wordWrap: $('reader-word-wrap'), paragraphSelect: $('reader-paragraph-select'), linkMode: $('reader-link-mode'), themeMode:$('reader-theme-mode'), windowMode:$('reader-window-mode'), characterMode: $('reader-character-mode'), castMode: $('reader-cast-mode'), characterAudio: $('reader-character-audio'), bgmMode: $('reader-bgm-mode'), bgmVolume: $('reader-bgm-volume'), bgmVolumeValue: $('reader-bgm-volume-value'), settingsReset: $('reader-settings-reset'),
    messageDock:$('message-dock'), messageDockStatus:$('message-dock-status'), messageDockToggle:$('message-dock-toggle'), messageDockBody:$('message-dock-body'), messageQuiz:$('message-quiz'), messageCast:$('message-cast'),
    stageViewTabs:$('stage-view-tabs'), stageViewCompanions:$('stage-view-companions'), stageViewVideo:$('stage-view-video'), videoPanel:$('stage-video-panel'), videoFrame:$('stage-video-frame'), videoOpen:$('stage-video-open'),
    searchDialog:$('study-search-dialog'), searchClose:$('study-search-close'), searchInput:$('study-search-input'), searchScope:$('study-search-scope'), searchSummary:$('study-search-summary'), searchResults:$('study-search-results'), searchPager:$('study-search-pager'),
    lightbox:$('media-lightbox'), lightboxClose:$('media-lightbox-close'), lightboxImage:$('media-lightbox-image'), lightboxCaption:$('media-lightbox-caption'),
    tocDialog:$('lecture-toc-dialog'), tocClose:$('lecture-toc-close'), tocList:$('lecture-toc-list'),
    bookmarkDialog:$('bookmark-dialog'), bookmarkClose:$('bookmark-close'), bookmarkCurrent:$('bookmark-current'), bookmarkList:$('bookmark-list'),
    notePanel:$('lecture-note-panel'), noteClose:$('lecture-note-close'), noteText:$('lecture-note-text'), noteCopy:$('lecture-note-copy'), noteClear:$('lecture-note-clear'),
    windowConstellation:$('window-constellation'), studyGrid:$('study-grid'),
    lectureTransition:$('lecture-transition'), lectureTransitionConstellation:$('lecture-transition-constellation'), lectureTransitionKicker:$('lecture-transition-kicker'), lectureTransitionTitle:$('lecture-transition-title')
  };

  const READER_TYPES = new Set(['normal','fast','focus','stop','side','dialogue']);
  const PREF_KEY = 'nocturne:webprefs:v1';
  const DIALOGUE_MODE_KEY = 'nocturne:dialogue-mode:v1';
  const DEFAULT_PREFS = { font:'sans', customFont:'', fontSize:16, lineHeight:1.80, align:'left', readerWidth:'default', wordWrap:'word', paragraphSpacing:'default', theme:'nocturn', windowMode:'night', interactionMode:'messages', characterMode:'off', characterAudio:false, showLinks:true, bgmEnabled:false, bgmVolume:0.18 };
  const state = {
    categories: [], catalog: [], seriesList: [], seriesPath: '', meta: null, lectureIndex: 0,
    doc: null, slides: [], sectionIndex: 0, interaction: new Map(), animators: {}, stageMotion: {MUTE:'normal', ED:'normal'},
    prefs: {...DEFAULT_PREFS}, dialogueSideMap: new Map(), reopenedCompleted:false, currentSource:'', searchCache:new Map(), searchState:{results:[],page:0,query:'',scope:'lecture'},
    stageView:'companions', lectureVideo:null, videoEmbedUrl:'', messageDockCollapsed:false, noteSaveTimer:null, messagePortraits:{}, hasOpenedLecture:false, bgm:null, bgmNeedsGesture:false,
    voiceIndex:{transition:[],cast:{ED:{},MUTE:{}}}, voiceAudio:null, lastVoiceByBucket:new Map(), lastCastVoiceEvent:''
  };

  function loadPrefs() {
    try {
      const saved = JSON.parse(localStorage.getItem(PREF_KEY) || '{}');
      state.prefs = {...DEFAULT_PREFS, ...saved};
      if (!saved.interactionMode && saved.companions === false) state.prefs.interactionMode = 'quiet';
      else if (!saved.interactionMode && saved.companions === true) state.prefs.interactionMode = 'companions';
      // v0.24.3: existing users keep their preferred CAST mode, but character visuals/audio
      // are opt-in unless they explicitly saved the new preferences.
      if (!['off','thumbnail','visual'].includes(saved.characterMode)) state.prefs.characterMode = 'off';
      if (typeof saved.characterAudio !== 'boolean') state.prefs.characterAudio = false;
      if (!['nocturn','ivory','slate'].includes(saved.theme)) state.prefs.theme = globalThis.NocturneTheme?.get?.() || 'nocturn';
      if (!['night','day'].includes(saved.windowMode)) state.prefs.windowMode = 'night';
    } catch { state.prefs = {...DEFAULT_PREFS}; }
  }
  function savePrefs() { localStorage.setItem(PREF_KEY, JSON.stringify(state.prefs)); }
  function effectiveInteractionMode() {
    const preferred = ['companions','messages','quiet'].includes(state.prefs.interactionMode) ? state.prefs.interactionMode : 'messages';
    return preferred === 'companions' && state.prefs.characterMode !== 'visual' ? 'messages' : preferred;
  }
  function characterMode() { return ['off','thumbnail','visual'].includes(state.prefs.characterMode) ? state.prefs.characterMode : 'off'; }
  function characterAudioEnabled() { return state.prefs.characterAudio === true; }
  function applyPrefs() {
    const fontStacks = {
      sans: 'Pretendard, "Noto Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", Arial, sans-serif',
      gothic: '"Noto Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", Dotum, sans-serif',
      serif: 'Georgia, "Times New Roman", "Noto Serif KR", Batang, serif',
      myeongjo: '"Noto Serif KR", "Nanum Myeongjo", Batang, "Times New Roman", serif',
      system: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif'
    };
    const cleanCustomFont = String(state.prefs.customFont || '').replace(/[{};]/g, '').trim();
    const font = state.prefs.font === 'custom' && cleanCustomFont ? cleanCustomFont : (fontStacks[state.prefs.font] || fontStacks.sans);
    const widths = {narrow:'680px', default:'780px', wide:'880px', xwide:'1000px'};
    const paragraphGaps = {compact:'.72em', default:'1.05em', wide:'1.45em'};
    const align = state.prefs.align === 'justify' ? 'justify' : 'left';
    document.documentElement.style.setProperty('--reader-font', font);
    document.documentElement.style.setProperty('--reader-size', `${state.prefs.fontSize}px`);
    document.documentElement.style.setProperty('--reader-leading', String(state.prefs.lineHeight));
    document.documentElement.style.setProperty('--reader-align', align);
    document.documentElement.style.setProperty('--reader-width', widths[state.prefs.readerWidth] || widths.default);
    document.documentElement.style.setProperty('--reader-word-break', state.prefs.wordWrap === 'char' ? 'normal' : 'keep-all');
    document.documentElement.style.setProperty('--reader-paragraph-gap', paragraphGaps[state.prefs.paragraphSpacing] || paragraphGaps.default);
    state.prefs.theme = ['nocturn','ivory','slate'].includes(state.prefs.theme) ? state.prefs.theme : 'nocturn';
    state.prefs.windowMode = state.prefs.windowMode === 'day' ? 'day' : 'night';
    if (globalThis.NocturneTheme?.set) globalThis.NocturneTheme.set(state.prefs.theme);
    else document.documentElement.dataset.theme = state.prefs.theme;
    document.body.classList.toggle('window-day', state.prefs.windowMode === 'day');
    document.body.classList.toggle('window-night', state.prefs.windowMode !== 'day');
    const preferredInteractionMode = ['companions','messages','quiet'].includes(state.prefs.interactionMode) ? state.prefs.interactionMode : 'messages';
    state.prefs.interactionMode = preferredInteractionMode;
    state.prefs.characterMode = characterMode();
    const interactionMode = effectiveInteractionMode();
    document.body.dataset.characterMode = state.prefs.characterMode;
    document.body.classList.toggle('character-off', state.prefs.characterMode === 'off');
    document.body.classList.toggle('character-thumbnail', state.prefs.characterMode === 'thumbnail');
    document.body.classList.toggle('character-visual', state.prefs.characterMode === 'visual');
    document.body.classList.toggle('companions-off', interactionMode !== 'companions');
    document.body.classList.toggle('messages-mode', interactionMode === 'messages');
    document.body.classList.toggle('quiet-mode', interactionMode === 'quiet');
    if (ui.fontSelect) ui.fontSelect.value = state.prefs.font;
    if (ui.customFont) ui.customFont.value = state.prefs.customFont || '';
    if (ui.customFontWrap) ui.customFontWrap.hidden = state.prefs.font !== 'custom';
    if (ui.fontSize) ui.fontSize.value = String(state.prefs.fontSize);
    if (ui.fontSizeValue) ui.fontSizeValue.value = `${state.prefs.fontSize}px`;
    if (ui.lineHeight) ui.lineHeight.value = String(state.prefs.lineHeight);
    if (ui.lineHeightValue) ui.lineHeightValue.value = Number(state.prefs.lineHeight).toFixed(2);
    if (ui.alignSelect) ui.alignSelect.value = state.prefs.align || 'left';
    if (ui.widthSelect) ui.widthSelect.value = state.prefs.readerWidth || 'default';
    if (ui.wordWrap) ui.wordWrap.value = state.prefs.wordWrap === 'char' ? 'char' : 'word';
    if (ui.paragraphSelect) ui.paragraphSelect.value = state.prefs.paragraphSpacing || 'default';
    if (ui.linkMode) ui.linkMode.value = state.prefs.showLinks === false ? 'text' : 'show';
    if (ui.themeMode) ui.themeMode.value = state.prefs.theme;
    if (ui.windowMode) ui.windowMode.value = state.prefs.windowMode;
    if (ui.characterMode) ui.characterMode.value = state.prefs.characterMode;
    if (ui.characterAudio) ui.characterAudio.value = characterAudioEnabled() ? 'on' : 'off';
    if (ui.castMode) {
      ui.castMode.value = interactionMode;
      const companionsOption = ui.castMode.querySelector('option[value="companions"]');
      if (companionsOption) companionsOption.disabled = state.prefs.characterMode !== 'visual';
      ui.castMode.title = state.prefs.characterMode === 'visual' ? 'CAST 표시 방식' : 'Companions는 Characters · Visual에서 사용할 수 있습니다.';
    }
    syncSegmentedControls();
    if (ui.bgmMode) ui.bgmMode.value = state.prefs.bgmEnabled ? 'on' : 'off';
    if (ui.bgmVolume) ui.bgmVolume.value = String(Math.round(Math.max(0, Math.min(1, Number(state.prefs.bgmVolume ?? .18))) * 100));
    if (ui.bgmVolumeValue) ui.bgmVolumeValue.value = `${Math.round(Math.max(0, Math.min(1, Number(state.prefs.bgmVolume ?? .18))) * 100)}%`;
    syncSegmentedControls();
    syncBgm();
    if (ui.companionToggle) {
      const icons = {companions:'💬', messages:'✉️', quiet:'⏩'};
      const titles = {companions:'Companions · 캐릭터 + CAST/QUIZ', messages:'Messages · CAST/QUIZ 메시지', quiet:'Quiet · 상호작용 숨기기'};
      ui.companionToggle.setAttribute('aria-pressed', interactionMode === 'quiet' ? 'false' : 'true');
      ui.companionToggle.classList.toggle('active', interactionMode !== 'quiet');
      ui.companionToggle.textContent = icons[interactionMode];
      ui.companionToggle.setAttribute('aria-label', titles[interactionMode]);
      ui.companionToggle.title = titles[interactionMode];
    }
  }
  function syncSegmentedControls() {
    document.querySelectorAll('[data-setting-for]').forEach(group => {
      const select = document.getElementById(group.dataset.settingFor);
      if (!select) return;
      group.querySelectorAll('button[data-value]').forEach(button => {
        const option = select.querySelector(`option[value="${CSS.escape(button.dataset.value)}"]`);
        const disabled = option?.disabled === true;
        button.disabled = disabled;
        button.classList.toggle('is-active', button.dataset.value === select.value);
        button.setAttribute('aria-pressed', button.dataset.value === select.value ? 'true' : 'false');
      });
    });
  }

  // Window mode selects the soundtrack. BGM remains opt-in.
  const bgmSource = () => state.prefs.windowMode === 'day' ? 'audio/bgm2.mp3' : 'audio/bgm.mp3';
  function ensureBgm() {
    if (state.bgm) return state.bgm;
    const audio = new Audio();
    audio.loop = true;
    audio.preload = 'none';
    audio.addEventListener('error', () => {
      state.bgmNeedsGesture = false;
      console.warn('Nocturn BGM file unavailable:', audio.getAttribute('src'));
    });
    state.bgm = audio;
    return audio;
  }
  function syncBgm() {
    if (!state.prefs.bgmEnabled || (!!state.lectureVideo && state.stageView === 'video')) {
      if (state.bgm) state.bgm.pause();
      state.bgmNeedsGesture = false;
      return;
    }
    const audio = ensureBgm();
    const target = bgmSource();
    if (audio.getAttribute('src') !== target) {
      audio.pause();
      // A mode change must replace the underlying media, not only the preference.
      audio.setAttribute('src', target);
      audio.currentTime = 0;
      audio.load();
      state.bgmNeedsGesture = false;
    }
    audio.volume = Math.max(0, Math.min(1, Number(state.prefs.bgmVolume ?? .18) * (state.radioAudio ? .18 : 1)));
    const promise = audio.play();
    if (promise?.catch) promise.catch(() => { state.bgmNeedsGesture = true; });
  }
  function resumeBgmFromGesture() {
    if (!state.prefs.bgmEnabled || !state.bgmNeedsGesture || (!!state.lectureVideo && state.stageView === "video")) return;
    const audio = ensureBgm();
    audio.volume = Math.max(0, Math.min(1, Number(state.prefs.bgmVolume ?? .18) * (state.radioAudio ? .18 : 1)));
    const promise = audio.play();
    if (promise?.then) promise.then(() => { state.bgmNeedsGesture = false; }).catch(() => {});
  }

  function voicePathsForCast(speaker, emotion) {
    const who = speaker === 'MUTE' ? 'MUTE' : speaker === 'ED' ? 'ED' : '';
    if (!who) return [];
    const key = String(emotion || 'normal').toLowerCase();
    const group = state.voiceIndex?.cast?.[who] || {};
    return Array.isArray(group[key]) ? group[key] : [];
  }
  function chooseVoice(paths, bucket) {
    const list = Array.isArray(paths) ? paths.filter(Boolean) : [];
    if (!list.length) return '';
    const previous = state.lastVoiceByBucket.get(bucket) || '';
    const candidates = list.length > 1 ? list.filter(x => x !== previous) : list;
    const chosen = candidates[Math.floor(Math.random() * candidates.length)] || list[0];
    state.lastVoiceByBucket.set(bucket, chosen);
    return chosen;
  }
  function playVoicePath(path) {
    if (!path || document.hidden || state.radioAudio) return;
    try {
      if (state.voiceAudio) { state.voiceAudio.pause(); state.voiceAudio.currentTime = 0; }
      const audio = new Audio(path);
      audio.preload = 'auto';
      state.voiceAudio = audio;
      const promise = audio.play();
      if (promise?.catch) promise.catch(() => {});
    } catch (_) {}
  }
  function playRandomVoice(paths, bucket) {
    const path = chooseVoice(paths, bucket);
    if (path) playVoicePath(path);
  }
  function maybePlayCastVoice(castState) {
    if (!characterAudioEnabled()) return;
    const item = castState?.item;
    if (!item) return;
    const lecture = currentLecture();
    const emotion = String(item.expression || 'normal').toLowerCase();
    const eventKey = `${state.meta?.id || ''}:${lecture?.id || ''}:${state.sectionIndex}:${castState.index}:${item.speaker}:${emotion}`;
    if (state.lastCastVoiceEvent === eventKey) return;
    state.lastCastVoiceEvent = eventKey;
    playRandomVoice(voicePathsForCast(item.speaker, emotion), `cast:${item.speaker}:${emotion}`);
  }
  function maybePlayQuizVoice(correct) {
    if (!characterAudioEnabled() || Math.random() > 0.55) return;
    const key = correct ? 'quiz-correct' : 'quiz-wrong';
    const paths = state.voiceIndex?.events?.ED?.[key] || [];
    playRandomVoice(paths, `event:ED:${key}`);
  }

  function updatePrefs(patch) { state.prefs = {...state.prefs, ...patch}; savePrefs(); applyPrefs(); }

  loadPrefs();

  const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));

  function inlineMarkdown(text) {
    let s = esc(text);
    // Basic Markdown links. Only http/https targets are linkified; everything else stays text.
    s = s.replace(/\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/gi, (_m, label, href) => {
      return state.prefs.showLinks === false ? label : `<a class="md-link" href="${href}" target="_blank" rel="noopener noreferrer">${label}</a>`;
    });
    s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/__([^_]+)__/g, '<strong>$1</strong>');
    s = s.replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>');
    return s;
  }

  function renderMath(root) {
    if (!root || typeof globalThis.renderMathInElement !== 'function') return;
    try {
      globalThis.renderMathInElement(root, {
        delimiters: [
          {left:'\\[', right:'\\]', display:true},
          {left:'$$', right:'$$', display:true},
          {left:'\\(', right:'\\)', display:false},
        ],
        throwOnError: false,
        strict: false,
        ignoredTags: ['script','noscript','style','textarea','pre','code']
      });
    } catch (error) {
      console.warn('Math rendering failed:', error);
    }
  }

  function inlineWithCloze(text, keyPrefix) {
    const segments = Core.parseClozeSegments(String(text || ''));
    let clozeIndex = 0;
    return segments.map(seg => {
      if (seg.type === 'text') return inlineMarkdown(seg.text);
      const key = `${keyPrefix}:cloze:${clozeIndex++}`;
      const revealed = !!getInteraction(key);
      const label = revealed ? seg.answer : (seg.hint || '••••••');
      return `<button class="cloze ${revealed ? 'revealed' : ''}" type="button" data-cloze-key="${esc(key)}" data-cloze-answer="${esc(seg.answer)}" data-cloze-hint="${esc(seg.hint || '')}" aria-pressed="${revealed ? 'true' : 'false'}" title="${revealed ? '다시 가리기' : (seg.hint ? `힌트: ${esc(seg.hint)}` : '정답 보기')}">${inlineMarkdown(label)}</button>`;
    }).join('');
  }

  function safeImageSrc(raw) {
    const value = String(raw || '').trim().replace(/\\/g, '/');
    if (!value) return '';
    if (/^[a-z][a-z0-9+.-]*:/i.test(value) && !/^https?:/i.test(value)) return '';
    return resolveSeriesAsset(value);
  }

  function standaloneImageHtml(text) {
    const m = String(text || '').trim().match(/^!\[([^\]]*)\]\(([^\s)]+)(?:\s+["'][^"']*["'])?\)$/);
    if (!m) return '';
    const src = safeImageSrc(m[2]);
    if (!src) return '';
    const alt = m[1].replace(/\\\]/g, ']');
    return `<figure class="md-figure"><button type="button" class="md-image-open" data-image-src="${esc(src)}" data-image-alt="${esc(alt)}"><img class="md-image" src="${esc(src)}" alt="${esc(alt)}" loading="lazy" decoding="async"></button>${alt ? `<figcaption>${inlineMarkdown(alt)}</figcaption>` : ''}</figure>`;
  }

  function splitMarkdownTableRow(line) {
    let text = String(line || '').trim();
    if (text.startsWith('|')) text = text.slice(1);
    if (text.endsWith('|') && !text.endsWith('\\|')) text = text.slice(0, -1);
    const cells = [];
    let cell = '';
    let clozeDepth = 0;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (ch === '\\' && text[i + 1] === '|') { cell += '|'; i++; continue; }
      if (text.startsWith('[[CLOZE|', i)) {
        clozeDepth++;
        cell += '[[CLOZE|';
        i += '[[CLOZE|'.length - 1;
        continue;
      }
      if (clozeDepth > 0 && text.startsWith(']]', i)) {
        clozeDepth--;
        cell += ']]';
        i++;
        continue;
      }
      if (ch === '|' && clozeDepth === 0) { cells.push(cell.trim()); cell = ''; continue; }
      cell += ch;
    }
    cells.push(cell.trim());
    return cells;
  }

  function markdownTableHtml(text, keyPrefix) {
    const lines = String(text || '').split(/\n/).map(line => line.trim()).filter(Boolean);
    if (lines.length < 2 || !lines[0].includes('|') || !lines[1].includes('|')) return '';
    const header = splitMarkdownTableRow(lines[0]);
    const separator = splitMarkdownTableRow(lines[1]);
    if (header.length < 2 || separator.length !== header.length) return '';
    const aligns = [];
    for (const raw of separator) {
      const marker = raw.replace(/\s+/g, '');
      if (!/^:?-{3,}:?$/.test(marker)) return '';
      aligns.push(marker.startsWith(':') && marker.endsWith(':') ? 'center' : marker.endsWith(':') ? 'right' : 'left');
    }
    const bodyRows = lines.slice(2).map(splitMarkdownTableRow).filter(row => row.length > 1);
    const cellHtml = (cell, rowIndex, colIndex, tag) => {
      const value = cell ?? '';
      const rendered = inlineWithCloze(value, `${keyPrefix}:table:r${rowIndex}:c${colIndex}`);
      const align = aligns[colIndex] || 'left';
      return `<${tag} style="text-align:${align}">${rendered}</${tag}>`;
    };
    const head = `<thead><tr>${header.map((cell, i) => cellHtml(cell, 0, i, 'th')).join('')}</tr></thead>`;
    const body = bodyRows.length ? `<tbody>${bodyRows.map((row, ri) => {
      const normalized = Array.from({length: header.length}, (_, ci) => row[ci] ?? '');
      return `<tr>${normalized.map((cell, ci) => cellHtml(cell, ri + 1, ci, 'td')).join('')}</tr>`;
    }).join('')}</tbody>` : '';
    return `<div class="md-table-wrap"><table class="md-table">${head}${body}</table></div>`;
  }

  function contentHtml(raw, keyPrefix) {
    let text = String(raw || '').trim();
    let chapter = '';
    const m = text.match(/^■\s*([^\n]+)(?:\n+|$)/);
    if (m) { chapter = m[1].trim(); text = text.slice(m[0].length).trim(); }

    // Display math must be protected before paragraph splitting. Otherwise a source such as
    //   \[
    //   ...
    //   \]
    // can become three separate <p> elements, leaving KaTeX without a matching delimiter pair.
    const displayMath = [];
    const protectedText = text.replace(/\\\[[\s\S]*?\\\]|\$\$[\s\S]*?\$\$/g, match => {
      const token = `@@NOCTURNE_DISPLAY_MATH_${displayMath.length}@@`;
      displayMath.push(match);
      return `\n\n${token}\n\n`;
    });

    let paragraphIndex = 0;
    const body = protectedText
      ? protectedText.split(/\n{2,}/).filter(Boolean).map(part => {
          const trimmed = part.trim();
          const tokenMatch = trimmed.match(/^@@NOCTURNE_DISPLAY_MATH_(\d+)@@$/);
          if (tokenMatch) {
            const math = displayMath[Number(tokenMatch[1])] || '';
            return `<div class="math-display">${esc(math)}</div>`;
          }
          const image = standaloneImageHtml(trimmed);
          if (image) { paragraphIndex++; return image; }
          const table = markdownTableHtml(trimmed, `${keyPrefix}:p${paragraphIndex}`);
          if (table) { paragraphIndex++; return table; }
          return `<p>${inlineWithCloze(trimmed, `${keyPrefix}:p${paragraphIndex++}`).replace(/\n/g, '<br>')}</p>`;
        }).join('')
      : '';
    return `${chapter ? `<h2 class="chapter">${esc(chapter)}</h2>` : ''}<div class="section-body">${body}</div>`;
  }

  function buildSlides(blocks) {
    const slides = [];
    let current = null;
    for (const block of blocks) {
      if (READER_TYPES.has(block.type)) {
        current = { primary:block, extras:[] };
        slides.push(current);
        continue;
      }
      if (block.type === 'cast' || block.type === 'quiz') {
        if (!current) {
          current = { primary:{type:'normal', content:''}, extras:[] };
          slides.push(current);
        }
        current.extras.push(block);
      }
    }
    return slides;
  }


  function getInteraction(key) { return state.interaction.get(key); }
  function setInteraction(key, value) { state.interaction.set(key, value); }

  function quizHtml(block, slideIndex, extraIndex) {
    const quiz = block.quiz;
    const base = `s${slideIndex}:q${extraIndex}`;
    const result = getInteraction(`${base}:result`);
    const revealed = !!getInteraction(`${base}:revealed`);
    const why = quiz.why ? `<div class="quiz-why"><span>WHY</span>${inlineMarkdown(quiz.why)}</div>` : '';

    if (quiz.kind === 'ox') {
      const buttons = ['O','X'].map(choice => {
        const selected = result === choice;
        const correct = result && choice === quiz.answer;
        const wrong = selected && choice !== quiz.answer;
        return `<button type="button" class="quiz-choice quiz-ox ${selected ? 'selected' : ''} ${correct ? 'correct' : ''} ${wrong ? 'wrong' : ''}" data-quiz-action="answer" data-key="${base}" data-value="${choice}">${choice}</button>`;
      }).join('');
      const feedback = result ? `<div class="quiz-feedback ${result === quiz.answer ? 'correct' : 'wrong'}">${result === quiz.answer ? '정답' : `정답은 ${esc(quiz.answer)}`}</div>${why}` : '';
      return `<section class="quiz-card" data-kind="ox"><div class="quiz-question">${inlineMarkdown(quiz.question)}</div><div class="quiz-options quiz-options-ox">${buttons}</div>${feedback}</section>`;
    }

    if (quiz.kind === 'mcq') {
      const buttons = quiz.options.map(opt => {
        const selected = result === opt.key;
        const correct = result && opt.key === quiz.answer;
        const wrong = selected && opt.key !== quiz.answer;
        return `<button type="button" class="quiz-choice ${selected ? 'selected' : ''} ${correct ? 'correct' : ''} ${wrong ? 'wrong' : ''}" data-quiz-action="answer" data-key="${base}" data-value="${esc(opt.key)}"><span>${esc(opt.key)}</span>${inlineMarkdown(opt.text)}</button>`;
      }).join('');
      const feedback = result ? `<div class="quiz-feedback ${result === quiz.answer ? 'correct' : 'wrong'}">${result === quiz.answer ? '정답' : `정답은 ${esc(quiz.answer)}`}</div>${why}` : '';
      return `<section class="quiz-card" data-kind="mcq"><div class="quiz-question">${inlineMarkdown(quiz.question)}</div><div class="quiz-options">${buttons}</div>${feedback}</section>`;
    }

    const self = getInteraction(`${base}:self`);
    const answer = revealed ? `<div class="recall-answer">${inlineMarkdown(quiz.answer)}</div>${why}<div class="recall-self"><button data-quiz-action="self" data-key="${base}" data-value="known" class="${self === 'known' ? 'selected' : ''}">알았다</button><button data-quiz-action="self" data-key="${base}" data-value="maybe" class="${self === 'maybe' ? 'selected' : ''}">애매했다</button><button data-quiz-action="self" data-key="${base}" data-value="missed" class="${self === 'missed' ? 'selected' : ''}">몰랐다</button></div>` : `<button type="button" class="recall-reveal" data-quiz-action="reveal" data-key="${base}">정답 보기</button>`;
    return `<section class="quiz-card" data-kind="recall"><div class="quiz-question">${inlineMarkdown(quiz.question)}</div>${answer}</section>`;
  }

  function resolveSeriesAsset(path) {
    const value = String(path || '').trim().replace(/\\/g, '/');
    if (!value) return '';
    try {
      if (/^(?:https?:|data:|blob:)/i.test(value)) return value;
      if (value.startsWith('/')) return new URL(value, location.origin).href;
      const webBase = new URL('./', location.href);
      if (value.startsWith('content/')) return new URL(value, webBase).href;
      const seriesBase = new URL(`${state.seriesPath.replace(/\/$/, '')}/`, webBase);
      return new URL(value, seriesBase).href;
    } catch {
      return value;
    }
  }

  function dialogueProfileFor(speaker) {
    const lecture = state.meta?.lectures?.[state.lectureIndex] || {};
    const profiles = lecture.dialogueSpeakers || state.meta?.dialogueSpeakers || {};
    const direct = profiles[speaker] || profiles[String(speaker).toUpperCase()] || null;
    if (!direct) return { name:speaker, thumbnail:'', side:'' };
    if (typeof direct === 'string') return { name:direct, thumbnail:'', side:'' };
    return { name:direct.name || speaker, thumbnail:resolveSeriesAsset(direct.thumbnail || ''), side:['left','right','minor'].includes(direct.side) ? direct.side : '' };
  }

  function dialogueAvatar(speaker) {
    const profile = dialogueProfileFor(speaker);
    const glyph = String(profile.name || speaker || '?').trim().slice(0,1).toUpperCase();
    if (profile.thumbnail) return `<img class="dialogue-avatar-image" src="${esc(profile.thumbnail)}" alt="" loading="lazy"><span class="dialogue-avatar-fallback avatar-fallback-hidden">${esc(glyph)}</span>`;
    return `<span class="dialogue-avatar-fallback">${esc(glyph)}</span>`;
  }

  function bindDialogueAvatarFallbacks() {
    ui.reader?.querySelectorAll('.dialogue-avatar-image').forEach(img => {
      const fallback = img.nextElementSibling;
      const fail = () => { img.hidden = true; fallback?.classList.remove('avatar-fallback-hidden'); };
      img.addEventListener('error', fail, {once:true});
      if (img.complete && img.naturalWidth === 0) fail();
    });
  }

  function dialogueSideFor(speaker, speakers = []) {
    const id = String(speaker || '').trim();
    const upper = id.toUpperCase();
    if (upper === 'A') return 'left';
    if (upper === 'B') return 'right';
    const profile = dialogueProfileFor(id);
    if (profile.side) return profile.side;
    if (state.dialogueSideMap.has(id)) return state.dialogueSideMap.get(id);
    const known = [...state.dialogueSideMap.values()];
    const side = !known.includes('left') ? 'left' : !known.includes('right') ? 'right' : 'minor';
    state.dialogueSideMap.set(id, side);
    return side;
  }

  function dialogueEntryHtml(entry, speakers, index, flowState, transcript) {
    let visibility = '';
    let hiddenAttr = '';
    if (!transcript) {
      if (flowState.showAll || flowState.active.has(index)) visibility = 'is-flow-active';
      else if (flowState.context.has(index)) visibility = 'is-flow-context';
      else { visibility = 'is-hidden'; hiddenAttr = ' hidden'; }
    }
    if (entry.narrator) {
      const raw = String(entry.content || '');
      const isSectionTitle = /^\s*■\s*/.test(raw);
      const content = isSectionTitle ? raw.replace(/^\s*■\s*/, '') : raw;
      return `<div class="dialogue-narrator ${isSectionTitle ? 'dialogue-section-title ' : ''}${visibility}" data-dialogue-entry="${index}"${hiddenAttr}>${isSectionTitle ? '<span class="dialogue-title-mark">■</span>' : ''}${inlineMarkdown(content)}</div>`;
    }
    const side = dialogueSideFor(entry.speaker, speakers);
    const profile = dialogueProfileFor(entry.speaker);
    return `<article class="dialogue-line ${side} ${visibility}" data-dialogue-entry="${index}" data-speaker="${esc(entry.speaker)}"${hiddenAttr}>
      <div class="dialogue-avatar-wrap"><div class="dialogue-avatar">${dialogueAvatar(entry.speaker)}</div><div class="dialogue-avatar-name">${esc(profile.name)}</div></div>
      <div class="dialogue-bubble"><div class="dialogue-text">${inlineMarkdown(entry.content)}</div></div>
    </article>`;
  }

  function dialogueHtml(block, slideIndex) {
    const entries = block.dialogue?.entries || [];
    const speakers = block.dialogue?.speakers || [];
    const modeKey = `s${slideIndex}:dialogue:mode`;
    const stepKey = `s${slideIndex}:dialogue:step`;
    const mode = getInteraction(modeKey) || localStorage.getItem(DIALOGUE_MODE_KEY) || 'flow';
    const transcript = mode === 'transcript';
    const showAll = entries.length <= 4;
    const maxStep = Math.max(0, entries.length - 2);
    let step = Number(getInteraction(stepKey) ?? 0);
    if (!Number.isInteger(step) || step < 0) step = 0;
    step = Math.min(step, maxStep);
    const active = new Set(showAll ? entries.map((_,i)=>i) : [step, step + 1].filter(i => i < entries.length));
    const context = new Set(showAll ? [] : [step - 1, step + 2].filter(i => i >= 0 && i < entries.length));
    const flowState = {showAll, active, context};
    const body = entries.map((entry,i) => dialogueEntryHtml(entry, speakers, i, flowState, transcript)).join('');
    const rangeLabel = showAll ? `${entries.length} / ${entries.length}` : `${entries.length ? step+1 : 0}–${Math.min(step+2, entries.length)} / ${entries.length}`;
    const controls = `<div class="dialogue-controls">
      <div class="dialogue-mode"><button type="button" data-dialogue-action="mode" data-key="${modeKey}" data-value="flow" class="${!transcript ? 'selected' : ''}">Flow</button><button type="button" data-dialogue-action="mode" data-key="${modeKey}" data-value="transcript" class="${transcript ? 'selected' : ''}">Transcript</button></div>
      ${transcript || showAll ? '' : `<div class="dialogue-step"><button type="button" data-dialogue-action="step" data-key="${stepKey}" data-value="prev" ${step <= 0 ? 'disabled' : ''}>←</button><span>${rangeLabel}</span><button type="button" data-dialogue-action="step" data-key="${stepKey}" data-value="next" ${step >= maxStep ? 'disabled' : ''}>→</button></div>`}
    </div>`;
    return `<div class="dialogue-scene" data-dialogue-mode="${mode}"><div class="dialogue-stage">${body || '<div class="dialogue-empty">Dialogue is empty.</div>'}</div>${controls}</div>`;
  }

  function initCharacters() {
    const Animator = globalThis.NocturneWeb?.CharacterAnimator;
    if (!Animator || !ui.muteCanvas || !ui.edCanvas) return;
    state.animators.MUTE = new Animator(ui.muteCanvas, 'MUTE');
    state.animators.ED = new Animator(ui.edCanvas, 'ED');
  }

  function quizReactionFor(slide) {
    const current = currentQuizFor(slide);
    if (!current.item) return null;
    const quiz = current.item.block;
    const quizIndex = current.item.extraIndex;
    const base = `s${state.sectionIndex}:q${quizIndex}`;
    if (quiz.quiz.kind === 'recall') {
      const self = getInteraction(`${base}:self`);
      const revealed = !!getInteraction(`${base}:revealed`);
      if (self === 'known') return {active:'ED', MUTE:'normal', ED:'smug'};
      if (self === 'maybe') return {active:'ED', MUTE:'normal', ED:'skeptical'};
      if (self === 'missed') return {active:'ED', MUTE:'normal', ED:'surprised'};
      if (revealed) return {active:'ED', MUTE:'normal', ED:'ask'};
      return {active:'ED', MUTE:'normal', ED:'curious'};
    }
    const result = getInteraction(`${base}:result`);
    if (!result) return {active:'ED', MUTE:'normal', ED:'curious'};
    return result === quiz.quiz.answer
      ? {active:'ED', MUTE:'normal', ED:'smug'}
      : {active:'ED', MUTE:'normal', ED:'surprised'};
  }

  function castItemsFor(slide) {
    return slide.extras.filter(x => x.type === 'cast' && (x.speaker === 'MUTE' || x.speaker === 'ED'));
  }

  function currentCastFor(slide) {
    const items = castItemsFor(slide);
    if (!items.length) return {items, index:-1, item:null, key:`s${state.sectionIndex}:cast:step`};
    const key = `s${state.sectionIndex}:cast:step`;
    let index = Number(getInteraction(key) ?? -1);
    if (!Number.isInteger(index)) index = -1;
    index = Math.max(-1, Math.min(index, items.length - 1));
    return {items, index, item:index >= 0 ? items[index] : null, key};
  }

  function stageMotionFor(slide) {
    if (effectiveInteractionMode() !== 'companions') return {active:'', MUTE:'normal', ED:'normal'};
    const castState = currentCastFor(slide);
    const cast = castState.item;
    if (cast) {
      const active = cast.speaker;
      return {active, MUTE: active === 'MUTE' ? (cast.expression || 'normal') : 'normal', ED: active === 'ED' ? (cast.expression || 'normal') : 'normal'};
    }
    const quiz = quizReactionFor(slide);
    if (quiz) return quiz;
    return {active:'', MUTE:'normal', ED:'normal'};
  }

  function messageAvatarHtml(speaker, label='') {
    const id = speaker === 'MUTE' ? 'MUTE' : 'ED';
    const name = label || (id === 'MUTE' ? '뮤트' : '이드');
    const initial = id === 'MUTE' ? 'M' : 'E';
    if (characterMode() === 'off') {
      return `<span class="message-avatar message-avatar-initial" data-message-speaker="${id}" aria-label="${esc(name)}"><span class="message-avatar-letter">${initial}</span><span class="message-avatar-name">${esc(name)}</span></span>`;
    }
    const folder = id === 'MUTE' ? 'Mute' : 'Ed';
    const fallback = `characters/${folder}/message.svg`;
    const optional = `characters/${folder}/message.webp`;
    return `<span class="message-avatar" data-message-speaker="${id}"><img src="${fallback}" data-portrait-webp="${optional}" alt="${esc(name)}"><span class="message-avatar-name">${esc(name)}</span></span>`;
  }

  function hydrateMessagePortraits(root) {
    if (!root) return;
    root.querySelectorAll('img[data-portrait-webp]').forEach(img => {
      const src = img.dataset.portraitWebp;
      if (!src || img.dataset.portraitChecked === '1') return;
      img.dataset.portraitChecked = '1';
      const cached = state.messagePortraits[src];
      if (cached === true) { img.src = src; return; }
      if (cached === false) return;
      const probe = new Image();
      probe.onload = () => { state.messagePortraits[src] = true; if (img.isConnected) img.src = src; };
      probe.onerror = () => { state.messagePortraits[src] = false; };
      probe.src = src;
    });
  }

  function messageCastSequenceHtml(slide) {
    const current = currentCastFor(slide);
    if (!current.item) return '';
    const start = Math.max(0, current.index - 1);
    const hiddenCount = start;
    const messages = current.items.slice(start, current.index + 1).map((item, offset) => {
      const absoluteIndex = start + offset;
      const label = item.speaker === 'MUTE' ? '뮤트' : '이드';
      return `<div class="message-chat-row ${item.speaker === 'MUTE' ? 'from-mute' : 'from-ed'}" data-speaker="${esc(item.speaker)}" data-message-index="${absoluteIndex}">${messageAvatarHtml(item.speaker, label)}<div class="message-chat-bubble"><div class="message-chat-name">${esc(label)}</div><div class="message-chat-text">${inlineMarkdown(item.content)}</div></div></div>`;
    }).join('');
    const prevDisabled = current.index <= 0 ? 'disabled' : '';
    const nextDisabled = current.index >= current.items.length - 1 ? 'disabled' : '';
    const controls = current.items.length > 1 ? `<div class="message-chat-controls"><button type="button" data-cast-action="step" data-key="${current.key}" data-value="prev" ${prevDisabled}>←</button><span>${current.index + 1} / ${current.items.length}</span><button type="button" data-cast-action="step" data-key="${current.key}" data-value="next" ${nextDisabled}>→</button></div>` : '';
    return `<div class="message-chat">${hiddenCount ? `<div class="message-chat-older">이전 ${hiddenCount}개 메시지</div>` : ''}${messages}${controls}</div>`;
  }

  function messageQuizHtml(slide, slideIndex) {
    const quiz = quizQueueHtml(slide, slideIndex);
    if (!quiz) return '';
    return `<div class="message-quiz-shell"><div class="message-quiz-person">${messageAvatarHtml('ED','이드')}<div><small>ED</small><strong>Quick check</strong></div></div>${quiz}</div>`;
  }

  function castSequenceHtml(slide) {
    const current = currentCastFor(slide);
    if (!current.item) return '';
    const item = current.item;
    const label = item.speaker === 'MUTE' ? '뮤트' : '이드';
    const prevDisabled = current.index <= 0 ? 'disabled' : '';
    const nextDisabled = current.index >= current.items.length - 1 ? 'disabled' : '';
    const controls = current.items.length > 1 ? `<div class="cast-sequence-controls"><button type="button" data-cast-action="step" data-key="${current.key}" data-value="prev" ${prevDisabled}>←</button><span>${current.index + 1} / ${current.items.length}</span><button type="button" data-cast-action="step" data-key="${current.key}" data-value="next" ${nextDisabled}>→</button></div>` : '';
    return `<div class="cast-bubble cast-bubble-full" data-speaker="${esc(item.speaker)}"><div class="cast-bubble-head"><span class="cast-bubble-speaker">${esc(label)}</span>${controls}</div><div class="cast-bubble-line">${inlineMarkdown(item.content)}</div></div>`;
  }

  function quizItemsFor(slide) {
    return (slide?.extras || []).map((block, extraIndex) => ({block, extraIndex})).filter(x => x.block.type === 'quiz');
  }

  function currentQuizFor(slide) {
    const items = quizItemsFor(slide);
    const key = `s${state.sectionIndex}:quiz:step`;
    let index = Number(getInteraction(key) ?? 0);
    if (!Number.isInteger(index)) index = 0;
    index = Math.max(0, Math.min(index, Math.max(0, items.length - 1)));
    return {items, index, item:items[index] || null, key};
  }

  function quizQueueHtml(slide, slideIndex) {
    const current = currentQuizFor(slide);
    if (!current.item) return '';
    const card = quizHtml(current.item.block, slideIndex, current.item.extraIndex);
    if (current.items.length <= 1) return card;
    const controls = `<div class="quiz-sequence-controls"><button type="button" data-quiz-nav="prev" data-key="${current.key}" ${current.index <= 0 ? 'disabled' : ''}>←</button><span>문제 ${current.index + 1} / ${current.items.length}</span><button type="button" data-quiz-nav="next" data-key="${current.key}" ${current.index >= current.items.length - 1 ? 'disabled' : ''}>→</button></div>`;
    return `<div class="quiz-sequence" data-quiz-count="${current.items.length}" data-quiz-index="${current.index}">${card}${controls}</div>`;
  }

  function parseYoutubeVideo(raw) {
    const value = String(raw || '').trim();
    if (!value) return null;
    try {
      const url = new URL(value);
      const host = url.hostname.toLowerCase().replace(/^www\./,'');
      let id = '';
      if (host === 'youtu.be') id = url.pathname.split('/').filter(Boolean)[0] || '';
      else if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'music.youtube.com' || host === 'youtube-nocookie.com') {
        if (url.pathname === '/watch') id = url.searchParams.get('v') || '';
        else {
          const parts = url.pathname.split('/').filter(Boolean);
          if (['embed','shorts','live'].includes(parts[0])) id = parts[1] || '';
        }
      }
      if (!/^[A-Za-z0-9_-]{6,20}$/.test(id)) return null;
      let start = url.searchParams.get('start') || url.searchParams.get('t') || '';
      if (/^\d+$/.test(start)) start = Number(start);
      else if (start) {
        const m = String(start).match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/i);
        start = m ? (Number(m[1]||0)*3600 + Number(m[2]||0)*60 + Number(m[3]||0)) : 0;
      } else start = 0;
      const embed = new URL(`https://www.youtube-nocookie.com/embed/${id}`);
      embed.searchParams.set('rel','0');
      embed.searchParams.set('enablejsapi','1');
      if (start > 0) embed.searchParams.set('start', String(start));
      return { id, url:value, embed:embed.toString() };
    } catch { return null; }
  }

  function lectureVideoForCurrent() {
    const lecture = state.meta?.lectures?.[state.lectureIndex];
    const video = lecture?.video;
    if (!video) return null;
    if (typeof video === 'string') return parseYoutubeVideo(video);
    if (video.type && video.type !== 'youtube') return null;
    return parseYoutubeVideo(video.url || '');
  }

  function syncStageView() {
    const hasVideo = !!state.lectureVideo;
    const canCompanions = characterMode() === 'visual';
    if (!hasVideo) state.stageView = 'companions';
    else if (!canCompanions) state.stageView = 'video';
    if (ui.stageViewTabs) ui.stageViewTabs.hidden = !hasVideo;
    if (ui.stageViewCompanions) {
      ui.stageViewCompanions.hidden = !canCompanions;
      ui.stageViewCompanions.disabled = !canCompanions;
      ui.stageViewCompanions.classList.toggle('selected', canCompanions && state.stageView === 'companions');
    }
    if (ui.stageViewVideo) ui.stageViewVideo.classList.toggle('selected', state.stageView === 'video');
    if (ui.videoPanel) ui.videoPanel.hidden = !(hasVideo && state.stageView === 'video');
    document.body.classList.toggle('video-stage-active', hasVideo && state.stageView === 'video');
    if (ui.stage) ui.stage.classList.toggle('video-view', hasVideo && state.stageView === 'video');
  }

  function configureLectureVideo() {
    state.lectureVideo = lectureVideoForCurrent();
    state.videoEmbedUrl = state.lectureVideo?.embed || '';
    state.stageView = state.lectureVideo ? 'video' : 'companions';
    if (ui.videoFrame) {
      if (state.videoEmbedUrl) {
        if (ui.videoFrame.src !== state.videoEmbedUrl) ui.videoFrame.src = state.videoEmbedUrl;
      } else {
        ui.videoFrame.removeAttribute('src');
      }
    }
    if (ui.videoOpen) {
      ui.videoOpen.href = state.lectureVideo?.url || '#';
      ui.videoOpen.hidden = !state.lectureVideo;
    }
    syncStageView();
    syncBgm();
  }

  function pauseLectureVideo() {
    try { ui.videoFrame?.contentWindow?.postMessage(JSON.stringify({event:'command',func:'pauseVideo',args:[]}), '*'); } catch (_) {}
  }

  function setStageView(view) {
    if (view === 'video' && !state.lectureVideo) return;
    if (view !== 'video' && characterMode() !== 'visual') { syncStageView(); return; }
    const next = view === 'video' ? 'video' : 'companions';
    if (state.stageView === 'video' && next !== 'video') pauseLectureVideo();
    state.stageView = next;
    if (next === "video") window.NocturnRadio?.navigation(false);
    if (next === 'companions' && characterMode() === 'visual' && state.prefs.interactionMode !== 'companions') {
      state.prefs.interactionMode = 'companions'; savePrefs(); applyPrefs();
    }
    syncStageView();
    syncBgm();
    renderStage(state.slides[state.sectionIndex]);
    bindStageEvents();
  }

  function syncMessageDockCollapse() {
    if (!ui.messageDock) return;
    ui.messageDock.classList.toggle('is-collapsed', !!state.messageDockCollapsed);
    if (ui.messageDockBody) ui.messageDockBody.hidden = !!state.messageDockCollapsed;
    if (ui.messageDockToggle) {
      ui.messageDockToggle.textContent = state.messageDockCollapsed ? '+' : '−';
      ui.messageDockToggle.setAttribute('aria-expanded', state.messageDockCollapsed ? 'false' : 'true');
      ui.messageDockToggle.setAttribute('aria-label', state.messageDockCollapsed ? '메시지 펼치기' : '메시지 접기');
      ui.messageDockToggle.title = state.messageDockCollapsed ? '메시지 펼치기' : '메시지 접기';
    }
  }

  function setMessageDockVisible(visible) {
    if (!ui.messageDock) return;
    ui.messageDock.hidden = !visible;
    if (visible) syncMessageDockCollapse();
  }

  function setMessageDockKind(kind) {
    if (!ui.messageDock) return;
    const next = kind === 'quiz' || kind === 'cast' ? kind : '';
    if (next) ui.messageDock.dataset.kind = next;
    else delete ui.messageDock.dataset.kind;
  }

  function clearInteractionSurfaces() {
    [ui.quizMessage,ui.castMessage,ui.messageQuiz,ui.messageCast].forEach(el => { if(el){el.innerHTML='';el.hidden=true;} });
    setMessageDockKind('');
    setMessageDockVisible(false);
  }

  function openImageLightbox(button) {
    if (!button || !ui.lightbox || !ui.lightboxImage) return;
    ui.lightboxImage.src = button.dataset.imageSrc || '';
    ui.lightboxImage.alt = button.dataset.imageAlt || '';
    if (ui.lightboxCaption) ui.lightboxCaption.textContent = button.dataset.imageAlt || '';
    ui.lightbox.showModal();
  }

  function renderStage(slide) {
    if (!ui.stage) return;
    const mode = effectiveInteractionMode();
    const primaryType = slide?.primary?.type || 'normal';
    syncStageView();
    const videoActive = !!state.lectureVideo && state.stageView === 'video';
    const extras = slide?.extras || [];
    const castState = mode === 'quiet' ? {item:null} : currentCastFor(slide);
    const castVisible = !!castState.item;
    const hasQuiz = mode !== 'quiet' && !castVisible && extras.some(x => x.type === 'quiz');
    const hasCast = mode !== 'quiet' && castVisible;
    const quizMarkup = hasQuiz ? quizQueueHtml(slide, state.sectionIndex) : '';
    const castMarkup = hasCast ? castSequenceHtml(slide) : '';
    const messageQuizMarkup = hasQuiz ? messageQuizHtml(slide, state.sectionIndex) : '';
    const messageCastMarkup = hasCast ? messageCastSequenceHtml(slide) : '';

    if (videoActive) {
      if (ui.quizMessage) { ui.quizMessage.innerHTML=''; ui.quizMessage.hidden=true; }
      if (ui.castMessage) { ui.castMessage.innerHTML=''; ui.castMessage.hidden=true; }
      if (mode === 'quiet') {
        if (ui.messageQuiz) { ui.messageQuiz.innerHTML=''; ui.messageQuiz.hidden=true; }
        if (ui.messageCast) { ui.messageCast.innerHTML=''; ui.messageCast.hidden=true; }
        setMessageDockVisible(false);
      } else {
        if (ui.messageQuiz) { ui.messageQuiz.innerHTML=messageQuizMarkup; ui.messageQuiz.hidden=!messageQuizMarkup; hydrateMessagePortraits(ui.messageQuiz); }
        if (ui.messageCast) { ui.messageCast.innerHTML=messageCastMarkup; ui.messageCast.hidden=!messageCastMarkup; hydrateMessagePortraits(ui.messageCast); }
        if (ui.messageDockStatus) ui.messageDockStatus.textContent = hasQuiz ? 'QUICK CHECK' : hasCast ? 'MESSAGE' : '';
        setMessageDockKind(hasQuiz ? 'quiz' : hasCast ? 'cast' : '');
        setMessageDockVisible(!!(messageQuizMarkup || messageCastMarkup));
      }
      ui.stage.dataset.blockType = 'video';
      if (ui.stageStatus) ui.stageStatus.textContent = 'VIDEO';
      state.animators.MUTE?.stop(); state.animators.ED?.stop();
      return;
    }

    if (mode !== 'quiet' && castVisible) maybePlayCastVoice(castState);

    if (mode === 'quiet') {
      clearInteractionSurfaces();
      state.animators.MUTE?.stop(); state.animators.ED?.stop();
      return;
    }

    if (mode === 'messages') {
      if (ui.quizMessage) { ui.quizMessage.innerHTML=''; ui.quizMessage.hidden=true; }
      if (ui.castMessage) { ui.castMessage.innerHTML=''; ui.castMessage.hidden=true; }
      if (ui.messageQuiz) { ui.messageQuiz.innerHTML=messageQuizMarkup; ui.messageQuiz.hidden=!messageQuizMarkup; hydrateMessagePortraits(ui.messageQuiz); }
      if (ui.messageCast) { ui.messageCast.innerHTML=messageCastMarkup; ui.messageCast.hidden=!messageCastMarkup; hydrateMessagePortraits(ui.messageCast); }
      if (ui.messageDockStatus) ui.messageDockStatus.textContent = hasQuiz ? 'QUICK CHECK' : hasCast ? 'MESSAGE' : '';
      setMessageDockKind(hasQuiz ? 'quiz' : hasCast ? 'cast' : '');
      setMessageDockVisible(!!(messageQuizMarkup || messageCastMarkup));
      state.animators.MUTE?.stop(); state.animators.ED?.stop();
      return;
    }

    if (ui.messageDock) ui.messageDock.hidden=true;
    setMessageDockKind('');
    if (ui.messageQuiz) {ui.messageQuiz.innerHTML='';ui.messageQuiz.hidden=true;}
    if (ui.messageCast) {ui.messageCast.innerHTML='';ui.messageCast.hidden=true;}
    ui.stage.dataset.blockType = hasQuiz ? 'quiz' : hasCast ? 'cast' : primaryType;
    ui.stage.classList.toggle('is-dialogue-observer', primaryType === 'dialogue');
    ui.stage.classList.toggle('has-quiz', hasQuiz);
    ui.stage.classList.toggle('has-cast', hasCast);
    ui.stageStatus.textContent = (hasQuiz ? 'QUIZ' : hasCast ? 'CAST' : primaryType).toUpperCase();
    if (ui.quizMessage) { ui.quizMessage.innerHTML=quizMarkup; ui.quizMessage.hidden=!quizMarkup; }
    if (ui.castMessage) { ui.castMessage.innerHTML=castMarkup; ui.castMessage.hidden=!castMarkup; }
    const motion = stageMotionFor(slide);
    ui.muteLayer.classList.toggle('is-active-speaker', motion.active === 'MUTE');
    ui.edLayer.classList.toggle('is-active-speaker', motion.active === 'ED');
    ui.muteLayer.classList.toggle('is-listener', motion.active !== 'MUTE');
    ui.edLayer.classList.toggle('is-listener', motion.active !== 'ED');
    state.stageMotion.MUTE=motion.MUTE; state.stageMotion.ED=motion.ED;
    if (!document.hidden) { state.animators.MUTE?.show(motion.MUTE,true); state.animators.ED?.show(motion.ED,true); }
  }

  function categoryFor(slug) { return state.categories.find(x => x.slug === slug); }
  function visualCategoryFor(meta) { return categoryFor(meta?.category || '') || (meta?.kind === 'diary' ? categoryFor('culture') : meta?.kind === 'journal' ? categoryFor('philosophy') : null); }
  function seriesGroup(meta) { return meta?.kind === 'diary' ? '__diary' : meta?.kind === 'journal' ? '__journal' : meta?.category || ''; }
  function groupLabel(group) { return group === '__diary' ? '유성 기록' : group === '__journal' ? '궤도 문헌실' : (categoryFor(group)?.ko || group); }
  function positionKey() { return state.meta ? `nocturne:webpos:v1:${seriesGroup(state.meta)}:${state.meta.id}:${state.meta.lectures[state.lectureIndex]?.id || state.lectureIndex}` : ''; }
  function completionKey() { return state.meta ? `nocturne:webcomplete:v1:${seriesGroup(state.meta)}:${state.meta.id}:${state.meta.lectures[state.lectureIndex]?.id || state.lectureIndex}` : ''; }
  function isLectureCompleted() { const key = completionKey(); return !!key && localStorage.getItem(key) === '1'; }
  function markLectureCompleted() { const key = completionKey(); if (key) localStorage.setItem(key, '1'); state.reopenedCompleted = false; }
  function clearLectureCompleted() { const key = completionKey(); if (key) localStorage.removeItem(key); state.reopenedCompleted = false; }
  function savePosition() { const key = positionKey(); if (key) localStorage.setItem(key, String(state.sectionIndex)); }
  function restorePosition() {
    if (isLectureCompleted()) { state.reopenedCompleted = true; return 0; }
    state.reopenedCompleted = false;
    const key = positionKey(); const raw = key ? localStorage.getItem(key) : null; const n = Number(raw);
    return Number.isInteger(n) && n >= 0 && n < state.slides.length ? n : 0;
  }

  window.NocturnRadioReader = {
    snapshot:()=>state.radioLoading || !state.meta || !state.slides.length ? null : {slide:state.slides[state.sectionIndex], index:state.sectionIndex, count:state.slides.length, title:state.doc?.title, key:state.meta.id+":"+currentLecture().id, hasNext:state.lectureIndex<state.meta.lectures.length-1, video:!!state.lectureVideo && state.stageView==="video", quiet:effectiveInteractionMode()==="quiet"},
    section:index=>goSection(index,{radio:true,preserveCompletion:true}),
    nextLecture:async()=>{await openLecture(state.lectureIndex+1,{radio:true});},
    audio:on=>{state.radioAudio=on;if(on&&state.voiceAudio)state.voiceAudio.pause();if(state.bgm)state.bgm.volume=Math.max(0,Math.min(1,Number(state.prefs.bgmVolume??.18)*(on?.18:1)));}
  };
  function currentLecture() { return state.meta?.lectures?.[state.lectureIndex] || null; }
  window.NocturnReaderContext = () => {
    const lecture=currentLecture();
    return state.meta && lecture ? {
      seriesId:state.meta.id, seriesTitle:state.meta.title||state.meta.id,
      lectureId:lecture.id, lectureTitle:state.doc?.title||lecture.title||lecture.id,
      category:state.meta.category||'culture', sectionIndex:state.sectionIndex||0
    } : null;
  };
  function lectureStorageBase(kind) {
    const lecture = currentLecture();
    return state.meta && lecture ? `nocturne:${kind}:v1:${state.meta.id}:${lecture.id}` : '';
  }
  function bookmarkKey() { return lectureStorageBase('bookmarks'); }
  function noteKey() { return lectureStorageBase('note'); }
  function chapterTitleForSlide(slide, index) {
    if (!slide) return `구간 ${index + 1}`;
    if (slide.primary?.type === 'dialogue') return `대화 · 구간 ${index + 1}`;
    const m = String(slide.primary?.content || '').match(/^\s*■\s*([^\n]+)/);
    return m ? m[1].trim() : `구간 ${index + 1}`;
  }
  function lectureChapters() {
    const out=[];
    state.slides.forEach((slide,index)=>{
      if(slide.primary?.type === 'dialogue') return;
      const m=String(slide.primary?.content||'').match(/^\s*■\s*([^\n]+)/);
      if(m) out.push({index,title:m[1].trim(),type:slide.primary.type});
    });
    return out;
  }
  function readBookmarks() {
    const key=bookmarkKey(); if(!key) return [];
    try { const value=JSON.parse(localStorage.getItem(key)||'[]'); return Array.isArray(value)?value.filter(x=>Number.isInteger(x)&&x>=0&&x<state.slides.length):[]; } catch { return []; }
  }
  function writeBookmarks(items) { const key=bookmarkKey(); if(key) localStorage.setItem(key,JSON.stringify([...new Set(items)].sort((a,b)=>a-b))); }
  function isCurrentBookmarked(){ return readBookmarks().includes(state.sectionIndex); }
  function syncBookmarkButton(){
    if(!ui.bookmarkToggle) return;
    const active=isCurrentBookmarked();
    ui.bookmarkToggle.textContent=active?'★':'☆';
    ui.bookmarkToggle.classList.toggle('bookmarked',active);
    ui.bookmarkToggle.title=active?'책갈피 · 현재 구간 저장됨':'책갈피';
  }
  function renderToc(){
    if(!ui.tocList) return;
    const chapters=lectureChapters();
    ui.tocList.innerHTML=chapters.length?chapters.map((item,i)=>`<button type="button" data-toc-section="${item.index}" class="reader-tool-row ${item.index===state.sectionIndex?'current':''}"><span>${String(i+1).padStart(2,'0')}</span><strong>${esc(item.title)}</strong><small>${item.index+1} / ${state.slides.length}</small></button>`).join(''):'<div class="reader-tool-empty">이 강의에는 ■ 소제목이 없습니다.</div>';
    ui.tocList.querySelectorAll('[data-toc-section]').forEach(btn=>btn.addEventListener('click',()=>{goSection(Number(btn.dataset.tocSection),{preserveCompletion:true});ui.tocDialog?.close();}));
  }
  function renderBookmarks(){
    if(!ui.bookmarkList||!ui.bookmarkCurrent) return;
    const items=readBookmarks(); const active=items.includes(state.sectionIndex);
    ui.bookmarkCurrent.textContent=active?'★ 현재 구간 책갈피 해제':'☆ 현재 구간 저장';
    ui.bookmarkCurrent.classList.toggle('active',active);
    ui.bookmarkList.innerHTML=items.length?items.map(index=>`<div class="bookmark-row"><button type="button" data-bookmark-section="${index}" class="reader-tool-row ${index===state.sectionIndex?'current':''}"><span>${String(index+1).padStart(2,'0')}</span><strong>${esc(chapterTitleForSlide(state.slides[index],index))}</strong><small>${index+1} / ${state.slides.length}</small></button><button type="button" class="bookmark-remove" data-bookmark-remove="${index}" title="책갈피 삭제" aria-label="책갈피 삭제">×</button></div>`).join(''):'<div class="reader-tool-empty">저장된 책갈피가 없습니다.</div>';
    ui.bookmarkList.querySelectorAll('[data-bookmark-section]').forEach(btn=>btn.addEventListener('click',()=>{goSection(Number(btn.dataset.bookmarkSection),{preserveCompletion:true});ui.bookmarkDialog?.close();}));
    ui.bookmarkList.querySelectorAll('[data-bookmark-remove]').forEach(btn=>btn.addEventListener('click',e=>{e.stopPropagation();writeBookmarks(items.filter(x=>x!==Number(btn.dataset.bookmarkRemove)));renderBookmarks();syncBookmarkButton();}));
  }
  function toggleCurrentBookmark(){
    const items=readBookmarks(); const at=items.indexOf(state.sectionIndex);
    if(at>=0) items.splice(at,1); else items.push(state.sectionIndex);
    writeBookmarks(items); renderBookmarks(); syncBookmarkButton();
  }
  function loadLectureNote(){ if(ui.noteText) ui.noteText.value=noteKey()?localStorage.getItem(noteKey())||'':''; }
  function saveLectureNote(){ const key=noteKey(); if(key&&ui.noteText) localStorage.setItem(key,ui.noteText.value); }
  function configureWindowConstellation(){
    if(!ui.windowConstellation) return;
    if(state.prefs.windowMode === 'day') { ui.windowConstellation.removeAttribute('src'); ui.windowConstellation.hidden=true; return; }
    const cat=visualCategoryFor(state.meta); const name=String(cat?.constellation||'').toLowerCase();
    if(!name){ui.windowConstellation.removeAttribute('src');ui.windowConstellation.hidden=true;return;}
    ui.windowConstellation.src=`assets/constellations/${name}.svg`;
    ui.windowConstellation.hidden=false;
  }
  function updateWindowProgress(){
    if(!ui.stage) return;
    const ratio=state.slides.length<=1?1:state.sectionIndex/(state.slides.length-1);
    ui.stage.style.setProperty('--constellation-progress',ratio.toFixed(3));
  }
  function playLectureTransition(){
    if(!ui.studyGrid) return;
    ui.studyGrid.classList.remove('lecture-enter');
    void ui.studyGrid.offsetWidth;
    ui.studyGrid.classList.add('lecture-enter');
    setTimeout(()=>ui.studyGrid?.classList.remove('lecture-enter'),620);
    if(!state.hasOpenedLecture || !ui.lectureTransition) { state.hasOpenedLecture = true; return; }
    const lecture=currentLecture();
    const group=seriesGroup(state.meta); const cat=visualCategoryFor(state.meta); const constellation=String(cat?.constellation||'').toLowerCase();
    if(ui.lectureTransitionKicker) ui.lectureTransitionKicker.textContent=`LECTURE ${String(state.lectureIndex+1).padStart(2,'0')} · ${groupLabel(group)}`;
    if(ui.lectureTransitionTitle) ui.lectureTransitionTitle.textContent=state.doc?.title||lecture?.title||state.meta?.title||'';
    if(ui.lectureTransitionConstellation){
      if(constellation){ui.lectureTransitionConstellation.src=`assets/constellations/${constellation}.svg`;ui.lectureTransitionConstellation.hidden=false;}
      else {ui.lectureTransitionConstellation.removeAttribute('src');ui.lectureTransitionConstellation.hidden=true;}
    }
    ui.lectureTransition.hidden=false; ui.lectureTransition.setAttribute('aria-hidden','false');
    ui.lectureTransition.classList.remove('is-active'); void ui.lectureTransition.offsetWidth; ui.lectureTransition.classList.add('is-active');
    if (characterAudioEnabled()) playRandomVoice(state.voiceIndex?.transition || [], 'transition');
    setTimeout(()=>{ui.lectureTransition?.classList.remove('is-active');},3000);
    setTimeout(()=>{if(ui.lectureTransition){ui.lectureTransition.hidden=true;ui.lectureTransition.setAttribute('aria-hidden','true');}},3180);
  }

  async function fetchJson(url) { const res = await fetch(url, {cache:'no-store'}); if (!res.ok) throw new Error(`${url}: ${res.status}`); return res.json(); }
  async function fetchText(url) { const res = await fetch(url, {cache:'no-store'}); if (!res.ok) throw new Error(`${url}: ${res.status}`); return res.text(); }

  function seriesIndicesForCategory(slug) {
    return state.seriesList.map((series, index) => ({series, index})).filter(x => seriesGroup(x.series.data) === slug);
  }

  function libraryGroups() {
    const groups = state.categories.map(cat => ({slug:cat.slug,label:cat.ko}));
    if (state.seriesList.some(x => seriesGroup(x.data) === '__diary')) groups.push({slug:'__diary',label:'유성 기록'});
    if (state.seriesList.some(x => seriesGroup(x.data) === '__journal')) groups.push({slug:'__journal',label:'궤도 문헌실'});
    return groups.filter(g => seriesIndicesForCategory(g.slug).length);
  }

  function closeLibraryNavigator() {
    if (!ui.libraryNav) return;
    ui.libraryNav.classList.remove('is-open');
    ui.libraryNav.hidden = true;
    ui.libraryNavToggle?.setAttribute('aria-expanded','false');
    const edge=ui.libraryNavToggle?.querySelector('span'); if(edge) edge.textContent='›';
    document.body.classList.remove('library-nav-open');
  }

  function openLibraryNavigator() {
    if (!ui.libraryNav) return;
    renderLibraryNavigator();
    ui.libraryNav.hidden = false;
    ui.libraryNavToggle?.setAttribute('aria-expanded','true');
    const edge=ui.libraryNavToggle?.querySelector('span'); if(edge) edge.textContent='‹';
    document.body.classList.add('library-nav-open');
    requestAnimationFrame(() => ui.libraryNav?.classList.add('is-open'));
  }

  function renderLibraryNavigator() {
    if (!ui.libraryNavTree) return;
    const currentSeriesIndex = state.seriesList.findIndex(x => x.data === state.meta || x.data?.id === state.meta?.id);
    const currentGroup = seriesGroup(state.meta);
    ui.libraryNavTree.innerHTML = libraryGroups().map(group => {
      const series = seriesIndicesForCategory(group.slug);
      const isCurrentGroup = group.slug === currentGroup;
      return `<details class="library-nav-group" ${isCurrentGroup?'open':''}><summary><span>${esc(group.label)}</span><small>${series.length}</small></summary><div class="library-nav-series">${series.map(({series:sx,index}) => {
        const meta=sx.data; const current=index===currentSeriesIndex;
        return `<details class="library-nav-series-item ${current?'current':''}" ${current?'open':''}><summary><span>${esc(meta.title)}</span><small>${meta.lectures?.length||0}</small></summary><div class="library-nav-lectures">${(meta.lectures||[]).map((lec,li)=>`<button type="button" data-library-series="${index}" data-library-lecture="${li}" class="library-nav-lecture ${current&&li===state.lectureIndex?'current':''}"><span>${String(li+1).padStart(2,'0')}</span><strong>${esc(lec.title||lec.id)}</strong></button>`).join('')}</div></details>`;
      }).join('')}</div></details>`;
    }).join('');
    ui.libraryNavTree.querySelectorAll('[data-library-series]').forEach(btn => btn.addEventListener('click', async () => {
      const seriesIndex=Number(btn.dataset.librarySeries), lectureIndex=Number(btn.dataset.libraryLecture);
      closeLibraryNavigator();
      if (state.seriesList[seriesIndex]?.data?.id === state.meta?.id) await openLecture(lectureIndex);
      else await openSeries(seriesIndex, lectureIndex);
    }));
  }

  async function loadBootData() {
    const [cats, library, voices] = await Promise.all([
      fetchJson('categories.json'),
      fetchJson('library.json'),
      fetchJson('audio/voice-index.json').catch(() => ({transition:[],cast:{ED:{},MUTE:{}},events:{ED:{},MUTE:{}}}))
    ]);
    state.categories = cats.categories || [];
    state.catalog = library.series || [];
    state.voiceIndex = voices || {transition:[],cast:{ED:{},MUTE:{}},events:{ED:{},MUTE:{}}};
    state.seriesList = (await Promise.all(state.catalog.map(async item => { const data=await fetchJson(item.meta); data.lectures=(data.lectures||[]).filter(l=>l.publish!=='draft').slice().sort((a,b)=>String(a.id)==='00'?-1:String(b.id)==='00'?1:0); return {...item,data}; }))).filter(item => item.data?.publish !== 'draft');
    renderLibraryNavigator();
  }

  function routeSelection() {
    const params = new URLSearchParams(location.search);
    const seriesId = params.get('series');
    const lectureId = params.get('lecture');
    const sectionParam = params.get('section');
    let seriesIdx = state.seriesList.findIndex(x => x.data.id === seriesId || x.path === seriesId);
    if (seriesId && seriesIdx < 0) throw new Error('이 책은 존재하지 않거나 아직 공개되지 않았습니다.');
    if (seriesIdx < 0) seriesIdx = 0;
    if (!state.seriesList.length) throw new Error('공개된 책이 없습니다.');
    const meta = state.seriesList[seriesIdx]?.data;
    let lectureIdx = meta ? meta.lectures.findIndex(x => x.id === lectureId) : 0;
    if (lectureIdx < 0) lectureIdx = 0;
    const sectionIndex = sectionParam == null ? null : Number(sectionParam);
    return {seriesIdx, lectureIdx, sectionIndex:Number.isInteger(sectionIndex)?sectionIndex:null};
  }

  function updateUrl() {
    if (!state.meta) return;
    const lecture = state.meta.lectures[state.lectureIndex];
    const params = new URLSearchParams();
    params.set('series', state.meta.id);
    params.set('lecture', lecture.id);
    if (Number.isInteger(state.sectionIndex)) params.set('section', String(state.sectionIndex));
    history.replaceState(null, '', `${location.pathname}?${params}`);
  }

  async function openSeries(seriesIdx, lectureIdx = 0) {
    const selected = state.seriesList[seriesIdx];
    if (!selected) return;
    clearTimeout(state.noteSaveTimer);
    saveLectureNote();
    state.seriesPath = selected.path;
    state.meta = selected.data;
    state.searchCache.clear();
    state.searchState = {results:[],page:0,query:'',scope:'lecture'};
    state.lectureIndex = Math.min(Math.max(lectureIdx,0), state.meta.lectures.length - 1);
    const group = seriesGroup(state.meta);
    ui.seriesName.textContent = state.meta.title; ui.seriesName.dataset.seriesId = state.meta.id; ui.seriesName.href = `book.html?series=${encodeURIComponent(state.meta.id)}`;
    ui.seriesDescription.textContent = state.meta.description || '';
    ui.categoryName.textContent = groupLabel(group);
    renderLibraryNavigator();
    await openLecture(state.lectureIndex, {skipNoteFlush:true});
  }

  async function openLecture(index, options = {}) {
    window.NocturnRadio?.navigation(!!options.radio);
    state.radioLoading = true;
    if (!options.skipNoteFlush) {
      clearTimeout(state.noteSaveTimer);
      saveLectureNote();
    }
    const loadToken = state.lectureLoadToken = (state.lectureLoadToken || 0) + 1;
    state.lectureIndex = Math.min(Math.max(index,0), state.meta.lectures.length - 1);
    state.interaction.clear();
    state.lastCastVoiceEvent = '';
    const lecture = state.meta.lectures[state.lectureIndex];
    localStorage.setItem(`deconstructed:lastlecture:v1:${state.meta.id}`, lecture.id);
    ui.status.textContent = 'Loading…';
    const source = await fetchText(`${state.seriesPath}/${lecture.file}`);
    if (loadToken !== state.lectureLoadToken) return;
    state.currentSource = source;
    state.searchCache.set(lecture.id, {source, slides:null});
    const report = Core.validateDocument(source);
    state.doc = Core.parseDocument(source, {allowedSpeakers:['MUTE','ED']});
    state.dialogueSideMap = new Map();
    state.slides = buildSlides(state.doc.blocks);
    configureLectureVideo();
    configureWindowConstellation();
    loadLectureNote();
    ui.notice.hidden = true;
    ui.lectureIndex.textContent = `Lecture ${String(state.lectureIndex + 1).padStart(2,'0')} · ${state.meta.lectures.length}`;
    ui.lectureTitle.textContent = state.doc.title || lecture.title || state.meta.title;
    state.sectionIndex = options.radio ? 0 : restorePosition();
    state.radioLoading = false;
    renderProgress(); renderSection(); renderLectureNav(); updateUrl(); renderLibraryNavigator();
    playLectureTransition();
    ui.status.textContent = `Nocturne Format ${state.doc.formatVersion}${report.warnings.length ? ` · ${report.warnings.length} warning` : ''}`;
    globalThis.NocturnAnalytics?.trackLecture(state.meta.id, lecture.id, lecture.title || state.doc.title);
  }

  function renderProgress() {
    ui.progress.innerHTML = state.slides.map((slide, i) => {
      const hasQuiz = slide.extras.some(x => x.type === 'quiz');
      const hasCast = slide.extras.some(x => x.type === 'cast');
      const hasChapter = slide.primary.type !== 'dialogue' && /^\s*■\s*/.test(String(slide.primary.content || ''));
      return `<button type="button" data-index="${i}" data-type="${esc(slide.primary.type)}" data-quiz="${hasQuiz ? '1' : '0'}" data-cast="${hasCast ? '1' : '0'}" data-chapter="${hasChapter ? '1' : '0'}" aria-label="${i+1}번째 구간으로 이동"></button>`;
    }).join('');
    ui.progress.style.setProperty('--progress-edge', `${state.slides.length ? 50 / state.slides.length : 0}%`);
    state.activeProgressButton = null;
    ui.progress.querySelectorAll('button').forEach(btn => btn.addEventListener('click', () => goSection(Number(btn.dataset.index))));
  }

  function renderSection() {
    const slide = state.slides[state.sectionIndex];
    if (!slide) {
      ui.reader.innerHTML = '<div class="section"><div class="section-body"><p>표시할 Reader block이 없습니다.</p></div></div>';
      return;
    }
    const primary = slide.primary;
    const keyPrefix = `${state.meta.id}:${state.meta.lectures[state.lectureIndex].id}:s${state.sectionIndex}`;
    const primaryHtml = primary.type === 'dialogue' ? dialogueHtml(primary, state.sectionIndex) : contentHtml(primary.content, keyPrefix);
    ui.reader.innerHTML = `<article class="section" data-type="${esc(primary.type)}">${primaryHtml}</article>`;
    renderMath(ui.reader);
    bindDialogueAvatarFallbacks();
    renderStage(slide);
    bindInteractiveEvents();
    if (state.activeProgressButton) state.activeProgressButton.classList.remove('active');
    state.activeProgressButton = ui.progress.children[state.sectionIndex] || null;
    state.activeProgressButton?.classList.add('active');
    const progressRatio = state.slides.length <= 1 ? 1 : state.sectionIndex / (state.slides.length - 1);
    ui.progress.style.setProperty('--progress-ratio', String(progressRatio));
    document.body.dataset.activeType = primary.type;
    ui.progressLabel.textContent = `${state.sectionIndex + 1} / ${state.slides.length}`;
    ui.blockState.textContent = primary.type.toUpperCase();
    ui.sectionCount.textContent = `${state.sectionIndex + 1} / ${state.slides.length}`;
    syncBookmarkButton();
    updateWindowProgress();
    const castState = effectiveInteractionMode() === 'quiet' ? {items:[], index:-1} : currentCastFor(slide);
    const atFirstSection = state.sectionIndex <= 0 && castState.index < 0;
    const atLastSection = state.sectionIndex >= state.slides.length - 1;
    const castRemaining = castState.items.length && castState.index < castState.items.length - 1;
    const hasPrevLecture = state.lectureIndex > 0;
    const hasNextLecture = state.lectureIndex < state.meta.lectures.length - 1;
    ui.prevSection.disabled = atFirstSection && !hasPrevLecture;
    const completed = isLectureCompleted();
    ui.nextSection.disabled = atLastSection && !castRemaining && !hasNextLecture && completed;
    ui.prevSection.textContent = atFirstSection && hasPrevLecture ? '← Previous lecture' : '← Prev';
    ui.nextSection.textContent = atLastSection && !castRemaining && hasNextLecture ? 'Next lecture →' : atLastSection && !castRemaining ? (completed ? 'Completed ✓' : 'Complete ✓') : 'Next →';
    savePosition();
  }

  function bindStageEvents() {
    [ui.quizMessage,ui.castMessage,ui.messageQuiz,ui.messageCast].forEach(renderMath);
    const roots = [ui.quizMessage,ui.castMessage,ui.messageQuiz,ui.messageCast].filter(Boolean);
    const all = selector => roots.flatMap(root => [...root.querySelectorAll(selector)]);
    all('[data-quiz-action]').forEach(btn => btn.addEventListener('click', e => {
      e.stopPropagation();
      const readerTop = ui.reader?.scrollTop || 0;
      const quizTop = ui.quizMessage?.scrollTop || 0;
      const action = btn.dataset.quizAction;
      const key = btn.dataset.key;
      if (action === 'answer') { const previous=getInteraction(`${key}:result`); setInteraction(`${key}:result`, btn.dataset.value); if(previous==null){ const slide=state.slides[state.sectionIndex]; const found=quizItemsFor(slide).find(q=>`s${state.sectionIndex}:q${q.extraIndex}`===key); const quiz=found?.block?.quiz; if(quiz) maybePlayQuizVoice(btn.dataset.value===quiz.answer); } }
      if (action === 'reveal') setInteraction(`${key}:revealed`, true);
      if (action === 'self') setInteraction(`${key}:self`, btn.dataset.value);
      renderStage(state.slides[state.sectionIndex]);
      bindStageEvents();
      requestAnimationFrame(() => {
        if (ui.reader) ui.reader.scrollTop = readerTop;
        if (ui.quizMessage) ui.quizMessage.scrollTop = quizTop;
      });
    }));

    all('[data-quiz-nav]').forEach(btn => btn.addEventListener('click', e => {
      e.stopPropagation();
      const key = btn.dataset.key;
      const current = Number(getInteraction(key) ?? 0);
      const slide = state.slides[state.sectionIndex];
      const count = quizItemsFor(slide).length;
      const next = Math.max(0, Math.min(Math.max(0, count - 1), current + (btn.dataset.quizNav === 'next' ? 1 : -1)));
      setInteraction(key, next);
      renderStage(slide);
      bindStageEvents();
    }));

    all('[data-cast-action]').forEach(btn => btn.addEventListener('click', e => {
      e.stopPropagation();
      const key = btn.dataset.key;
      const current = Number(getInteraction(key) ?? 0);
      setInteraction(key, Math.max(0, current + (btn.dataset.value === 'next' ? 1 : -1)));
      renderStage(state.slides[state.sectionIndex]);
      bindStageEvents();
    }));
  }

  function bindInteractiveEvents() {
    if (!ui.reader || ui.reader.dataset.interactionsBound === '1') { bindStageEvents(); return; }
    ui.reader.dataset.interactionsBound = '1';
    ui.reader.addEventListener('click', e => {
      const cloze = e.target.closest('[data-cloze-key]');
      if (cloze && ui.reader.contains(cloze)) {
        e.stopPropagation();
        const key = cloze.dataset.clozeKey;
        const revealed = !getInteraction(key);
        setInteraction(key, revealed);
        const answer = cloze.dataset.clozeAnswer || '';
        const hint = cloze.dataset.clozeHint || '';
        cloze.classList.toggle('revealed', revealed);
        cloze.setAttribute('aria-pressed', revealed ? 'true' : 'false');
        cloze.title = revealed ? '다시 가리기' : (hint ? `힌트: ${hint}` : '정답 보기');
        cloze.innerHTML = inlineMarkdown(revealed ? answer : (hint || '••••••'));
        renderMath(cloze);
        return;
      }

      const imageButton = e.target.closest('[data-image-src]');
      if (imageButton && ui.reader.contains(imageButton)) {
        openImageLightbox(imageButton);
        return;
      }

      const dialogueButton = e.target.closest('[data-dialogue-action]');
      if (dialogueButton && ui.reader.contains(dialogueButton)) {
        e.stopPropagation();
        const action = dialogueButton.dataset.dialogueAction;
        const key = dialogueButton.dataset.key;
        if (action === 'mode') {
          setInteraction(key, dialogueButton.dataset.value);
          localStorage.setItem(DIALOGUE_MODE_KEY, dialogueButton.dataset.value);
        }
        if (action === 'step') {
          const current = Number(getInteraction(key) ?? 0);
          setInteraction(key, Math.max(0, current + (dialogueButton.dataset.value === 'next' ? 1 : -1)));
        }
        renderSection();
      }
    });
    bindStageEvents();
  }

  function stepCast(delta) {
    if (effectiveInteractionMode() === 'quiet') return false;
    const slide = state.slides[state.sectionIndex];
    if (!slide) return false;
    const cast = currentCastFor(slide);
    if (!cast.items.length) return false;
    const next = Math.max(-1, Math.min(cast.items.length - 1, cast.index + delta));
    if (next === cast.index) return false;
    setInteraction(cast.key, next);
    renderStage(slide);
    bindStageEvents();
    return true;
  }

  function nextReaderStep() {
    const slide = state.slides[state.sectionIndex];
    if (effectiveInteractionMode() !== 'quiet' && slide) {
      const cast = currentCastFor(slide);
      if (cast.items.length && cast.index < cast.items.length - 1) { stepCast(1); return; }
    }
    if (state.sectionIndex < state.slides.length - 1) { goSection(state.sectionIndex + 1); return; }
    markLectureCompleted();
    if (state.lectureIndex < state.meta.lectures.length - 1) { openLecture(state.lectureIndex + 1); return; }
    renderSection();
  }

  function prevReaderStep() {
    const slide = state.slides[state.sectionIndex];
    if (effectiveInteractionMode() !== 'quiet' && slide) {
      const cast = currentCastFor(slide);
      if (cast.items.length && cast.index >= 0) { stepCast(-1); return; }
    }
    if (state.sectionIndex > 0) { goSection(state.sectionIndex - 1); return; }
    if (state.lectureIndex > 0) {
      openLecture(state.lectureIndex - 1).then(() => goSection(Math.max(0, state.slides.length - 1), {preserveCompletion:true}));
    }
  }


  // v0.22.1 mobile swipe navigation. Horizontal gestures only; interactive/scrollable
  // content keeps ownership of the gesture so tables and controls remain usable.
  function bindMobileSwipeNavigation() {
    if (!ui.reader || ui.reader.dataset.swipeBound === '1') return;
    ui.reader.dataset.swipeBound = '1';
    let start = null;
    const coarse = () => window.matchMedia?.('(pointer: coarse)').matches || window.innerWidth <= 760;
    const excluded = target => target?.closest?.('a,button,input,select,textarea,dialog,.md-table-wrap,.md-figure,.dialogue-stage,.quiz-card,.cloze,pre,code,[contenteditable="true"]');
    ui.reader.addEventListener('touchstart', e => {
      if (!coarse() || e.touches.length !== 1 || excluded(e.target)) { start = null; return; }
      const t=e.touches[0];
      if (t.clientX < 24 || t.clientX > window.innerWidth - 24) { start = null; return; }
      start={x:t.clientX,y:t.clientY,time:performance.now()};
    }, {passive:true});
    ui.reader.addEventListener('touchend', e => {
      if (!start || e.changedTouches.length !== 1) { start=null; return; }
      const t=e.changedTouches[0], dx=t.clientX-start.x, dy=t.clientY-start.y;
      const elapsed=performance.now()-start.time; start=null;
      if (elapsed > 900 || Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 1.25) return;
      if (dx < 0) nextReaderStep(); else prevReaderStep();
    }, {passive:true});
    ui.reader.addEventListener('touchcancel', () => { start=null; }, {passive:true});
  }

  function stripForSearch(text) {
    return String(text || '').replace(/\[\[CLOZE\|([^\]|]+)(?:\|[^\]]*)?\]\]/g,'$1').replace(/!\[([^\]]*)\]\([^)]*\)/g,'$1').replace(/\[([^\]]+)\]\([^)]*\)/g,'$1').replace(/[`*_>#]/g,' ').replace(/\s+/g,' ').trim();
  }
  function slideSearchText(slide) {
    if (!slide?.primary) return '';
    if (slide.primary.type === 'dialogue') return stripForSearch((slide.primary.dialogue?.entries || []).map(x=>x.content||'').join(' '));
    return stripForSearch(slide.primary.content || '');
  }
  function makeSnippet(text, query) {
    const clean=stripForSearch(text); const low=clean.toLowerCase(); const at=low.indexOf(query.toLowerCase());
    if(at<0) return clean.slice(0,150); const start=Math.max(0,at-55), end=Math.min(clean.length,at+query.length+90); return `${start?'…':''}${clean.slice(start,end)}${end<clean.length?'…':''}`;
  }
  async function searchLectureSource(lectureIndex, query) {
    const lec=state.meta.lectures[lectureIndex]; if(!lec) return [];
    let cached=state.searchCache.get(lec.id);
    if(!cached){ const source=await fetchText(`${state.seriesPath}/${lec.file}`); cached={source,slides:null}; state.searchCache.set(lec.id,cached); }
    if(!cached.slides){ const doc=Core.parseDocument(cached.source,{allowedSpeakers:['MUTE','ED']}); cached.slides=buildSlides(doc.blocks); }
    const q=query.toLowerCase(); const out=[];
    cached.slides.forEach((slide,sectionIndex)=>{const text=slideSearchText(slide); if(text.toLowerCase().includes(q)) out.push({lectureIndex,sectionIndex,lecture:lec,title: lec.title||lec.id,snippet:makeSnippet(text,query)});});
    return out;
  }
  function renderSearchPager() {
    const total=state.searchState.results.length, pages=Math.ceil(total/10); const page=state.searchState.page;
    if(!ui.searchPager) return; if(pages<=1){ui.searchPager.hidden=true;ui.searchPager.innerHTML='';return;}
    ui.searchPager.hidden=false; ui.searchPager.innerHTML=`<button type="button" data-page="${page-1}" ${page<=0?'disabled':''}>←</button><span>${page+1} / ${pages}</span><button type="button" data-page="${page+1}" ${page>=pages-1?'disabled':''}>→</button>`;
    ui.searchPager.querySelectorAll('[data-page]').forEach(b=>b.addEventListener('click',()=>{state.searchState.page=Number(b.dataset.page);renderStudySearchResults();}));
  }
  function renderStudySearchResults() {
    const all=state.searchState.results, start=state.searchState.page*10, page=all.slice(start,start+10);
    ui.searchSummary.textContent=state.searchState.query ? `${all.length}건 · ${state.searchState.scope==='series'?'현재 시리즈':'현재 강의'}` : '검색어를 입력하세요.';
    ui.searchResults.innerHTML=page.length?page.map(r=>`<button type="button" class="study-search-result" data-lecture="${r.lectureIndex}" data-section="${r.sectionIndex}"><span>${esc(r.lecture.id)} · ${esc(r.title)}</span><strong>${esc(r.snippet)}</strong></button>`).join(''):(state.searchState.query?'<div class="search-empty">검색 결과가 없습니다.</div>':'');
    ui.searchResults.querySelectorAll('[data-lecture]').forEach(btn=>btn.addEventListener('click',async()=>{const li=Number(btn.dataset.lecture),si=Number(btn.dataset.section),q=state.searchState.query; if(li!==state.lectureIndex) await openLecture(li); goSection(si,{preserveCompletion:true}); ui.searchDialog.close(); requestAnimationFrame(()=>highlightSearchTerm(q));}));
    renderSearchPager();
  }
  async function runStudySearch() {
    const query=ui.searchInput.value.trim(); const scope=ui.searchScope.value; state.searchState={results:[],page:0,query,scope};
    if(!query){renderStudySearchResults();return;}
    ui.searchSummary.textContent='검색 중…';
    try{ let results=[]; if(scope==='lecture') results=await searchLectureSource(state.lectureIndex,query); else { const groups=await Promise.all(state.meta.lectures.map((_,i)=>searchLectureSource(i,query))); results=groups.flat(); } state.searchState.results=results; renderStudySearchResults(); }catch(err){ui.searchSummary.textContent=`검색 실패 · ${err.message}`;}
  }
  function highlightSearchTerm(query) {
    if(!query||!ui.reader) return; ui.reader.querySelectorAll('mark.search-hit').forEach(m=>m.replaceWith(document.createTextNode(m.textContent)));
    const walker=document.createTreeWalker(ui.reader,NodeFilter.SHOW_TEXT,{acceptNode:n=>n.parentElement?.closest('script,style,button,code')?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT}); const nodes=[]; while(walker.nextNode())nodes.push(walker.currentNode);
    const q=query.toLowerCase(); let first=null;
    nodes.forEach(node=>{const text=node.nodeValue,at=text.toLowerCase().indexOf(q);if(at<0)return;const frag=document.createDocumentFragment();frag.append(text.slice(0,at));const mark=document.createElement('mark');mark.className='search-hit';mark.textContent=text.slice(at,at+query.length);frag.append(mark,text.slice(at+query.length));node.replaceWith(frag);if(!first)first=mark;});
    first?.scrollIntoView({block:'center',behavior:'smooth'});
  }

  function renderLectureNav() {
    ui.prevLecture.disabled = state.lectureIndex <= 0;
    ui.nextLecture.disabled = state.lectureIndex >= state.meta.lectures.length - 1;
  }

  function goSection(index, options = {}) {
    if (!Number.isInteger(index) || index < 0 || index >= state.slides.length) return;
    if (!options.radio && index !== state.sectionIndex) window.NocturnRadio?.navigation(false);
    if (!options.preserveCompletion && state.reopenedCompleted && index > 0) clearLectureCompleted();
    state.sectionIndex = index;
    renderSection();
    updateUrl();
    ui.reader?.scrollTo({top:0, behavior:'smooth'});
  }

  ui.prevSection.addEventListener('click', prevReaderStep);
  ui.nextSection.addEventListener('click', nextReaderStep);
  ui.prevLecture.addEventListener('click', () => openLecture(state.lectureIndex - 1));
  ui.nextLecture.addEventListener('click', () => openLecture(state.lectureIndex + 1));

  ui.libraryNavToggle?.addEventListener('click',()=>{ if(ui.libraryNav?.hidden) openLibraryNavigator(); else closeLibraryNavigator(); });
  ui.libraryNavClose?.addEventListener('click',closeLibraryNavigator);
  ui.libraryNavBackdrop?.addEventListener('click',closeLibraryNavigator);
  let searchTimer;
  ui.searchToggle?.addEventListener('click',()=>{ui.searchDialog.showModal();ui.searchInput.focus();});
  ui.tocToggle?.addEventListener('click',()=>{renderToc();ui.tocDialog?.showModal();});
  ui.tocClose?.addEventListener('click',()=>ui.tocDialog?.close());
  ui.tocDialog?.addEventListener('click',e=>{if(e.target===ui.tocDialog)ui.tocDialog.close();});
  ui.bookmarkToggle?.addEventListener('click',()=>{renderBookmarks();ui.bookmarkDialog?.showModal();});
  ui.bookmarkClose?.addEventListener('click',()=>ui.bookmarkDialog?.close());
  ui.bookmarkDialog?.addEventListener('click',e=>{if(e.target===ui.bookmarkDialog)ui.bookmarkDialog.close();});
  ui.bookmarkCurrent?.addEventListener('click',toggleCurrentBookmark);
  ui.noteToggle?.addEventListener('click',()=>{loadLectureNote();ui.notePanel.hidden=false;ui.noteText?.focus();});
  ui.noteClose?.addEventListener('click',()=>{saveLectureNote();ui.notePanel.hidden=true;});
  ui.noteText?.addEventListener('input',()=>{clearTimeout(state.noteSaveTimer);state.noteSaveTimer=setTimeout(saveLectureNote,180);});
  ui.noteCopy?.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(ui.noteText?.value||'');ui.noteCopy.textContent='복사됨';setTimeout(()=>{if(ui.noteCopy)ui.noteCopy.textContent='복사';},900);}catch{}});
  ui.noteClear?.addEventListener('click',()=>{if(!ui.noteText)return;ui.noteText.value='';saveLectureNote();ui.noteText.focus();});
  ui.searchClose?.addEventListener('click',()=>ui.searchDialog.close());
  ui.searchInput?.addEventListener('input',()=>{clearTimeout(searchTimer);searchTimer=setTimeout(runStudySearch,180);});
  ui.searchScope?.addEventListener('change',runStudySearch);
  ui.lightboxClose?.addEventListener('click',()=>ui.lightbox.close());
  ui.lightbox?.addEventListener('click',e=>{if(e.target===ui.lightbox)ui.lightbox.close();});
  ui.companionToggle?.addEventListener('click', () => { const order=characterMode()==='visual'?['companions','messages','quiet']:['messages','quiet']; const current=order.indexOf(effectiveInteractionMode()); const next=order[(Math.max(-1,current)+1)%order.length]; updatePrefs({interactionMode:next}); renderStage(state.slides[state.sectionIndex]); bindStageEvents(); });
  ui.messageDockToggle?.addEventListener('click', e => { e.stopPropagation(); state.messageDockCollapsed = !state.messageDockCollapsed; syncMessageDockCollapse(); });
  ui.stageViewCompanions?.addEventListener('click', () => setStageView('companions'));
  ui.stageViewVideo?.addEventListener('click', () => setStageView('video'));
  ui.settingsPanel?.addEventListener('click', e => {
    const button = e.target.closest('[data-setting-for] button[data-value]');
    if (!button || button.disabled) return;
    const group = button.closest('[data-setting-for]');
    const select = document.getElementById(group?.dataset.settingFor || '');
    if (!select) return;
    select.value = button.dataset.value;
    select.dispatchEvent(new Event('change', {bubbles:true}));
  });
  ui.settingsToggle?.addEventListener('click', () => {
    const nextHidden = !ui.settingsPanel.hidden;
    ui.settingsPanel.hidden = nextHidden;
    ui.settingsToggle.setAttribute('aria-expanded', nextHidden ? 'false' : 'true');
  });
  ui.fontSelect?.addEventListener('change', () => updatePrefs({font: ui.fontSelect.value}));
  let customFontTimer;
  ui.customFont?.addEventListener('input', () => { clearTimeout(customFontTimer); customFontTimer=setTimeout(() => updatePrefs({customFont: ui.customFont.value}), 180); });
  ui.fontSize?.addEventListener('input', () => updatePrefs({fontSize: Number(ui.fontSize.value)}));
  ui.lineHeight?.addEventListener('input', () => updatePrefs({lineHeight: Number(ui.lineHeight.value)}));
  ui.alignSelect?.addEventListener('change', () => updatePrefs({align: ui.alignSelect.value}));
  ui.widthSelect?.addEventListener('change', () => updatePrefs({readerWidth: ui.widthSelect.value}));
  ui.wordWrap?.addEventListener('change', () => updatePrefs({wordWrap: ui.wordWrap.value}));
  ui.paragraphSelect?.addEventListener('change', () => updatePrefs({paragraphSpacing: ui.paragraphSelect.value}));
  ui.linkMode?.addEventListener('change', () => { updatePrefs({showLinks: ui.linkMode.value !== 'text'}); renderSection(); });
  ui.themeMode?.addEventListener('change', () => updatePrefs({theme: ui.themeMode.value}));
  ui.windowMode?.addEventListener('change', () => { updatePrefs({windowMode: ui.windowMode.value}); configureWindowConstellation(); });
  ui.characterMode?.addEventListener('change', () => { updatePrefs({characterMode: ui.characterMode.value}); syncStageView(); renderStage(state.slides[state.sectionIndex]); bindStageEvents(); });
  ui.castMode?.addEventListener('change', () => { const next=ui.castMode.value; if(next==='companions' && characterMode()!=='visual'){ applyPrefs(); return; } updatePrefs({interactionMode:next}); renderStage(state.slides[state.sectionIndex]); bindStageEvents(); });
  ui.characterAudio?.addEventListener('change', () => { updatePrefs({characterAudio: ui.characterAudio.value === 'on'}); if (!characterAudioEnabled() && state.voiceAudio) { state.voiceAudio.pause(); state.voiceAudio.currentTime = 0; } });
  ui.bgmMode?.addEventListener('change', () => updatePrefs({bgmEnabled: ui.bgmMode.value === 'on'}));
  ui.bgmVolume?.addEventListener('input', () => { const v=Math.max(0,Math.min(100,Number(ui.bgmVolume.value)||0)); state.prefs.bgmVolume=v/100; if(ui.bgmVolumeValue) ui.bgmVolumeValue.value=`${Math.round(v)}%`; if(state.bgm) state.bgm.volume=v/100; savePrefs(); });
  ui.settingsReset?.addEventListener('click', () => { state.prefs = {...DEFAULT_PREFS}; savePrefs(); applyPrefs(); });
  document.addEventListener('pointerdown', resumeBgmFromGesture, {passive:true});
  document.addEventListener('keydown', resumeBgmFromGesture);
  document.addEventListener('pointerdown', e => {
    if (!ui.settingsPanel || ui.settingsPanel.hidden) return;
    if (ui.settingsPanel.contains(e.target) || ui.settingsToggle?.contains(e.target)) return;
    ui.settingsPanel.hidden = true;
    ui.settingsToggle?.setAttribute('aria-expanded','false');
  });

  applyPrefs();
  bindMobileSwipeNavigation();

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && ui.libraryNav && !ui.libraryNav.hidden) { closeLibraryNavigator(); return; }
    if (e.target && /INPUT|SELECT|TEXTAREA|BUTTON/.test(e.target.tagName)) return;
    const slide = state.slides[state.sectionIndex];
    if (slide?.primary?.type === 'dialogue' && (getInteraction(`s${state.sectionIndex}:dialogue:mode`) || localStorage.getItem(DIALOGUE_MODE_KEY) || 'flow') === 'flow') {
      const key = `s${state.sectionIndex}:dialogue:step`;
      const entries = slide.primary.dialogue?.entries || [];
      const step = Number(getInteraction(key) ?? 0);
      const maxStep = Math.max(0, entries.length - 2);
      if ((e.key === 'ArrowRight' || e.key === ' ') && entries.length > 4 && step < maxStep) { e.preventDefault(); setInteraction(key, step + 1); renderSection(); return; }
      if (e.key === 'ArrowLeft' && entries.length > 4 && step > 0) { e.preventDefault(); setInteraction(key, step - 1); renderSection(); return; }
    }
    if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); if (!ui.nextSection.disabled || currentCastFor(slide || {extras:[]}).items.length) nextReaderStep(); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); if (!ui.prevSection.disabled || currentCastFor(slide || {extras:[]}).index >= 0) prevReaderStep(); }
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      state.animators.MUTE?.stop();
      state.animators.ED?.stop();
    } else if (state.slides[state.sectionIndex]) {
      renderStage(state.slides[state.sectionIndex]);
      bindInteractiveEvents();
    }
  });

  (async () => {
    try {
      initCharacters();
      await loadBootData();
      const route = routeSelection();
      await openSeries(route.seriesIdx, route.lectureIdx);
      if (route.sectionIndex != null) goSection(Math.min(Math.max(route.sectionIndex,0),Math.max(0,state.slides.length-1)), {preserveCompletion:true});
    } catch (error) {
      ui.status.textContent = `Load failed · ${error.message}`;
      ui.reader.innerHTML = '<article class="section"><div class="section-body"><p>정적 서버에서 열어주세요. GitHub Pages 또는 python -m http.server 환경이 필요합니다.</p></div></article>';
    }
  })();
})();
