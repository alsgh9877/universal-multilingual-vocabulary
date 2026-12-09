(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.UMV = root.UMV || {};
    root.UMV.Dedup = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function normalizeSimple(str, lang) {
    if (!str) return '';
    let s = String(str).trim().normalize('NFC').toLowerCase();
    if (lang === 'ru') s = s.replace(/\u0301/g, '');
    return s.replace(/\s+/g, ' ');
  }

  /**
   * 3-Tier Duplicate Detection:
   * 1. 'exact_duplicate': Same language, same lemma, same homonymIndex & overlapping meaning
   * 2. 'homonym_or_polysemy': Same language, same lemma, different meaning (prompts user to add sense vs homonym)
   * 3. 'inflection_match': Candidate lemma matches an inflected form of an existing base lemma
   * 4. 'unique': No conflict
   */
  function inspectDuplicate(candidate, existingEntries, langRegistry) {
    const lang = String(candidate.language || 'en').toLowerCase();
    const normFn = langRegistry && typeof langRegistry.normalizeText === 'function'
      ? (t) => langRegistry.normalizeText(t, lang)
      : (t) => normalizeSimple(t, lang);

    const candLemma = normFn(candidate.lemma);
    if (!candLemma) {
      return { status: 'invalid', reason: '표제어(lemma)가 비어 있습니다.' };
    }

    const candMeanings = (candidate.senses && candidate.senses.length
      ? candidate.senses.map((s) => normalizeSimple(s.meaning, 'ko'))
      : [normalizeSimple(candidate.meaning, 'ko')]
    ).filter(Boolean);

    const sameLangEntries = (existingEntries || []).filter(
      (e) => String(e.language || '').toLowerCase() === lang && e.id !== candidate.id
    );

    // Check 1 & 2: Headword match
    const lemmaMatches = sameLangEntries.filter((e) => normFn(e.lemma) === candLemma);
    if (lemmaMatches.length > 0) {
      for (const existing of lemmaMatches) {
        const existingMeanings = (existing.senses || []).map((s) => normalizeSimple(s.meaning, 'ko'));
        const hasOverlap = candMeanings.some((cm) =>
          existingMeanings.some((em) => em && cm && (em === cm || em.includes(cm) || cm.includes(em)))
        );
        if (hasOverlap) {
          return {
            status: 'exact_duplicate',
            matchedEntry: existing,
            suggestedHomonymIndex: existing.homonymIndex,
            reason: `동일 언어(${lang})에 같은 표제어와 유사한 의미가 이미 등록되어 있습니다.`
          };
        }
      }

      const maxHomonym = lemmaMatches.reduce((max, e) => Math.max(max, e.homonymIndex || 1), 1);
      return {
        status: 'homonym_or_polysemy',
        matchedEntries: lemmaMatches,
        primaryMatch: lemmaMatches[0],
        suggestedHomonymIndex: maxHomonym + 1,
        reason: `'${candidate.lemma}' 표제어가 이미 존재합니다. 다의어(새 뜻 추가)로 병합하거나 동음이의어(${maxHomonym + 1})로 분리 등록할 수 있습니다.`
      };
    }

    // Check 3: Inflection form match
    for (const existing of sameLangEntries) {
      const infs = existing.inflections || [];
      const matchedInf = infs.find((inf) => normFn(inf.form) === candLemma);
      if (matchedInf) {
        return {
          status: 'inflection_match',
          matchedEntry: existing,
          matchedInflection: matchedInf,
          reason: `'${candidate.lemma}'은(는) 기존 표제어 '${existing.lemma}'의 굴절형(${matchedInf.grammarTag})으로 등록되어 있습니다.`
        };
      }
    }

    return {
      status: 'unique',
      suggestedHomonymIndex: 1,
      reason: '신규 어휘'
    };
  }

  function scanDatasetDuplicates(entries, langRegistry) {
    const seen = [];
    const report = [];
    (entries || []).forEach((entry, idx) => {
      const result = inspectDuplicate(entry, seen, langRegistry);
      if (result.status !== 'unique') {
        report.push({ index: idx, entry, inspection: result });
      }
      seen.push(entry);
    });
    return report;
  }

  return {
    inspectDuplicate,
    scanDatasetDuplicates
  };
}));
