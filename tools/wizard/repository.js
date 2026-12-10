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
      try { await this.refreshObservatoryStats(); } catch (error) { console.warn('관측소 통계 갱신 실패:',error); }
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

    async refreshObservatoryStats() {
      const Model = globalThis.NocturnObservatoryCore;
      if (!Model) throw new Error('observatory-core.js를 불러오지 못했습니다.');
      let previous = null;
      try { previous = await this.readJson('web/observatory-data.json'); } catch (_) {}
      const oldCache = previous?.contentCache || {};
      const contentCache = {};
      const items = this.series.filter(x => Model.publicSeries(x.meta)).map(x => ({meta:x.meta,base:x.base,charCounts:{}}));
      const jobs=[];
      for (const item of items) for (const lecture of Model.publicLectures(item.meta)) {
        if (!lecture.file || /[\\/]/.test(lecture.file)) continue;
        jobs.push({item,lecture,path:`${item.base}/${lecture.file}`});
      }
      let cursor=0;
      let missing=0;
      const worker=async()=>{
        while (cursor<jobs.length) {
          const job=jobs[cursor++];
          try {
            const handle=await this.getFileHandle(job.path,false);
            const file=await handle.getFile();
            const stamp=`${file.size}:${file.lastModified}`;
            const old=oldCache[job.path];
            const count=(old && old.stamp===stamp && Number.isFinite(old.chars))
              ? old.chars : Model.visibleCharacters(await file.text());
            contentCache[job.path]={stamp,chars:count};
            job.item.charCounts[job.lecture.file]=count;
          } catch (_) { missing++; }
        }
      };
      await Promise.all(Array.from({length:Math.min(jobs.length,6)},()=>worker()));
      const today=new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Seoul'});
      const data=Model.snapshot({items,categories:this.categories,previous,today});
      data.contentCache=contentCache; // Reuse unchanged files on the next save.
      if (missing) data.missingLectures=missing;
      await this.writeJson('web/observatory-data.json',data);
      return data;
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


    async deleteSeries(series) {
      if (!this.root || !series?.meta?.id) throw new Error('삭제할 책을 선택하세요.');
      const entry = (this.library?.series || []).find(x => x.path === series.entry?.path);
      if (!entry) throw new Error('서가에 등록된 책을 찾지 못했습니다.');
      const baseParts = parts(series.base);
      if (baseParts.length !== 4 || baseParts[0] !== 'web' || baseParts[1] !== 'content' || !['diary','journal'].includes(baseParts[2]) && !this.categories.some(c => c.slug === baseParts[2])) throw new Error('책 폴더 위치가 예상과 다릅니다. 삭제를 중단합니다.');
      const parent = await this.getDirectory(baseParts.slice(0, -1).join('/'), false);
      // Remove the actual folder; otherwise the automatic library indexer restores it.
      await parent.removeEntry(baseParts.at(-1), { recursive:true });
      this.library.series = this.library.series.filter(x => x.path !== entry.path);
      await this.writeJson('web/library.json', this.library);
      await this.reload();
      await this.refreshSeoFiles();
      return true;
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

    _cleanupProjection(source) {
      const out = [];
      const ranges = [];
      const push = (text, start, end) => {
        for (const ch of String(text || '')) { out.push(ch); ranges.push({ start, end }); }
      };
      for (let i = 0; i < source.length;) {
        const rest = source.slice(i);
        const link = /^!?\[([^\]\n]*)\]\(([^)\n]*)\)/.exec(rest);
        if (link) { push(link[1], i, i + link[0].length); i += link[0].length; continue; }
        const auto = /^<((?:https?:\/\/|mailto:)[^>]+)>/.exec(rest);
        if (auto) { push(auto[1], i, i + auto[0].length); i += auto[0].length; continue; }
        const entity = /^&(?:#x[0-9a-f]+|#\d+|nbsp);/i.exec(rest);
        if (entity) { push(' ', i, i + entity[0].length); i += entity[0].length; continue; }
        const ch = source[i];
        if ('*_~`'.includes(ch)) { i++; continue; }
        if ((ch === '#' || ch === '>') && (i === 0 || source[i-1] === '\n')) { i++; if (source[i] === ' ') i++; continue; }
        push(ch, i, i + 1); i++;
      }
      let text = '', map = [], inSpace = false;
      for (let i = 0; i < out.length; i++) {
        const ch = out[i];
        if (/\s/.test(ch)) {
          if (!inSpace && text.length) { text += ' '; map.push(ranges[i]); }
          inSpace = true;
        } else { text += ch; map.push(ranges[i]); inSpace = false; }
      }
      if (text.endsWith(' ')) { text = text.slice(0,-1); map.pop(); }
      return { text, map };
    }

    _cleanupProjectedMatches(source, selected) {
      const needle = String(selected || '').replace(/\s+/g, ' ').trim();
      if (!needle) return [];
      const projected = this._cleanupProjection(source);
      const matches = [];
      for (let pos = projected.text.indexOf(needle); pos >= 0; pos = projected.text.indexOf(needle, pos + Math.max(1, needle.length))) {
        const first = projected.map[pos], last = projected.map[pos + needle.length - 1];
        if (first && last) matches.push({ start:first.start, end:last.end });
      }
      const unique=[]; const seen=new Set();
      for(const m of matches){const key=`${m.start}:${m.end}`;if(!seen.has(key)){seen.add(key);unique.push(m);}}
      return unique;
    }

    _editorialContextScore(source, match, item) {
      const normalize = value => this._cleanupProjection(String(value || '')).text.replace(/\s+/g, ' ').trim();
      const before = normalize(item?.before), after = normalize(item?.after);
      const left = normalize(source.slice(Math.max(0, match.start - 500), match.start));
      const right = normalize(source.slice(match.end, Math.min(source.length, match.end + 500)));
      let score = 0;
      if (before) {
        const tail = before.slice(-80);
        for (let n = Math.min(tail.length, left.length); n >= 8; n--) { if (left.endsWith(tail.slice(-n))) { score += n; break; } }
      }
      if (after) {
        const head = after.slice(0, 80);
        for (let n = Math.min(head.length, right.length); n >= 8; n--) { if (right.startsWith(head.slice(0, n))) { score += n; break; } }
      }
      return score;
    }

    _locateEditorialSelection(source, item) {
      const selected = String(item?.text || '').replace(/\s+/g, ' ').trim();
      if (!selected) throw new Error('선택 문자열이 비어 있습니다.');
      let matches = this._cleanupProjectedMatches(source, selected);
      if (!matches.length) {
        const exact=[]; const raw=String(item?.text||'').trim();
        for(let pos=source.indexOf(raw); raw && pos>=0; pos=source.indexOf(raw,pos+Math.max(1,raw.length))) exact.push({start:pos,end:pos+raw.length});
        matches=exact;
      }
      if (!matches.length) throw new Error('원문에서 선택 문자열을 찾지 못했습니다. Reader 렌더링과 Markdown 원문이 다를 수 있습니다.');
      if (matches.length === 1) return matches[0];
      const ranked=matches.map(m=>({m,score:this._editorialContextScore(source,m,item)})).sort((a,b)=>b.score-a.score);
      if(ranked[0]?.score>0 && (!ranked[1] || ranked[0].score>ranked[1].score)) return ranked[0].m;
      throw new Error(`같은 후보가 ${matches.length}곳에 있어 자동 적용하지 않았습니다. 원문에서 직접 확인하세요.`);
    }

    async applyEditorialItem(item) {
      if (!this.root) throw new Error('Repository를 먼저 연결하세요.');
      const series = this.getSeriesById(item?.seriesId);
      if (!series?.meta) throw new Error(`시리즈를 찾지 못했습니다: ${item?.seriesId || '?'}`);
      const lecture = (series.meta.lectures || []).find(x => String(x.id) === String(item?.lectureId));
      if (!lecture) throw new Error(`강의를 찾지 못했습니다: ${item?.lectureId || '?'}`);
      const source = await this.loadLecture(series, lecture);
      const type = item?.type || 'delete';
      const match = this._locateEditorialSelection(source, item);
      let next = source;

      if (type === 'delete') {
        let {start,end}=match;
        while (start > 0 && '*_~`'.includes(source[start - 1])) start--;
        while (end < source.length && '*_~`'.includes(source[end])) end++;
        next = source.slice(0,start) + source.slice(end);
        next = next.replace(/^[ \t]*(?:&#x20;|&#32;|&nbsp;)[ \t]*\r?$/gmi, '').replace(/\n[ \t]+\n/g, '\n\n').replace(/\n{4,}/g, '\n\n\n');
      } else if (type === 'replace') {
        const replacement=String(item?.replacement||'').trim();
        if(!replacement) throw new Error('교체할 문장이 비어 있습니다.');
        next=source.slice(0,match.start)+replacement+source.slice(match.end);
      } else if (type === 'image') {
        const url=String(item?.url||'').trim();
        if(!/^https?:\/\//i.test(url)) throw new Error('이미지 URL이 올바르지 않습니다.');
        const beforeBoundary=source.lastIndexOf('\n\n',match.start);
        const markerBefore=source.lastIndexOf(']]\n',match.start);
        const paraStart=Math.max(beforeBoundary<0?0:beforeBoundary+2,markerBefore<0?0:markerBefore+3);
        let paraEnd=source.indexOf('\n\n',match.end);
        const endMarker=source.indexOf('\n[[END]]',match.end);
        if(paraEnd<0 || (endMarker>=0 && endMarker<paraEnd)) paraEnd=endMarker>=0?endMarker:source.length;
        if(paraEnd<match.end || paraStart>match.start) throw new Error('문단 위치를 안전하게 판별하지 못했습니다. 원문에서 직접 삽입하세요.');
        const embed=`![](${url})`;
        next=source.slice(0,paraEnd).replace(/[ \t]+$/,'')+`\n\n${embed}`+source.slice(paraEnd);
        next=next.replace(/\n{4,}/g,'\n\n\n');
      } else if (type === 'block') {
        const blockType=String(item?.blockType||'').toUpperCase();
        const allowed=new Set(['NORMAL','FOCUS','FAST','SIDE','STOP']);
        if(!allowed.has(blockType)) throw new Error(`지원하지 않는 블록 유형입니다: ${blockType}`);
        const re=/\[\[([A-Z]+)(?:\|[^\]]*)?\]\]/g;
        let last=null,m;
        while((m=re.exec(source)) && m.index<match.start) last={index:m.index,end:m.index+m[0].length,type:m[1],raw:m[0]};
        if(!last || last.type==='END') throw new Error('선택 문장이 Nocturn 블록 안에 있지 않습니다.');
        const endMarker=source.indexOf('[[END]]',match.end);
        if(endMarker<0 || endMarker<last.end) throw new Error('블록의 끝을 찾지 못했습니다.');
        next=source.slice(0,last.index)+`[[${blockType}]]`+source.slice(last.end);
      } else {
        throw new Error(`알 수 없는 Editorial 작업입니다: ${type}`);
      }

      await this.writeText(`${series.base}/${lecture.file}`, next.trimEnd() + '\n');
      const today = new Date().toISOString().slice(0, 10);
      lecture.updatedAt = today;
      lecture.characters = next.trim().length;
      lecture.readMinutes = Math.max(1, Math.ceil(lecture.characters / 550));
      series.meta.updatedAt = today;
      await this.writeJson(`${series.base}/meta.json`, series.meta);
      await this.reload();
      await this.refreshSeoFiles();
      return { seriesId: series.meta.id, lectureId: lecture.id, file: lecture.file, type };
    }

    async applyCleanupItem(item) { return this.applyEditorialItem({...item,type:item?.type||'delete'}); }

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
