(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./srs'), require('./languages'));
  } else {
    root.UMV = root.UMV || {};
    root.UMV.Quiz = factory(root.UMV.SRS, root.UMV.Languages);
  }
}(typeof self !== 'undefined' ? self : this, function (SRS, Languages) {
  'use strict';

  function shuffle(arr) {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function buildStudyQueue(entries, filters = {}, nowDate = new Date()) {
    let list = Array.isArray(entries) ? [...entries] : [];

    if (filters.language && filters.language !== 'all') {
      list = list.filter((e) => e.language === filters.language);
    }
    if (filters.tag && filters.tag !== 'all') {
      list = list.filter((e) => (e.tags || []).includes(filters.tag));
    }
    if (filters.reviewStatus && filters.reviewStatus !== 'all') {
      list = list.filter((e) => e.reviewStatus === filters.reviewStatus);
    }
    if (filters.dueOnly) {
      list = list.filter((e) => SRS.isDue(e.srs, nowDate));
    }
    if (filters.hardOnly) {
      list = list.filter((e) => e.srs && (e.srs.lapses > 0 || e.srs.wrongCount > 0));
    }

    // Prioritize due items first, then higher lapse count
    return list.sort((a, b) => {
      const dueA = SRS.isDue(a.srs, nowDate) ? 0 : 1;
      const dueB = SRS.isDue(b.srs, nowDate) ? 0 : 1;
      if (dueA !== dueB) return dueA - dueB;
      return (b.srs?.lapses || 0) - (a.srs?.lapses || 0);
    });
  }

  /**
   * Generate a 4-option multiple choice question with same-language / same-POS distractors.
   */
  function generateMultipleChoiceQuestion(targetEntry, allEntries, direction = 'target_to_ko') {
    const primarySense = (targetEntry.senses && targetEntry.senses[0]) || { meaning: '', pos: '' };
    const isTargetToKo = direction === 'target_to_ko';

    const prompt = isTargetToKo
      ? `${targetEntry.lemma}${targetEntry.homonymIndex > 1 ? ` (${targetEntry.homonymIndex})` : ''}`
      : primarySense.meaning;

    const subPrompt = isTargetToKo
      ? `${targetEntry.pronunciation || ''} ${primarySense.pos ? `[${primarySense.pos}]` : ''}`.trim()
      : `[${targetEntry.language.toUpperCase()}] ${primarySense.pos || ''}`.trim();

    const correctAnswer = isTargetToKo ? primarySense.meaning : targetEntry.lemma;

    // Select smart distractors: prefer same language & same POS
    const pool = (allEntries || []).filter((e) => e.id !== targetEntry.id);
    const sameLangSamePos = pool.filter(
      (e) => e.language === targetEntry.language && e.senses?.[0]?.pos === primarySense.pos
    );
    const sameLang = pool.filter((e) => e.language === targetEntry.language);
    const rankedPool = Array.from(new Set([...sameLangSamePos, ...sameLang, ...pool]));

    const distractors = [];
    for (const candidate of shuffle(rankedPool)) {
      const val = isTargetToKo ? candidate.senses?.[0]?.meaning : candidate.lemma;
      if (val && val !== correctAnswer && !distractors.includes(val)) {
        distractors.push(val);
      }
      if (distractors.length >= 3) break;
    }

    // Fallback synthetic distractors if dataset is tiny (< 4 entries)
    const fallbackPool = isTargetToKo
      ? ['(선택지) 관찰하다', '(선택지) 구조물', '(선택지) 신속하게']
      : ['alpha', 'terra', 'nexus'];
    for (const fb of fallbackPool) {
      if (distractors.length >= 3) break;
      if (fb !== correctAnswer && !distractors.includes(fb)) {
        distractors.push(fb);
      }
    }

    const options = shuffle([correctAnswer, ...distractors.slice(0, 3)]);
    return {
      entryId: targetEntry.id,
      direction,
      prompt,
      subPrompt,
      options,
      correctAnswer
    };
  }

  /**
   * Grade direct typing input with language-aware normalization (Russian stress marks, case, whitespace).
   */
  function evaluateTypedAnswer(userInput, targetEntry, direction = 'ko_to_target', langRegistry = null) {
    const reg = langRegistry || new Languages.LanguageRegistry();
    const raw = String(userInput || '').trim();
    if (!raw) {
      return { isCorrect: false, expected: '', normalizedInput: '', matchType: 'empty' };
    }

    if (direction === 'ko_to_target') {
      const normInput = reg.normalizeText(raw, targetEntry.language);
      const normLemma = reg.normalizeText(targetEntry.lemma, targetEntry.language);
      if (normInput === normLemma) {
        return { isCorrect: true, expected: targetEntry.lemma, normalizedInput: normInput, matchType: 'lemma_exact' };
      }
      // Also accept registered inflected forms as partial/valid match if user typed one
      const matchedInf = (targetEntry.inflections || []).find(
        (inf) => reg.normalizeText(inf.form, targetEntry.language) === normInput
      );
      if (matchedInf) {
        return {
          isCorrect: true,
          expected: targetEntry.lemma,
          normalizedInput: normInput,
          matchType: 'inflection_accepted',
          note: `굴절형(${matchedInf.grammarTag}) 정답 인정 (원형: ${targetEntry.lemma})`
        };
      }
      return { isCorrect: false, expected: targetEntry.lemma, normalizedInput: normInput, matchType: 'mismatch' };
    } else {
      // target_to_ko: check against any sense meaning
      const normInput = reg.normalizeText(raw, 'ko').replace(/\s+/g, '');
      const meanings = (targetEntry.senses || []).map((s) => s.meaning).filter(Boolean);
      const matchedMeaning = meanings.find((m) => {
        const cleanParts = m.split(/[,;/]/).map((p) => reg.normalizeText(p, 'ko').replace(/\s+/g, ''));
        return cleanParts.some((p) => p && (p === normInput || (normInput.length >= 2 && p.includes(normInput))));
      });
      return {
        isCorrect: Boolean(matchedMeaning),
        expected: meanings.join(' / '),
        normalizedInput: raw,
        matchType: matchedMeaning ? 'meaning_match' : 'mismatch'
      };
    }
  }

  return {
    buildStudyQueue,
    generateMultipleChoiceQuestion,
    evaluateTypedAnswer
  };
}));
