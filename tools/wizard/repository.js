(() => {
  const DB_NAME = 'deconstructed-library-wizard';
  const STORE = 'handles';
  const HANDLE_KEY = 'repo-root';

  function parts(path) {
    return String(path || '').replace(/\\/g, '/').split('/').filter(Boolean);
  }

  async function openDb() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async function rememberHandle(handle) {
    try {
      const db = await openDb();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, 'readwrite');
        tx.objectStore(STORE).put(handle, HANDLE_KEY);
        tx.oncomplete = resolve;
        tx.onerror = () => reject(tx.error);
      });
      db.close();
    } catch (_) {}
  }

  async function loadRememberedHandle() {
    try {
      const db = await openDb();
      const value = await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, 'readonly');
        const req = tx.objectStore(STORE).get(HANDLE_KEY);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
      });
      db.close();
      return value;
    } catch (_) {
      return null;
    }
  }

  async function ensurePermission(handle, write = false) {
    if (!handle) return false;
    const opts = { mode: write ? 'readwrite' : 'read' };
    if ((await handle.queryPermission(opts)) === 'granted') return true;
    return (await handle.requestPermission(opts)) === 'granted';
  }

  function normalizeYoutubeUrl(raw) {
    const value = String(raw || '').trim();
    if (!value) return '';
    let url;
    try { url = new URL(value); } catch { throw new Error('YouTube URL 형식이 올바르지 않습니다.'); }
    const host = url.hostname.toLowerCase().replace(/^www\./,'');
    let id = '';
    if (host === 'youtu.be') id = url.pathname.split('/').filter(Boolean)[0] || '';
    else if (['youtube.com','m.youtube.com','music.youtube.com','youtube-nocookie.com'].includes(host)) {
      if (url.pathname === '/watch') id = url.searchParams.get('v') || '';
      else { const parts = url.pathname.split('/').filter(Boolean); if (['embed','shorts','live'].includes(parts[0])) id = parts[1] || ''; }
    }
    if (!/^[A-Za-z0-9_-]{6,20}$/.test(id)) throw new Error('지원되는 YouTube 영상 URL을 입력하세요.');
    return value;
  }

  function normalizeLectureOrder(meta) {
    if (!meta || !Array.isArray(meta.lectures)) return meta;
    const prologues = meta.lectures.filter(x => String(x?.id || '') === '00');
    const rest = meta.lectures.filter(x => String(x?.id || '') !== '00');
    meta.lectures = [...prologues, ...rest];
    return meta;
  }

  class Repository {
    constructor() {
      this.root = null;
      this.categories = [];
      this.library = null;
      this.series = [];
    }

    async chooseRoot() {
      if (!window.showDirectoryPicker) throw new Error('이 브라우저는 File System Access API를 지원하지 않습니다. Chrome/Edge에서 localhost로 열어주세요.');
      const handle = await window.showDirectoryPicker({ mode: 'readwrite' });
      await this.attach(handle);
      await rememberHandle(handle);
      return handle;
    }

    async reconnect() {
      const handle = await loadRememberedHandle();
      if (!handle) return false;
      if (!(await ensurePermission(handle, true))) return false;
      await this.attach(handle);
      return true;
    }

    async attach(handle) {
      if (!(await ensurePermission(handle, true))) throw new Error('Repository 폴더 읽기/쓰기 권한이 필요합니다.');
      this.root = handle;
      await this.verify();
      await this.reload();
      this.lastIndexSync = await this.syncLibraryIndex();
      if (this.lastIndexSync.added.length) await this.reload();
      await this.refreshVoiceIndex();
      await this.refreshSeoFiles();
    }

    async getDirectory(path, create = false) {
      if (!this.root) throw new Error('Repository가 선택되지 않았습니다.');
      let dir = this.root;
      for (const segment of parts(path)) dir = await dir.getDirectoryHandle(segment, { create });
      return dir;
    }

    async getFileHandle(path, create = false) {
      const p = parts(path);
      const filename = p.pop();
      if (!filename) throw new Error(`잘못된 파일 경로: ${path}`);
      const dir = await this.getDirectory(p.join('/'), create);
      return dir.getFileHandle(filename, { create });
    }

    async exists(path) {
      try { await this.getFileHandle(path, false); return true; } catch (_) { return false; }
    }

    async readText(path) {
      const handle = await this.getFileHandle(path, false);
      const file = await handle.getFile();
      return file.text();
    }

    async readJson(path) {
      const text = await this.readText(path);
      try { return JSON.parse(text); } catch (err) { throw new Error(`${path} JSON 파싱 실패: ${err.message}`); }
    }

    async writeText(path, text) {
      const handle = await this.getFileHandle(path, true);
      const writable = await handle.createWritable();
      await writable.write(String(text));
      await writable.close();
    }

    async writeJson(path, value) {
      await this.writeText(path, JSON.stringify(value, null, 2) + '\n');
    }

    async writeFile(path, file) {
      const handle = await this.getFileHandle(path, true);
      const writable = await handle.createWritable();
      await writable.write(await file.arrayBuffer());
      await writable.close();
    }

    async verify() {
      const required = ['web/library.json', 'web/categories.json'];
      for (const path of required) {
        if (!(await this.exists(path))) throw new Error(`필수 파일 ${path}을 찾지 못했습니다. Repository 루트 폴더를 선택했는지 확인하세요.`);
      }
    }

    async reload() {
      this.categories = (await this.readJson('web/categories.json')).categories || [];
      this.library = await this.readJson('web/library.json');
      this.series = [];
      for (const entry of this.library.series || []) {
        try {
          const meta = await this.readJson(`web/${entry.meta}`);
          this.series.push({ entry, meta, base: `web/${entry.path}` });
        } catch (error) {
          this.series.push({ entry, meta: null, base: `web/${entry.path}`, error: error.message });
        }
      }
      return this.series;
    }

    async syncLibraryIndex() {
      const result = { added: [], skipped: [] };
      const rows = Array.isArray(this.library?.series) ? this.library.series : [];
      this.library.series = rows;
      const knownMeta = new Set(rows.map(x => String(x?.meta || '').replace(/^web\//, '')));
      const knownPath = new Set(rows.map(x => String(x?.path || '').replace(/^web\//, '').replace(/\/$/, '')));
      const knownIds = new Set(this.series.map(x => x.meta?.id).filter(Boolean));
      let contentDir;
      try { contentDir = await this.getDirectory('web/content', false); }
      catch (_) { return result; }

      const visit = async (dir, relParts, depth = 0) => {
        if (depth > 6) return;
        let metaHandle = null;
        try { metaHandle = await dir.getFileHandle('meta.json', { create:false }); } catch (_) {}
        if (metaHandle) {
          const baseRel = `content/${relParts.join('/')}`.replace(/\/$/, '');
          const metaRel = `${baseRel}/meta.json`;
          if (!knownMeta.has(metaRel) && !knownPath.has(baseRel)) {
            try {
              const file = await metaHandle.getFile();
              const meta = JSON.parse(await file.text());
              if (!meta || typeof meta.id !== 'string' || !meta.id.trim() || !Array.isArray(meta.lectures)) {
                result.skipped.push({ path: baseRel, reason: 'meta.json 형식 불일치' });
              } else if (knownIds.has(meta.id)) {
                result.skipped.push({ path: baseRel, reason: `Series ID 중복: ${meta.id}` });
              } else {
                rows.push({ path: baseRel, meta: metaRel });
                knownMeta.add(metaRel); knownPath.add(baseRel); knownIds.add(meta.id);
                result.added.push({ id: meta.id, title: meta.title || meta.id, path: baseRel });
              }
            } catch (error) {
              result.skipped.push({ path: baseRel, reason: `meta.json 읽기 실패: ${error.message}` });
            }
          }
          return; // A series directory is a leaf for index discovery.
        }
        for await (const entry of dir.values()) {
          if (entry.kind === 'directory' && !entry.name.startsWith('.')) await visit(entry, [...relParts, entry.name], depth + 1);
        }
      };

      for await (const entry of contentDir.values()) {
        if (entry.kind === 'directory' && !entry.name.startsWith('.')) await visit(entry, [entry.name], 1);
      }
      if (result.added.length) await this.writeJson('web/library.json', this.library);
      return result;
    }

    async refreshVoiceIndex() {
      // Static web pages cannot enumerate server directories. The Wizard has
      // repository access, so it builds a tiny manifest from web/audio/*.wav.
      const index = { schemaVersion: 2, generatedAt: new Date().toISOString(), transition: [], cast: { ED: {}, MUTE: {} }, events: { ED: {}, MUTE: {} } };
      let audioDir;
      try { audioDir = await this.getDirectory('web/audio', false); }
      catch (_) {
        await this.getDirectory('web/audio', true);
        await this.writeJson('web/audio/voice-index.json', index);
        return index;
      }

      const wavNames = async dir => {
        const out = [];
        for await (const entry of dir.values()) {
          if (entry.kind === 'file' && /\.wav$/i.test(entry.name)) out.push(entry.name);
        }
        return out.sort((a,b) => a.localeCompare(b));
      };

      for await (const entry of audioDir.values()) {
        if (entry.kind !== 'directory') continue;
        const top = entry.name.toLowerCase();
        if (top === 'transition' || top === 'lecture-transition' || top === 'lecture_transition') {
          const names = await wavNames(entry);
          index.transition.push(...names.map(name => `audio/${entry.name}/${name}`));
          continue;
        }

        const speaker = top === 'ed' ? 'ED' : top === 'mute' ? 'MUTE' : '';
        if (!speaker) continue;
        for await (const emotionDir of entry.values()) {
          if (emotionDir.kind !== 'directory') continue;
          const emotion = emotionDir.name.toLowerCase();
          if (emotion === 'events') {
            for await (const eventDir of emotionDir.values()) {
              if (eventDir.kind !== 'directory') continue;
              const eventName = eventDir.name.toLowerCase();
              const names = await wavNames(eventDir);
              if (names.length) index.events[speaker][eventName] = names.map(name => `audio/${entry.name}/${emotionDir.name}/${eventDir.name}/${name}`);
            }
            continue;
          }
          const names = await wavNames(emotionDir);
          if (names.length) index.cast[speaker][emotion] = names.map(name => `audio/${entry.name}/${emotionDir.name}/${name}`);
        }
      }

      index.transition.sort((a,b) => a.localeCompare(b));
      await this.writeJson('web/audio/voice-index.json', index);

      // Fairy speech prototype: build a flat manifest from web/audio/fairy.
      // The public static site cannot enumerate directories by itself, so the
      // Wizard does it whenever the regular voice index is refreshed.
      const fairyIndex = { schemaVersion: 1, generatedAt: new Date().toISOString(), files: [] };
      try {
        const fairyDir = await audioDir.getDirectoryHandle('fairy', { create:false });
        for await (const entry of fairyDir.values()) {
          if (entry.kind !== 'file') continue;
          if (!/\.(wav|mp3|ogg|m4a|aac)$/i.test(entry.name)) continue;
          fairyIndex.files.push(`audio/fairy/${entry.name}`);
        }
        fairyIndex.files.sort((a,b) => a.localeCompare(b, undefined, { numeric:true, sensitivity:'base' }));
      } catch (_) {}
      await this.writeJson('web/audio/fairy-index.json', fairyIndex);
      return { ...index, fairy: fairyIndex.files };
    }

    async refreshSeoFiles() {
      let config = { siteName: '해체된 의미의 서재', baseUrl: 'https://tlgres.github.io/nocturne-library/' };
      try { config = { ...config, ...(await this.readJson('web/site.json')) }; } catch (_) {}
      let base = String(config.baseUrl || '').trim();
      if (!base) return;
      if (!base.endsWith('/')) base += '/';
      const escapeXml = value => String(value ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
      const urls = [{ loc: base }];
      const usedCategories = new Set();
      let hasDiary = false, hasJournal = false;
      for (const item of this.series) {
        const meta = item.meta; if (!meta || meta.publish === 'draft') continue;
        if (meta.kind === 'diary') hasDiary = true;
        else if (meta.kind === 'journal') hasJournal = true;
        else if (meta.category) usedCategories.add(meta.category);
      }
      for (const slug of [...usedCategories].sort()) urls.push({ loc: `${base}shelf.html?category=${encodeURIComponent(slug)}` });
      if (hasDiary) urls.push({ loc: `${base}auxiliary.html?view=diary` });
      if (hasJournal) urls.push({ loc: `${base}auxiliary.html?view=journal` });
      for (const item of this.series) {
        const meta = item.meta; if (!meta?.id || meta.publish === 'draft') continue;
        urls.push({ loc: `${base}book.html?series=${encodeURIComponent(meta.id)}`, lastmod: meta.updatedAt || meta.createdAt || '' });
      }
      const lines = ['<?xml version="1.0" encoding="UTF-8"?>','<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'];
      for (const row of urls) { lines.push('  <url>', `    <loc>${escapeXml(row.loc)}</loc>`); if (row.lastmod) lines.push(`    <lastmod>${escapeXml(row.lastmod)}</lastmod>`); lines.push('  </url>'); }
      lines.push('</urlset>');
      await this.writeText('web/sitemap.xml', lines.join('\n') + '\n');
      await this.writeText('web/robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${base}sitemap.xml\n`);
    }

    getSeriesById(id) {
      return this.series.find(x => x.meta?.id === id) || null;
    }

    suggestNextLecture(series) {
      const lectures = series?.meta?.lectures || [];
      const numeric = lectures.map(x => Number.parseInt(x.id, 10)).filter(Number.isFinite);
      const next = numeric.length ? Math.max(...numeric) + 1 : lectures.length + 1;
      const width = Math.max(2, ...lectures.map(x => String(x.id || '').length));
      const id = String(next).padStart(width, '0');
      return { id, file: `${id}.md` };
    }

    async loadLecture(series, lecture) {
      return this.readText(`${series.base}/${lecture.file}`);
    }

    async createSeries(data) {
      const id = String(data.id || '').trim();
      const kind = ['diary','journal'].includes(data.kind) ? data.kind : 'lecture';
      const category = String(data.category || '').trim();
      if (!/^[a-z0-9][a-z0-9-]*$/.test(id)) throw new Error('Series ID는 영문 소문자/숫자/하이픈만 사용하는 것을 권장합니다.');
      if (kind === 'lecture' && !this.categories.some(x => x.slug === category)) throw new Error('알 수 없는 카테고리입니다.');
      if (this.series.some(x => x.meta?.id === id)) throw new Error('같은 Series ID가 이미 있습니다.');
      const baseRel = kind === 'lecture' ? `content/${category}/${id}` : `content/${kind}/${id}`;
      const base = `web/${baseRel}`;
      await this.getDirectory(base, true);
      const today = new Date().toISOString().slice(0, 10);
      const meta = {
        schemaVersion: 1,
        id,
        title: String(data.title || id).trim(),
        category: kind === 'lecture' ? category : undefined,
        description: String(data.description || '').trim(),
        publish: data.publish === 'draft' ? 'draft' : 'public',
        prologue: String(data.prologue || '').trim() || undefined,
        language: 'ko',
        status: 'ongoing',
        kind: kind !== 'lecture' ? kind : undefined,
        createdAt: today,
        updatedAt: today,
        lectures: []
      };
      if (!meta.kind) delete meta.kind;
      if (!meta.category) delete meta.category;
      if (!meta.prologue) delete meta.prologue;
      await this.writeJson(`${base}/meta.json`, meta);
      this.library.series = this.library.series || [];
      this.library.series.push({ path: baseRel, meta: `${baseRel}/meta.json` });
      await this.writeJson('web/library.json', this.library);
      await this.reload();
      await this.refreshSeoFiles();
      return this.getSeriesById(id);
    }

    async saveLecture({ series, id, file, title, source, dialogueSpeakers, videoUrl = '', publish = 'public', existingId = null }) {
      if (!series?.meta) throw new Error('시리즈가 선택되지 않았습니다.');
      const lectureId = String(id || '').trim();
      const filename = String(file || '').trim();
      if (!lectureId || !filename) throw new Error('Lecture ID와 파일명이 필요합니다.');
      if (!/^[^/\\]+\.md$/i.test(filename)) throw new Error('강의 파일명은 .md 파일이어야 하며 폴더 구분자를 포함할 수 없습니다.');
      const duplicate = series.meta.lectures.find(x => x.id === lectureId && x.id !== existingId);
      if (duplicate) throw new Error(`Lecture ID ${lectureId}가 이미 존재합니다.`);
      const fileDuplicate = series.meta.lectures.find(x => x.file === filename && x.id !== existingId);
      if (fileDuplicate) throw new Error(`파일 ${filename}이 이미 사용 중입니다.`);

      await this.writeText(`${series.base}/${filename}`, source.trimEnd() + '\n');
      const today = new Date().toISOString().slice(0, 10);
      let entry = existingId ? series.meta.lectures.find(x => x.id === existingId) : null;
      if (!entry) {
        entry = { id: lectureId, file: filename, title: String(title || lectureId).trim(), createdAt: today };
        if (lectureId === '00') series.meta.lectures.unshift(entry);
        else series.meta.lectures.push(entry);
      } else {
        entry.id = lectureId;
        entry.file = filename;
        entry.title = String(title || lectureId).trim();
      }
      entry.updatedAt = today;
      entry.publish = publish === 'draft' ? 'draft' : 'public';
      entry.characters = source.trim().length;
      entry.readMinutes = Math.max(1, Math.ceil(entry.characters / 550));
      const normalizedVideoUrl = normalizeYoutubeUrl(videoUrl);
      if (normalizedVideoUrl) entry.video = { type:'youtube', url:normalizedVideoUrl };
      else delete entry.video;
      series.meta.updatedAt = today;
      if (!series.meta.createdAt) series.meta.createdAt = today;
      if (dialogueSpeakers && Object.keys(dialogueSpeakers).length) series.meta.dialogueSpeakers = dialogueSpeakers;
      normalizeLectureOrder(series.meta);
      await this.writeJson(`${series.base}/meta.json`, series.meta);
      await this.reload();
      await this.refreshSeoFiles();
      return this.getSeriesById(series.meta.id);
    }


    async deleteLecture(series, lectureId) {
      if (!series?.meta) throw new Error('시리즈가 선택되지 않았습니다.');
      const index = (series.meta.lectures || []).findIndex(x => String(x.id) === String(lectureId));
      if (index < 0) throw new Error('삭제할 강의를 찾지 못했습니다.');
      const lecture = series.meta.lectures[index];
      const dir = await this.getDirectory(series.base, false);
      await dir.removeEntry(lecture.file);
      series.meta.lectures.splice(index, 1);
      series.meta.updatedAt = new Date().toISOString().slice(0, 10);
      normalizeLectureOrder(series.meta);
      await this.writeJson(`${series.base}/meta.json`, series.meta);
      await this.reload();
      await this.refreshSeoFiles();
      return this.getSeriesById(series.meta.id);
    }


    async loadAbout() {
      try { return await this.readJson('web/about.json'); }
      catch (_) { return { author:'저자', bio:'', libraryTitle:'해체된 의미의 서재', libraryDescription:'', manifesto:[] }; }
    }

    async saveAbout(data) {
      const payload = {
        author: String(data.author || '저자').trim(),
        bio: String(data.bio || '').trim(),
        libraryTitle: String(data.libraryTitle || '해체된 의미의 서재').trim(),
        libraryDescription: String(data.libraryDescription || '').trim(),
        manifesto: Array.isArray(data.manifesto) ? data.manifesto.map(x => String(x)) : []
      };
      await this.writeJson('web/about.json', payload);
      return payload;
    }

    async updateSeriesMetadata(series, data) {
      if (!series?.meta) throw new Error('시리즈가 선택되지 않았습니다.');
      series.meta.title = String(data.title || series.meta.title || series.meta.id).trim();
      series.meta.description = String(data.description || '').trim();
      series.meta.publish = data.publish === 'draft' ? 'draft' : 'public';
      const prologue = String(data.prologue || '').trim();
      if (prologue.length > 500) throw new Error('프롤로그는 500자 이하로 작성하세요.');
      if (prologue) series.meta.prologue = prologue; else delete series.meta.prologue;
      if (data.cover === null) delete series.meta.cover;
      else if (typeof data.cover === 'string' && data.cover) series.meta.cover = data.cover;
      if (data.bookIntroAudio === null) delete series.meta.bookIntroAudio;
      else if (typeof data.bookIntroAudio === 'string' && data.bookIntroAudio) series.meta.bookIntroAudio = data.bookIntroAudio;
      series.meta.updatedAt = new Date().toISOString().slice(0, 10);
      normalizeLectureOrder(series.meta);
      await this.writeJson(`${series.base}/meta.json`, series.meta);
      await this.reload();
      await this.refreshSeoFiles();
      return this.getSeriesById(series.meta.id);
    }

    async saveLectureImageAsset(series, file) {
      if (!series?.meta) throw new Error('시리즈가 선택되지 않았습니다.');
      const extMatch = /\.(png|jpe?g|webp|gif|avif)$/i.exec(file.name || '');
      if (!extMatch) throw new Error('본문 이미지는 PNG/JPG/WebP/GIF/AVIF 파일을 사용하세요.');
      const ext = extMatch[1].toLowerCase().replace('jpeg', 'jpg');
      const bytes = await file.arrayBuffer();
      const digest = await crypto.subtle.digest('SHA-256', bytes);
      const hex = [...new Uint8Array(digest)].slice(0, 6).map(x => x.toString(16).padStart(2, '0')).join('');
      const filename = `img-${hex}.${ext}`;
      await this.getDirectory(`${series.base}/assets`, true);
      const handle = await this.getFileHandle(`${series.base}/assets/${filename}`, true);
      const writable = await handle.createWritable();
      await writable.write(bytes);
      await writable.close();
      return `assets/${filename}`;
    }

    async saveCoverAsset(series, file) {
      if (!series?.meta) throw new Error('시리즈가 선택되지 않았습니다.');
      const extMatch = /\.(png|jpe?g|webp)$/i.exec(file.name || '');
      const ext = extMatch ? extMatch[1].toLowerCase().replace('jpeg', 'jpg') : 'webp';
      const filename = `cover.${ext}`;
      await this.getDirectory(`${series.base}/assets`, true);
      await this.writeFile(`${series.base}/assets/${filename}`, file);
      return `assets/${filename}`;
    }

    async saveBookIntroAsset(series, file) {
      if (!series?.meta) throw new Error('시리즈가 선택되지 않았습니다.');
      if (!/\.wav$/i.test(file?.name || '')) throw new Error('책 진입 음성은 WAV 파일을 사용하세요.');
      const filename = 'book-intro.wav';
      await this.getDirectory(`${series.base}/assets`, true);
      await this.writeFile(`${series.base}/assets/${filename}`, file);
      return `assets/${filename}`;
    }

    async saveSpeakerAsset(series, speakerId, file) {
      const extMatch = /\.(png|jpe?g|webp|gif)$/i.exec(file.name || '');
      const ext = extMatch ? extMatch[1].toLowerCase().replace('jpeg', 'jpg') : 'png';
      const rawSpeaker = String(speakerId || 'speaker').trim();

      // Prefer a readable ASCII id when possible. For Korean/Japanese/etc. speaker
      // ids, the old regexp collapsed every name to '-' and caused all thumbnails
      // to overwrite the same assets/-.webp file. Use a deterministic Unicode hash
      // fallback so every distinct speaker gets a stable, collision-resistant name.
      let safeSpeaker = rawSpeaker.toLowerCase()
        .replace(/[^a-z0-9_-]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .replace(/-{2,}/g, '-');

      if (!safeSpeaker) {
        let hash = 2166136261;
        for (const ch of rawSpeaker) {
          hash ^= ch.codePointAt(0);
          hash = Math.imul(hash, 16777619) >>> 0;
        }
        safeSpeaker = `speaker-${hash.toString(16).padStart(8, '0')}`;
      }

      const filename = `${safeSpeaker}.${ext}`;
      await this.getDirectory(`${series.base}/assets`, true);
      await this.writeFile(`${series.base}/assets/${filename}`, file);
      return `assets/${filename}`;
    }
  }

  globalThis.WizardRepository = { Repository, ensurePermission };
})();
