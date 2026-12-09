(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.UMV = root.UMV || {};
    root.UMV.Exporter = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function escapeCsvField(val) {
    const str = val === null || val === undefined ? '' : String(val);
    if (/[",\r\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function sanitizeAnkiTag(tag) {
    return String(tag || '')
      .trim()
      .replace(/^#/, '')
      .replace(/\s+/g, '_')
      .replace(/[^\w\uAC00-\uD7A3\u0400-\u04FF\u3040-\u30FF\u4E00-\u9FAF:\u00B7-]/g, '');
  }

  /**
   * Export entries to Anki 2.1.54+ compatible UTF-8 CSV (with BOM).
   * Fields:
   * 1. Front (Lemma + Homonym index + Language badge)
   * 2. Back (Primary meaning + Cross-language translations)
   * 3. Pronunciation
   * 4. POS
   * 5. SensesHTML (Polysemy numbered list)
   * 6. Inflections (Conjugations / Declensions)
   * 7. Example (Example + Translation)
   * 8. Provenance (Source & Review Status)
   * 9. Tags (Space-separated hierarchical Anki tags)
   */
  function exportToAnkiCsv(entries, options = {}) {
    const includeAnkiDirectives = options.includeAnkiDirectives !== false;
    const includeHeaderRow = options.includeHeaderRow === true;
    const lines = [];

    if (includeAnkiDirectives) {
      lines.push('#separator:Comma');
      lines.push('#html:true');
      lines.push('#tags column:9');
    }

    if (includeHeaderRow) {
      lines.push(['Front', 'Back', 'Pronunciation', 'POS', 'SensesHTML', 'Inflections', 'Example', 'Provenance', 'Tags'].join(','));
    }

    (entries || []).forEach((entry) => {
      const homonymBadge = entry.homonymIndex > 1 ? ` <sup>(${entry.homonymIndex})</sup>` : '';
      const front = `<span class="umv-lang">[${escapeHtml(entry.language.toUpperCase())}]</span> <b>${escapeHtml(entry.lemma)}</b>${homonymBadge}`;

      const senses = Array.isArray(entry.senses) ? entry.senses : [];
      const primary = senses[0] || {};
      const transPairs = primary.translations
        ? Object.entries(primary.translations)
            .filter(([k, v]) => v && k !== entry.language)
            .map(([k, v]) => `${k.toUpperCase()}: ${escapeHtml(v)}`)
            .join(' | ')
        : '';

      const back = `<b>${escapeHtml(primary.meaning || '')}</b>${transPairs ? `<br><small>${transPairs}</small>` : ''}`;
      const pronunciation = escapeHtml(entry.pronunciation || '');
      const pos = Array.from(new Set(senses.map((s) => s.pos).filter(Boolean))).join(', ');

      const sensesHtml = senses.length > 1
        ? `<ol>${senses.map((s) => `<li>${s.pos ? `<i>[${escapeHtml(s.pos)}]</i> ` : ''}${escapeHtml(s.meaning)}</li>`).join('')}</ol>`
        : (primary.meaning ? escapeHtml(primary.meaning) : '');

      const inflectionsHtml = (entry.inflections || [])
        .map((inf) => `${escapeHtml(inf.form)} (${escapeHtml(inf.grammarTag)})`)
        .join(' · ');

      const exampleHtml = primary.example
        ? `${escapeHtml(primary.example)}${primary.exampleTranslation ? `<br><i>${escapeHtml(primary.exampleTranslation)}</i>` : ''}`
        : '';

      const sourceLabel = entry.provenance ? entry.provenance.source : 'manual';
      const provenanceText = `${sourceLabel} | ${entry.reviewStatus || 'verified'}`;

      const ankiTags = [
        `lang::${sanitizeAnkiTag(entry.language)}`,
        `status::${sanitizeAnkiTag(entry.reviewStatus || 'verified')}`,
        ...(entry.tags || []).map((t) => `domain::${sanitizeAnkiTag(t)}`)
      ].filter(Boolean).join(' ');

      const row = [
        front,
        back,
        pronunciation,
        pos,
        sensesHtml,
        inflectionsHtml,
        exampleHtml,
        provenanceText,
        ankiTags
      ].map(escapeCsvField).join(',');

      lines.push(row);
    });

    // Prepend UTF-8 BOM so Excel & Anki on Windows recognize UTF-8 immediately
    return '\uFEFF' + lines.join('\r\n');
  }

  return {
    escapeCsvField,
    sanitizeAnkiTag,
    exportToAnkiCsv
  };
}));
