(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.UMV = root.UMV || {};
    root.UMV.Schema = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function generateId(prefix = 'lex') {
    const rand = Math.random().toString(36).slice(2, 8);
    return `${prefix}_${Date.now().toString(36)}_${rand}`;
  }

  function createSense(raw = {}, order = 1) {
    return {
      id: raw.id || generateId('sense'),
      order: Number(raw.order) || order,
      pos: String(raw.pos || '').trim(),
      meaning: String(raw.meaning || '').trim(),
      translations: Object.assign(
        { ko: '', en: '', ru: '', ja: '' },
        raw.translations && typeof raw.translations === 'object' ? raw.translations : {}
      ),
      example: String(raw.example || '').trim(),
      exampleTranslation: String(raw.exampleTranslation || '').trim(),
      note: String(raw.note || '').trim()
    };
  }

  function createInflection(raw = {}) {
    if (typeof raw === 'string') {
      const parts = raw.split(':');
      return {
        form: parts[0].trim(),
        grammarTag: parts[1] ? parts[1].trim() : '굴절형',
        reading: '',
        note: ''
      };
    }
    return {
      form: String(raw.form || '').trim(),
      grammarTag: String(raw.grammarTag || '굴절형').trim(),
      reading: String(raw.reading || '').trim(),
      note: String(raw.note || '').trim()
    };
  }

  function createLexemeEntry(raw = {}) {
    const now = new Date().toISOString();
    const sensesInput = Array.isArray(raw.senses) && raw.senses.length > 0
      ? raw.senses
      : [{
          pos: raw.pos || '',
          meaning: raw.meaning || '',
          translations: raw.translations || {},
          example: raw.example || '',
          exampleTranslation: raw.exampleTranslation || '',
          note: raw.note || ''
        }];

    const senses = sensesInput
      .map((s, idx) => createSense(s, idx + 1))
      .filter((s) => s.meaning || s.pos || s.example || Object.values(s.translations).some(Boolean));

    if (senses.length === 0) {
      senses.push(createSense({ meaning: '(의미 미입력)' }, 1));
    }

    const inflections = Array.isArray(raw.inflections)
      ? raw.inflections.map(createInflection).filter((inf) => inf.form)
      : [];

    const tags = Array.isArray(raw.tags)
      ? Array.from(new Set(raw.tags.map((t) => String(t).trim().replace(/^#/, '')).filter(Boolean)))
      : typeof raw.tags === 'string'
        ? Array.from(new Set(raw.tags.split(/[,;|]/).map((t) => t.trim().replace(/^#/, '')).filter(Boolean)))
        : [];

    const source = raw.provenance && raw.provenance.source
      ? raw.provenance.source
      : (raw.source || 'manual');

    const defaultReviewStatus = source === 'mock_dictionary'
      ? 'auto_needs_review'
      : 'verified';

    return {
      id: raw.id || generateId('lex'),
      language: String(raw.language || 'en').trim().toLowerCase(),
      lemma: String(raw.lemma || '').trim(),
      homonymIndex: Math.max(1, parseInt(raw.homonymIndex, 10) || 1),
      etymologyNote: String(raw.etymologyNote || '').trim(),
      pronunciation: String(raw.pronunciation || '').trim(),
      senses,
      inflections,
      tags,
      provenance: {
        source,
        adapter: (raw.provenance && raw.provenance.adapter) || (source === 'manual' ? 'UserInput' : 'Importer'),
        enrichedFields: (raw.provenance && Array.isArray(raw.provenance.enrichedFields))
          ? raw.provenance.enrichedFields
          : [],
        updatedAt: (raw.provenance && raw.provenance.updatedAt) || now
      },
      reviewStatus: raw.reviewStatus || defaultReviewStatus,
      srs: Object.assign({
        repetitions: 0,
        intervalDays: 0,
        easeFactor: 2.5,
        dueDate: now,
        lastReviewedAt: null,
        lapses: 0,
        totalReviews: 0,
        correctCount: 0,
        wrongCount: 0
      }, raw.srs || {}),
      createdAt: raw.createdAt || now,
      updatedAt: now
    };
  }

  function formatDisplayHeadword(entry) {
    if (!entry) return '';
    return entry.homonymIndex > 1
      ? `${entry.lemma} (${entry.homonymIndex})`
      : entry.lemma;
  }

  function getPrimaryMeaning(entry) {
    if (!entry || !Array.isArray(entry.senses) || entry.senses.length === 0) return '';
    return entry.senses[0].meaning || '';
  }

  return {
    generateId,
    createSense,
    createInflection,
    createLexemeEntry,
    formatDisplayHeadword,
    getPrimaryMeaning
  };
}));
