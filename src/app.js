(function () {
  'use strict';

  const { Languages, Schema, SRS, Dedup, DictionaryAdapter, Importer, Exporter, Quiz, Storage, SyntheticData } = window.UMV;

  const state = {
    entries: [],
    customLanguages: {},
    settings: {
      theme: 'light',
      externalDictApproved: false
    },
    activeTab: 'vocab',
    filters: {
      search: '',
      language: 'all',
      tag: 'all',
      reviewStatus: 'all'
    },
    study: {
      queue: [],
      index: 0,
      flipped: false,
      answered: false,
      currentMcq: null,
      typingFeedback: null
    },
    importSession: null
  };

  let langRegistry = new Languages.LanguageRegistry();
  const dictAdapter = new DictionaryAdapter.DictionaryAdapter();
  const storage = new Storage.LocalStorageManager();

  async function initApp() {
    await storage.init();
    const saved = await storage.loadState();

    if (saved && Array.isArray(saved.entries) && saved.entries.length > 0) {
      state.entries = saved.entries.map((e) => Schema.createLexemeEntry(e));
      state.customLanguages = saved.customLanguages || {};
      state.settings = Object.assign(state.settings, saved.settings || {});
    } else {
      state.entries = SyntheticData.getSyntheticDataset();
      await persist();
    }

    langRegistry = new Languages.LanguageRegistry(state.customLanguages);
    dictAdapter.setExternalApproval(state.settings.externalDictApproved);
    document.documentElement.setAttribute('data-theme', state.settings.theme);

    bindEvents();
    refreshAllUI();
  }

  async function persist() {
    await storage.saveState({
      entries: state.entries,
      customLanguages: state.customLanguages,
      settings: state.settings
    });
  }

  function refreshAllUI() {
    updateNavBadges();
    populateLanguageSelects();
    populateTagSelects();
    renderVocabGrid();
    renderStatsDashboard();
    renderSettingsPanel();
  }

  function updateNavBadges() {
    const stats = SRS.computeStats(state.entries);
    document.getElementById('nav-total-count').textContent = stats.totalWords;
    document.getElementById('nav-due-count').textContent = stats.dueCount;

    const bannerBtn = document.getElementById('btn-approve-all-review');
    if (stats.needsReviewCount > 0) {
      bannerBtn.classList.remove('hidden');
      document.getElementById('banner-review-count').textContent = stats.needsReviewCount;
    } else {
      bannerBtn.classList.add('hidden');
    }
  }

  function populateLanguageSelects() {
    const langs = langRegistry.getAll();
    const selectConfigs = [
      { id: 'filter-lang', includeAll: true, allLabel: '전체 언어' },
      { id: 'study-lang', includeAll: true, allLabel: '전체 언어' },
      { id: 'import-default-lang', includeAll: true, allLabel: '자동 감지 (문자셋)' },
      { id: 'edit-lang', includeAll: false }
    ];

    selectConfigs.forEach(({ id, includeAll, allLabel }) => {
      const el = document.getElementById(id);
      if (!el) return;
      const prev = el.value;
      el.innerHTML = '';
      if (includeAll) {
        const opt = document.createElement('option');
        opt.value = id === 'import-default-lang' ? 'auto' : 'all';
        opt.textContent = allLabel;
        el.appendChild(opt);
      }
      langs.forEach((l) => {
        const opt = document.createElement('option');
        opt.value = l.code;
        opt.textContent = `${l.name} (${l.code})`;
        el.appendChild(opt);
      });
      if (prev && Array.from(el.options).some((o) => o.value === prev)) {
        el.value = prev;
      }
    });
  }

  function populateTagSelects() {
    const tagSet = new Set();
    state.entries.forEach((e) => (e.tags || []).forEach((t) => tagSet.add(t)));
    const tags = Array.from(tagSet).sort();

    ['filter-tag', 'study-tag'].forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      const prev = el.value;
      el.innerHTML = '<option value="all">전체 분야/태그</option>';
      tags.forEach((t) => {
        const opt = document.createElement('option');
        opt.value = t;
        opt.textContent = `#${t}`;
        el.appendChild(opt);
      });
      if (prev && Array.from(el.options).some((o) => o.value === prev)) {
        el.value = prev;
      }
    });
  }

  function getFilteredEntries() {
    const q = state.filters.search.trim().toLowerCase();
    return state.entries.filter((entry) => {
      if (state.filters.language !== 'all' && entry.language !== state.filters.language) return false;
      if (state.filters.tag !== 'all' && !(entry.tags || []).includes(state.filters.tag)) return false;
      if (state.filters.reviewStatus !== 'all' && entry.reviewStatus !== state.filters.reviewStatus) return false;
      if (!q) return true;

      const haystack = [
        entry.lemma,
        entry.pronunciation,
        entry.etymologyNote,
        ...(entry.senses || []).map((s) => `${s.meaning} ${s.pos} ${s.example}`),
        ...(entry.inflections || []).map((i) => `${i.form} ${i.grammarTag}`),
        ...(entry.tags || [])
      ].join(' ').toLowerCase();

      return haystack.includes(q);
    });
  }

  function renderVocabGrid() {
    const grid = document.getElementById('vocab-grid');
    const items = getFilteredEntries();

    if (items.length === 0) {
      grid.innerHTML = '<div class="card"><p class="muted">조건에 일치하는 어휘가 없습니다. 새 어휘를 추가하거나 Excel/CSV 파일을 가져오세요.</p></div>';
      return;
    }

    grid.innerHTML = items.map((entry) => {
      const isReview = entry.reviewStatus === 'auto_needs_review';
      const sensesHtml = (entry.senses || []).map((s) => `
        <li>
          ${s.pos ? `<span class="pos-pill">${escapeHtml(s.pos)}</span>` : ''}
          <strong>${escapeHtml(s.meaning)}</strong>
          ${s.example ? `<div class="example-box"><div>${escapeHtml(s.example)}</div>${s.exampleTranslation ? `<small>${escapeHtml(s.exampleTranslation)}</small>` : ''}</div>` : ''}
        </li>
      `).join('');

      const infHtml = (entry.inflections || []).length > 0
        ? `<div class="inflection-wrap">${entry.inflections.map((inf) => `<span class="inf-chip">${escapeHtml(inf.form)} · ${escapeHtml(inf.grammarTag)}</span>`).join('')}</div>`
        : '';

      const tagHtml = (entry.tags || []).length > 0
        ? `<div class="tag-wrap">${entry.tags.map((t) => `<span class="tag-chip">#${escapeHtml(t)}</span>`).join('')}</div>`
        : '';

      return `
        <article class="lex-card ${isReview ? 'needs-review' : ''}" data-id="${entry.id}">
          <div>
            <div class="lex-header">
              <div>
                <h3 class="lex-title">
                  ${escapeHtml(entry.lemma)}
                  ${entry.homonymIndex > 1 ? `<span class="homonym-sup">동음이의 ${entry.homonymIndex}</span>` : ''}
                </h3>
                ${entry.pronunciation ? `<div class="pronunciation">${escapeHtml(entry.pronunciation)}</div>` : ''}
                ${entry.etymologyNote ? `<div class="etymology">${escapeHtml(entry.etymologyNote)}</div>` : ''}
              </div>
              <span class="lang-badge">${escapeHtml(entry.language)}</span>
            </div>

            <ol class="sense-list">${sensesHtml}</ol>
            ${infHtml}
            <div class="mt-05">${tagHtml}</div>
          </div>

          <div class="provenance-bar">
            <div>
              <span class="status-badge ${isReview ? 'status-review' : 'status-verified'}">
                ${isReview ? '⚠️ 자동보완·검토필요' : '✅ 검증완료'}
              </span>
              <span class="muted"> (${escapeHtml(entry.provenance?.source || 'manual')})</span>
            </div>
            <div class="flex-gap">
              ${isReview ? `<button class="btn btn-xs btn-secondary" data-action="approve" data-id="${entry.id}">승인</button>` : ''}
              <button class="btn btn-xs btn-outline" data-action="edit" data-id="${entry.id}">수정</button>
              <button class="btn btn-xs btn-ghost" data-action="delete" data-id="${entry.id}">삭제</button>
            </div>
          </div>
        </article>
      `;
    }).join('');
  }

  /* ================= STUDY & QUIZ ================= */
  function startStudySession() {
    const filters = {
      language: document.getElementById('study-lang').value,
      tag: document.getElementById('study-tag').value,
      dueOnly: document.getElementById('study-due-only').checked
    };
    state.study.queue = Quiz.buildStudyQueue(state.entries, filters);
    state.study.index = 0;
    state.study.flipped = false;
    state.study.answered = false;
    state.study.currentMcq = null;
    state.study.typingFeedback = null;
    renderStudyStage();
  }

  function renderStudyStage() {
    const stage = document.getElementById('study-stage');
    const mode = document.getElementById('study-mode').value;
    const direction = document.getElementById('study-direction').value;

    if (state.study.queue.length === 0) {
      stage.innerHTML = `
        <div class="flashcard">
          <h3>🎉 학습할 어휘가 없거나 복습 예정 단어를 모두 마쳤습니다!</h3>
          <p class="muted">'복습 예정(Due)만' 체크를 해제하면 전체 단어장으로 자유 연습을 진행할 수 있습니다.</p>
        </div>
      `;
      return;
    }

    if (state.study.index >= state.study.queue.length) {
      stage.innerHTML = `
        <div class="flashcard">
          <h3>🏆 세션 완료! (${state.study.queue.length}개 학습)</h3>
          <p class="muted">SM-2 간격 반복 일정과 오답 통계가 로컬에 자동 반영되었습니다.</p>
          <div><button id="btn-restart-session" class="btn btn-primary">다시 시작</button></div>
        </div>
      `;
      document.getElementById('btn-restart-session').onclick = startStudySession;
      return;
    }

    const entry = state.study.queue[state.study.index];
    const progressText = `${state.study.index + 1} / ${state.study.queue.length} · [${entry.language.toUpperCase()}]`;

    if (mode === 'flashcard') {
      const isFrontTarget = direction === 'target_to_ko';
      const frontText = isFrontTarget
        ? `${escapeHtml(entry.lemma)}${entry.homonymIndex > 1 ? ` (${entry.homonymIndex})` : ''}`
        : escapeHtml(Schema.getPrimaryMeaning(entry));

      const backHtml = `
        <div class="divider"></div>
        <div><strong>${escapeHtml(entry.lemma)}</strong> ${entry.pronunciation ? `<span class="pronunciation">${escapeHtml(entry.pronunciation)}</span>` : ''}</div>
        <ol class="sense-list" style="text-align:left; max-width:520px; margin:0.5rem auto;">
          ${(entry.senses || []).map((s) => `<li><span class="pos-pill">${escapeHtml(s.pos || '어휘')}</span> ${escapeHtml(s.meaning)}${s.example ? `<div class="example-box">${escapeHtml(s.example)}</div>` : ''}</li>`).join('')}
        </ol>
        ${(entry.inflections || []).length ? `<div class="inflection-wrap" style="justify-content:center;">${entry.inflections.map((i) => `<span class="inf-chip">${escapeHtml(i.form)} (${escapeHtml(i.grammarTag)})</span>`).join('')}</div>` : ''}
        <div class="rating-grid">
          <button class="btn btn-danger" data-rate="1">1 · 다시 (1일)</button>
          <button class="btn btn-warning" data-rate="3">2 · 어려움</button>
          <button class="btn btn-primary" data-rate="4">3 · 보통 (Good)</button>
          <button class="btn btn-secondary" data-rate="5">4 · 쉬움 (Easy)</button>
        </div>
      `;

      stage.innerHTML = `
        <div class="flashcard">
          <div class="muted">${progressText} · 오답누적 ${entry.srs?.lapses || 0}회</div>
          <div class="flashcard-word">${frontText}</div>
          ${entry.etymologyNote && isFrontTarget ? `<div class="etymology">${escapeHtml(entry.etymologyNote)}</div>` : ''}
          ${!state.study.flipped
            ? `<div><button id="btn-flip-card" class="btn btn-outline">정답 및 다의어·굴절형 확인</button></div>`
            : backHtml}
        </div>
      `;

      if (!state.study.flipped) {
        document.getElementById('btn-flip-card').onclick = () => {
          state.study.flipped = true;
          renderStudyStage();
        };
      } else {
        stage.querySelectorAll('[data-rate]').forEach((btn) => {
          btn.onclick = () => applySrsRating(entry, Number(btn.dataset.rate));
        });
      }
    } else if (mode === 'mcq') {
      if (!state.study.currentMcq) {
        state.study.currentMcq = Quiz.generateMultipleChoiceQuestion(entry, state.entries, direction);
      }
      const q = state.study.currentMcq;
      stage.innerHTML = `
        <div class="flashcard">
          <div class="muted">${progressText} · 객관식 퀴즈</div>
          <div class="flashcard-word">${escapeHtml(q.prompt)}</div>
          <div class="pronunciation">${escapeHtml(q.subPrompt)}</div>
          <div class="mcq-options">
            ${q.options.map((opt) => `<button class="mcq-btn" data-opt="${escapeHtml(opt)}">${escapeHtml(opt)}</button>`).join('')}
          </div>
          <div id="mcq-next-wrap" class="hidden mt-1">
            <button id="btn-mcq-next" class="btn btn-primary">다음 문제 →</button>
          </div>
        </div>
      `;

      stage.querySelectorAll('.mcq-btn').forEach((btn) => {
        btn.onclick = async () => {
          if (state.study.answered) return;
          state.study.answered = true;
          const chosen = btn.dataset.opt;
          const isCorrect = chosen === q.correctAnswer;

          stage.querySelectorAll('.mcq-btn').forEach((b) => {
            if (b.dataset.opt === q.correctAnswer) b.classList.add('correct');
            else if (b === btn && !isCorrect) b.classList.add('wrong');
          });

          entry.srs = SRS.reviewCard(entry.srs, isCorrect ? 4 : 1);
          await persist();
          updateNavBadges();
          document.getElementById('mcq-next-wrap').classList.remove('hidden');
          document.getElementById('btn-mcq-next').onclick = advanceStudyQueue;
        };
      });
    } else if (mode === 'typing') {
      const promptText = direction === 'ko_to_target'
        ? Schema.getPrimaryMeaning(entry)
        : `${entry.lemma}${entry.homonymIndex > 1 ? ` (${entry.homonymIndex})` : ''}`;

      stage.innerHTML = `
        <div class="flashcard">
          <div class="muted">${progressText} · 직접 입력 퀴즈</div>
          <div class="flashcard-word">${escapeHtml(promptText)}</div>
          <div class="etymology">${direction === 'ko_to_target' ? `목표 언어: ${langRegistry.get(entry.language).name}` : '한국어 뜻을 입력하세요'}</div>
          <form id="form-typing-quiz" class="input-group mt-1">
            <input type="text" id="input-typing-answer" class="input" placeholder="정답 입력 후 Enter..." autocomplete="off" required />
            <button type="submit" class="btn btn-primary">제출</button>
          </form>
          <div id="typing-result-box" class="mt-1"></div>
        </div>
      `;

      const inputEl = document.getElementById('input-typing-answer');
      inputEl.focus();
      document.getElementById('form-typing-quiz').onsubmit = async (e) => {
        e.preventDefault();
        if (state.study.answered) {
          advanceStudyQueue();
          return;
        }
        state.study.answered = true;
        const evalRes = Quiz.evaluateTypedAnswer(inputEl.value, entry, direction, langRegistry);
        entry.srs = SRS.reviewCard(entry.srs, evalRes.isCorrect ? 4 : 1);
        await persist();
        updateNavBadges();

        const resBox = document.getElementById('typing-result-box');
        resBox.innerHTML = `
          <div class="${evalRes.isCorrect ? 'candidate-box' : 'warning-box'}">
            <strong>${evalRes.isCorrect ? '✅ 정답입니다!' : '❌ 오답입니다.'}</strong>
            <div>기준 정답: <b>${escapeHtml(evalRes.expected)}</b></div>
            ${evalRes.note ? `<div><small>${escapeHtml(evalRes.note)}</small></div>` : ''}
          </div>
          <button id="btn-typing-next" class="btn btn-primary mt-1">다음 문제 →</button>
        `;
        document.getElementById('btn-typing-next').onclick = advanceStudyQueue;
      };
    }
  }

  async function applySrsRating(entry, quality) {
    entry.srs = SRS.reviewCard(entry.srs, quality);
    await persist();
    updateNavBadges();
    advanceStudyQueue();
  }

  function advanceStudyQueue() {
    state.study.index += 1;
    state.study.flipped = false;
    state.study.answered = false;
    state.study.currentMcq = null;
    renderStudyStage();
  }

  /* ================= IMPORT & AUTO MAPPING ================= */
  async function handleFileUpload(file) {
    if (!file) return;
    const ext = file.name.split('.').pop().toLowerCase();
    const logEl = document.getElementById('import-result-log');
    logEl.innerHTML = '';

    try {
      if (ext === 'xlsx') {
        const buf = await file.arrayBuffer();
        const workbook = await Importer.parseXlsxArrayBuffer(buf);
        state.importSession = {
          fileName: file.name,
          source: 'excel_import',
          workbook,
          activeSheet: workbook.sheetNames[0]
        };
        const sheetBox = document.getElementById('sheet-selector-box');
        const sheetSelect = document.getElementById('xlsx-sheet-select');
        sheetBox.classList.remove('hidden');
        sheetSelect.innerHTML = workbook.sheetNames.map((s) => `<option value="${escapeHtml(s)}">${escapeHtml(s)}</option>`).join('');
        renderMappingTable(workbook.sheets[workbook.sheetNames[0]]);
      } else if (ext === 'csv' || ext === 'tsv') {
        const text = await file.text();
        const parsed = Importer.parseDelimitedText(text);
        state.importSession = {
          fileName: file.name,
          source: 'csv_import',
          singleTable: parsed
        };
        document.getElementById('sheet-selector-box').classList.add('hidden');
        renderMappingTable(parsed);
      } else if (ext === 'json') {
        const text = await file.text();
        const rawJson = JSON.parse(text);
        const arr = Array.isArray(rawJson) ? rawJson : (rawJson.entries || rawJson.data?.entries || []);
        const imported = arr.map((item) => Schema.createLexemeEntry(Object.assign({}, item, { source: 'json_import' })));
        mergeImportedEntries(imported, 'merge_sense', false);
      } else {
        throw new Error('지원하지 않는 파일 형식입니다. (.xlsx, .csv, .tsv, .json 지원)');
      }
    } catch (err) {
      logEl.innerHTML = `<div class="warning-box">가져오기 오류: ${escapeHtml(err.message)}</div>`;
    }
  }

  function renderMappingTable(tableData) {
    const box = document.getElementById('mapping-preview-box');
    const container = document.getElementById('mapping-table-container');
    if (!tableData || !tableData.headers || tableData.headers.length === 0) {
      container.innerHTML = '<p class="muted">데이터 행이 없습니다.</p>';
      box.classList.remove('hidden');
      return;
    }

    const mapping = Importer.autoMapColumns(tableData.headers);
    state.importSession.currentMapping = mapping;
    state.importSession.currentRecords = tableData.records;

    const fieldOptions = [
      ['', '(매핑 안 함)'],
      ['lemma', '표제어 (lemma)'],
      ['meaning', '뜻 / 의미 (meaning)'],
      ['language', '언어 코드 (language)'],
      ['pronunciation', '발음 / 강세 (pronunciation)'],
      ['pos', '품사 (pos)'],
      ['example', '예문 (example)'],
      ['exampleTranslation', '예문 해석 (exampleTranslation)'],
      ['homonymIndex', '동음이의 번호 (homonymIndex)'],
      ['inflections', '굴절형 (inflections)'],
      ['tags', '분야별 태그 (tags)'],
      ['ko', '한국어 번역 (ko)'],
      ['en', '영어 번역 (en)'],
      ['ru', '러시아어 번역 (ru)'],
      ['ja', '일본어 번역 (ja)']
    ];

    const sampleRow = tableData.records[0] || {};
    container.innerHTML = `
      <table>
        <thead>
          <tr>
            <th>원본 열 이름</th>
            <th>샘플 데이터 (1행)</th>
            <th>자동 매핑 대상 필드</th>
            <th>매핑 신뢰도</th>
          </tr>
        </thead>
        <tbody>
          ${tableData.headers.map((h) => {
            const m = mapping[h] || { field: '', confidence: 'unmapped' };
            return `
              <tr>
                <td><strong>${escapeHtml(h)}</strong></td>
                <td>${escapeHtml(sampleRow[h] || '')}</td>
                <td>
                  <select class="select map-select" data-header="${escapeHtml(h)}">
                    ${fieldOptions.map(([val, label]) => `<option value="${val}" ${m.field === val ? 'selected' : ''}>${label}</option>`).join('')}
                  </select>
                </td>
                <td>${m.confidence === 'high' ? '🟢 정확 일치' : m.confidence === 'medium' ? '🟡 유사 추정' : '⚪ 미매핑'}</td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>
      <p class="muted mt-05">총 ${tableData.records.length}개 행 감지됨</p>
    `;

    container.querySelectorAll('.map-select').forEach((sel) => {
      sel.onchange = () => {
        state.importSession.currentMapping[sel.dataset.header] = { field: sel.value, confidence: 'manual' };
      };
    });

    box.classList.remove('hidden');
  }

  async function executeImport() {
    if (!state.importSession) return;
    const rawEntries = Importer.buildEntriesFromMappedRows(
      state.importSession.currentRecords,
      state.importSession.currentMapping,
      {
        defaultLanguage: document.getElementById('import-default-lang').value,
        source: state.importSession.source,
        defaultTag: document.getElementById('import-default-tag').value.trim()
      }
    );

    const dedupMode = document.getElementById('import-dedup-mode').value;
    const autoEnrich = document.getElementById('import-auto-enrich').checked;
    await mergeImportedEntries(rawEntries, dedupMode, autoEnrich);
  }

  async function mergeImportedEntries(importedEntries, dedupMode, autoEnrich) {
    let candidates = importedEntries;
    let enrichedCount = 0;

    if (autoEnrich) {
      const enrichedRes = await dictAdapter.enrichEntries(candidates);
      candidates = enrichedRes.entries;
      enrichedCount = enrichedRes.enrichedCount;
    }

    let added = 0;
    let merged = 0;
    let homonyms = 0;
    let skipped = 0;

    candidates.forEach((cand) => {
      const check = Dedup.inspectDuplicate(cand, state.entries, langRegistry);
      if (check.status === 'unique') {
        state.entries.unshift(cand);
        added += 1;
      } else if (check.status === 'exact_duplicate' || check.status === 'inflection_match') {
        skipped += 1;
      } else if (check.status === 'homonym_or_polysemy') {
        if (dedupMode === 'merge_sense') {
          const target = check.primaryMatch;
          const nextOrder = target.senses.length + 1;
          cand.senses.forEach((s, idx) => {
            target.senses.push(Schema.createSense(s, nextOrder + idx));
          });
          merged += 1;
        } else if (dedupMode === 'new_homonym') {
          cand.homonymIndex = check.suggestedHomonymIndex;
          state.entries.unshift(cand);
          homonyms += 1;
        } else {
          skipped += 1;
        }
      }
    });

    await persist();
    refreshAllUI();
    document.getElementById('mapping-preview-box').classList.add('hidden');
    document.getElementById('import-result-log').innerHTML = `
      <div class="candidate-box">
        <strong>📥 가져오기 완료</strong>: 신규 등록 <b>${added}</b>개 · 다의어 병합 <b>${merged}</b>개 · 동음이의어 분리 <b>${homonyms}</b>개 · 중복 건너뜀 <b>${skipped}</b>개 · 모의 사전 자동보완 <b>${enrichedCount}</b>개
      </div>
    `;
  }

  /* ================= STATS DASHBOARD ================= */
  function renderStatsDashboard() {
    const container = document.getElementById('stats-dashboard');
    const stats = SRS.computeStats(state.entries);

    const langRows = Object.values(stats.byLanguage).map((l) => {
      const acc = l.reviews > 0 ? Math.round((l.correct / l.reviews) * 100) : 0;
      const langObj = langRegistry.get(l.language);
      return `
        <div class="mb-1">
          <div class="flex-gap" style="justify-content:space-between;">
            <strong>${escapeHtml(langObj.name)} (${escapeHtml(l.language)})</strong>
            <span class="muted">어휘 ${l.total}개 · 복습예정 ${l.due}개 · 정답률 ${acc}%</span>
          </div>
          <div class="progress-track mt-05"><div class="progress-fill" style="width:${acc}%"></div></div>
        </div>
      `;
    }).join('');

    const hardestRows = stats.hardestWords.length > 0
      ? `<table>
          <thead><tr><th>언어</th><th>표제어</th><th>뜻</th><th>오답/망각(Lapse)</th><th>난이도계수(EF)</th></tr></thead>
          <tbody>
            ${stats.hardestWords.map((w) => `
              <tr>
                <td>${escapeHtml(w.language.toUpperCase())}</td>
                <td><strong>${escapeHtml(Schema.formatDisplayHeadword(w))}</strong></td>
                <td>${escapeHtml(Schema.getPrimaryMeaning(w))}</td>
                <td>오답 ${w.srs.wrongCount}회 / 망각 ${w.srs.lapses}회</td>
                <td>${w.srs.easeFactor.toFixed(2)}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>`
      : '<p class="muted">아직 누적된 오답 기록이 없습니다. 학습 탭에서 퀴즈를 진행해 보세요.</p>';

    container.innerHTML = `
      <div class="kpi-grid">
        <div class="kpi-card"><div class="kpi-value">${stats.totalWords}</div><div class="kpi-label">전체 등록 표제어</div></div>
        <div class="kpi-card"><div class="kpi-value">${stats.dueCount}</div><div class="kpi-label">오늘 복습 예정 (Due)</div></div>
        <div class="kpi-card"><div class="kpi-value">${stats.accuracy}%</div><div class="kpi-label">누적 학습 정답률 (${stats.totalReviews}회)</div></div>
        <div class="kpi-card"><div class="kpi-value">${stats.needsReviewCount}</div><div class="kpi-label">검토 대기 자동보완 항목</div></div>
      </div>

      <div class="grid-2">
        <div class="card">
          <h3>언어별 학습 현황 및 정답률</h3>
          ${langRows || '<p class="muted">데이터 없음</p>'}
          <div class="divider"></div>
          <div class="muted">숙달도 분포: 미학습 ${stats.mastery.new} · 단기학습 ${stats.mastery.learning} · 복습단계 ${stats.mastery.review} · 장기정착 ${stats.mastery.mastered}</div>
        </div>

        <div class="card">
          <h3>최다 오답 · 망각(Lapse) 취약 어휘 TOP 10</h3>
          <div class="table-wrap">${hardestRows}</div>
        </div>
      </div>
    `;
  }

  /* ================= SETTINGS PANEL ================= */
  function renderSettingsPanel() {
    const langList = document.getElementById('language-list');
    langList.innerHTML = langRegistry.getAll().map((l) => `
      <span class="tag-chip">${escapeHtml(l.name)} (${escapeHtml(l.code)}) ${l.isCustom ? '★확장' : ''}</span>
    `).join(' ');

    const adapterStatus = dictAdapter.getStatus();
    const policyBox = document.getElementById('adapter-policy-box');
    policyBox.innerHTML = `
      <p class="muted">현재 사전 어댑터 모드: <strong>${adapterStatus.externalCallsEnabled ? '외부 공개 API 승인됨' : '오프라인 모의 사전 전용 (외부 호출 차단)'}</strong></p>
      <ul>
        ${adapterStatus.supportedOpenSources.map((s) => `<li>${escapeHtml(s.name)} — <code>${escapeHtml(s.status)}</code></li>`).join('')}
      </ul>
      <label class="checkbox-label mt-05">
        <input type="checkbox" id="toggle-external-dict" ${adapterStatus.externalCallsEnabled ? 'checked' : ''} />
        <span>외부 공개 사전 API 호출 명시적 승인 (무료 오픈 사전만 허용, 기본값: 비활성)</span>
      </label>
    `;

    document.getElementById('toggle-external-dict').onchange = async (e) => {
      state.settings.externalDictApproved = e.target.checked;
      dictAdapter.setExternalApproval(e.target.checked);
      await persist();
      renderSettingsPanel();
    };
  }

  /* ================= LEXEME MODAL (ADD / EDIT / MOCK DICT) ================= */
  function openLexemeModal(entry = null) {
    const modal = document.getElementById('lexeme-modal');
    document.getElementById('dict-lookup-candidates').classList.add('hidden');
    document.getElementById('dedup-warning-box').classList.add('hidden');

    if (entry) {
      document.getElementById('modal-title').textContent = '어휘 수정';
      document.getElementById('edit-id').value = entry.id;
      document.getElementById('edit-lang').value = entry.language;
      document.getElementById('edit-lemma').value = entry.lemma;
      document.getElementById('edit-homonym').value = entry.homonymIndex || 1;
      document.getElementById('edit-pronunciation').value = entry.pronunciation || '';
      document.getElementById('edit-etymology').value = entry.etymologyNote || '';
      document.getElementById('edit-inflections').value = (entry.inflections || [])
        .map((i) => `${i.form}:${i.grammarTag}`)
        .join('; ');
      document.getElementById('edit-tags').value = (entry.tags || []).join(', ');
      document.getElementById('edit-review-status').value = entry.reviewStatus || 'verified';
      renderSensesEditor(entry.senses);
    } else {
      document.getElementById('modal-title').textContent = '새 어휘 등록';
      document.getElementById('edit-id').value = '';
      document.getElementById('edit-lang').value = 'en';
      document.getElementById('edit-lemma').value = '';
      document.getElementById('edit-homonym').value = 1;
      document.getElementById('edit-pronunciation').value = '';
      document.getElementById('edit-etymology').value = '';
      document.getElementById('edit-inflections').value = '';
      document.getElementById('edit-tags').value = '';
      document.getElementById('edit-review-status').value = 'verified';
      renderSensesEditor([{ pos: '', meaning: '', example: '', exampleTranslation: '' }]);
    }

    modal.showModal();
  }

  function renderSensesEditor(senses) {
    const container = document.getElementById('senses-editor');
    container.innerHTML = (senses || []).map((s, idx) => `
      <div class="sense-editor-row" data-sense-idx="${idx}">
        <div class="form-row">
          <input type="text" class="input sense-pos" placeholder="품사 (예: 명사, 동사, noun)" value="${escapeHtml(s.pos || '')}" />
          <input type="text" class="input flex-2 sense-meaning" placeholder="뜻 / 의미 (필수)" value="${escapeHtml(s.meaning || '')}" required />
        </div>
        <div class="form-row">
          <input type="text" class="input sense-example" placeholder="원어 예문" value="${escapeHtml(s.example || '')}" />
          <input type="text" class="input sense-example-tr" placeholder="예문 한국어 해석" value="${escapeHtml(s.exampleTranslation || '')}" />
        </div>
      </div>
    `).join('');
  }

  async function handleModalDictLookup() {
    const lemma = document.getElementById('edit-lemma').value.trim();
    const lang = document.getElementById('edit-lang').value;
    const box = document.getElementById('dict-lookup-candidates');
    if (!lemma) return;

    const res = await dictAdapter.lookup(lemma, lang);
    if (!res.ok) {
      box.innerHTML = escapeHtml(res.error);
      box.classList.remove('hidden');
      return;
    }

    box.innerHTML = `
      <div><strong>✨ 모의 사전 자동 보완 결과 (${escapeHtml(res.adapter)})</strong> — 적용할 항목을 선택하세요:</div>
      <div class="flex-gap mt-05">
        ${res.candidates.map((c, idx) => `
          <button type="button" class="btn btn-xs btn-outline" data-cand-idx="${idx}">
            ${escapeHtml(c.lemma)} (${c.homonymIndex}) — ${escapeHtml(c.senses[0]?.meaning || '')}
          </button>
        `).join('')}
      </div>
    `;
    box.classList.remove('hidden');

    box.querySelectorAll('[data-cand-idx]').forEach((btn) => {
      btn.onclick = () => {
        const chosen = res.candidates[Number(btn.dataset.candIdx)];
        document.getElementById('edit-homonym').value = chosen.homonymIndex || 1;
        document.getElementById('edit-pronunciation').value = chosen.pronunciation || '';
        document.getElementById('edit-etymology').value = chosen.etymologyNote || '';
        document.getElementById('edit-inflections').value = (chosen.inflections || [])
          .map((i) => `${i.form}:${i.grammarTag}`)
          .join('; ');
        document.getElementById('edit-tags').value = (chosen.tags || []).join(', ');
        document.getElementById('edit-review-status').value = 'auto_needs_review';
        renderSensesEditor(chosen.senses);
      };
    });
  }

  function checkLiveDuplicate() {
    const id = document.getElementById('edit-id').value;
    const lang = document.getElementById('edit-lang').value;
    const lemma = document.getElementById('edit-lemma').value.trim();
    const warnBox = document.getElementById('dedup-warning-box');
    if (!lemma) {
      warnBox.classList.add('hidden');
      return;
    }
    const firstMeaning = document.querySelector('.sense-meaning')?.value || '';
    const check = Dedup.inspectDuplicate({ id, language: lang, lemma, meaning: firstMeaning }, state.entries, langRegistry);
    if (check.status !== 'unique') {
      warnBox.textContent = `⚠️ 중복/동음이의 감지: ${check.reason}`;
      warnBox.classList.remove('hidden');
    } else {
      warnBox.classList.add('hidden');
    }
  }

  async function saveLexemeForm(e) {
    e.preventDefault();
    const existingId = document.getElementById('edit-id').value;
    const senseRows = Array.from(document.querySelectorAll('.sense-editor-row'));
    const senses = senseRows.map((row, idx) => ({
      order: idx + 1,
      pos: row.querySelector('.sense-pos').value.trim(),
      meaning: row.querySelector('.sense-meaning').value.trim(),
      example: row.querySelector('.sense-example').value.trim(),
      exampleTranslation: row.querySelector('.sense-example-tr').value.trim()
    })).filter((s) => s.meaning);

    const infRaw = document.getElementById('edit-inflections').value;
    const inflections = infRaw.split(';').map((s) => s.trim()).filter(Boolean);
    const reviewStatus = document.getElementById('edit-review-status').value;

    const payload = {
      id: existingId || undefined,
      language: document.getElementById('edit-lang').value,
      lemma: document.getElementById('edit-lemma').value.trim(),
      homonymIndex: parseInt(document.getElementById('edit-homonym').value, 10) || 1,
      pronunciation: document.getElementById('edit-pronunciation').value.trim(),
      etymologyNote: document.getElementById('edit-etymology').value.trim(),
      senses,
      inflections,
      tags: document.getElementById('edit-tags').value,
      reviewStatus,
      provenance: {
        source: reviewStatus === 'auto_needs_review' ? 'mock_dictionary' : 'manual',
        adapter: reviewStatus === 'auto_needs_review' ? 'MockOpenDict-v1.0' : 'UserInput',
        updatedAt: new Date().toISOString()
      }
    };

    if (existingId) {
      const idx = state.entries.findIndex((item) => item.id === existingId);
      if (idx !== -1) {
        payload.srs = state.entries[idx].srs;
        payload.createdAt = state.entries[idx].createdAt;
        state.entries[idx] = Schema.createLexemeEntry(payload);
      }
    } else {
      state.entries.unshift(Schema.createLexemeEntry(payload));
    }

    await persist();
    document.getElementById('lexeme-modal').close();
    refreshAllUI();
  }

  /* ================= EVENT BINDINGS ================= */
  function bindEvents() {
    // Tab Switching (Desktop + Mobile)
    document.querySelectorAll('.nav-btn[data-tab]').forEach((btn) => {
      btn.onclick = () => {
        const target = btn.dataset.tab;
        state.activeTab = target;
        document.querySelectorAll('.nav-btn[data-tab]').forEach((b) => {
          b.classList.toggle('active', b.dataset.tab === target);
        });
        document.querySelectorAll('.tab-panel').forEach((p) => {
          p.classList.toggle('active', p.id === `tab-${target}`);
        });
        if (target === 'study' && state.study.queue.length === 0) {
          startStudySession();
        }
        if (target === 'stats') {
          renderStatsDashboard();
        }
      };
    });

    // Theme Toggle
    document.getElementById('btn-theme-toggle').onclick = async () => {
      state.settings.theme = state.settings.theme === 'light' ? 'dark' : 'light';
      document.documentElement.setAttribute('data-theme', state.settings.theme);
      await persist();
    };

    // Quick Add & Modal
    document.getElementById('btn-quick-add').onclick = () => openLexemeModal(null);
    document.getElementById('btn-close-modal').onclick = () => document.getElementById('lexeme-modal').close();
    document.getElementById('btn-cancel-modal').onclick = () => document.getElementById('lexeme-modal').close();
    document.getElementById('btn-dict-lookup').onclick = handleModalDictLookup;
    document.getElementById('edit-lemma').oninput = checkLiveDuplicate;
    document.getElementById('form-lexeme').onsubmit = saveLexemeForm;
    document.getElementById('btn-add-sense').onclick = () => {
      const current = Array.from(document.querySelectorAll('.sense-editor-row')).map((row) => ({
        pos: row.querySelector('.sense-pos').value,
        meaning: row.querySelector('.sense-meaning').value,
        example: row.querySelector('.sense-example').value,
        exampleTranslation: row.querySelector('.sense-example-tr').value
      }));
      current.push({ pos: '', meaning: '', example: '', exampleTranslation: '' });
      renderSensesEditor(current);
    };

    // Vocab Filters & Card Actions
    document.getElementById('search-input').oninput = (e) => { state.filters.search = e.target.value; renderVocabGrid(); };
    document.getElementById('filter-lang').onchange = (e) => { state.filters.language = e.target.value; renderVocabGrid(); };
    document.getElementById('filter-tag').onchange = (e) => { state.filters.tag = e.target.value; renderVocabGrid(); };
    document.getElementById('filter-status').onchange = (e) => { state.filters.reviewStatus = e.target.value; renderVocabGrid(); };

    document.getElementById('vocab-grid').onclick = async (e) => {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      const id = btn.dataset.id;
      const action = btn.dataset.action;
      const idx = state.entries.findIndex((item) => item.id === id);
      if (idx === -1) return;

      if (action === 'approve') {
        state.entries[idx].reviewStatus = 'verified';
        await persist();
        refreshAllUI();
      } else if (action === 'edit') {
        openLexemeModal(state.entries[idx]);
      } else if (action === 'delete') {
        state.entries.splice(idx, 1);
        await persist();
        refreshAllUI();
      }
    };

    // Batch Enrich & Batch Approve
    document.getElementById('btn-batch-enrich').onclick = async () => {
      const res = await dictAdapter.enrichEntries(state.entries);
      state.entries = res.entries;
      await persist();
      refreshAllUI();
      alert(`모의 사전 자동 보완 완료: ${res.enrichedCount}개 항목이 업데이트되었습니다.`);
    };

    document.getElementById('btn-approve-all-review').onclick = async () => {
      state.entries.forEach((e) => {
        if (e.reviewStatus === 'auto_needs_review') e.reviewStatus = 'verified';
      });
      await persist();
      refreshAllUI();
    };

    // Study Controls
    document.getElementById('btn-start-session').onclick = startStudySession;
    document.getElementById('study-mode').onchange = () => {
      state.study.flipped = false;
      state.study.answered = false;
      state.study.currentMcq = null;
      renderStudyStage();
    };
    document.getElementById('study-direction').onchange = () => {
      state.study.flipped = false;
      state.study.answered = false;
      state.study.currentMcq = null;
      renderStudyStage();
    };

    // Import Controls
    document.getElementById('file-import-input').onchange = (e) => handleFileUpload(e.target.files[0]);
    document.getElementById('xlsx-sheet-select').onchange = (e) => {
      if (state.importSession && state.importSession.workbook) {
        renderMappingTable(state.importSession.workbook.sheets[e.target.value]);
      }
    };
    document.getElementById('btn-execute-import').onclick = executeImport;
    document.getElementById('btn-cancel-import').onclick = () => {
      state.importSession = null;
      document.getElementById('mapping-preview-box').classList.add('hidden');
    };

    // Anki CSV Export
    document.getElementById('btn-export-anki').onclick = () => {
      const csvText = Exporter.exportToAnkiCsv(state.entries, { includeAnkiDirectives: true, includeHeaderRow: false });
      downloadBlob(csvText, `umv-anki-export-${new Date().toISOString().slice(0, 10)}.csv`, 'text/csv;charset=utf-8;');
    };

    // Custom Language Extension
    document.getElementById('form-add-language').onsubmit = async (e) => {
      e.preventDefault();
      const code = document.getElementById('new-lang-code').value.trim().toLowerCase();
      const name = document.getElementById('new-lang-name').value.trim();
      const phoneticLabel = document.getElementById('new-lang-phonetic').value.trim();
      const direction = document.getElementById('new-lang-dir').value;
      const created = langRegistry.registerLanguage({ code, name, phoneticLabel, direction });
      state.customLanguages[created.code] = created;
      await persist();
      e.target.reset();
      refreshAllUI();
    };

    // Backup, Restore & Synthetic Reset
    document.getElementById('btn-backup-json').onclick = () => {
      const snap = storage.createBackupSnapshot({
        entries: state.entries,
        customLanguages: state.customLanguages,
        settings: state.settings
      });
      downloadBlob(snap, `umv-backup-${new Date().toISOString().slice(0, 10)}.json`, 'application/json');
    };

    document.getElementById('input-restore-json').onchange = async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        const text = await file.text();
        const restored = storage.parseBackupSnapshot(text);
        state.entries = restored.entries.map((item) => Schema.createLexemeEntry(item));
        state.customLanguages = restored.customLanguages || {};
        langRegistry = new Languages.LanguageRegistry(state.customLanguages);
        await persist();
        refreshAllUI();
        alert(`백업 복원 완료: ${state.entries.length}개 어휘가 복원되었습니다.`);
      } catch (err) {
        alert(`복원 실패: ${err.message}`);
      }
    };

    document.getElementById('btn-reset-synthetic').onclick = async () => {
      state.entries = SyntheticData.getSyntheticDataset();
      await persist();
      refreshAllUI();
    };
  }

  function downloadBlob(content, filename, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  window.addEventListener('DOMContentLoaded', initApp);
})();
