(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./schema'));
  } else {
    root.UMV = root.UMV || {};
    root.UMV.Importer = factory(root.UMV.Schema);
  }
}(typeof self !== 'undefined' ? self : this, function (Schema) {
  'use strict';

  const HEADER_ALIASES = {
    language: ['language', 'lang', '언어', '언어코드', 'язык', '言語'],
    lemma: ['lemma', 'word', 'term', 'headword', 'vocabulary', '단어', '표제어', '어휘', '원형', 'слово', '単語', '見出し語'],
    homonymIndex: ['homonym', 'homonymindex', 'homonym_index', '동음이의', '동음이의번호', '번호', 'омоним', '同音異義'],
    pronunciation: ['pronunciation', 'phonetic', 'ipa', 'reading', 'furigana', 'transcription', '발음', '발음기호', '읽기', '요미가나', '강세', 'транскрипция', '読み方'],
    pos: ['pos', 'partofspeech', 'part_of_speech', '품사', 'частьречи', '品詞'],
    meaning: ['meaning', 'definition', 'translation', 'gloss', '뜻', '의미', '번역', '해석', 'перевод', 'значение', '意味'],
    ko: ['ko', 'korean', '한국어', '한국어뜻', '한글'],
    en: ['en', 'english', '영어', '영어뜻', 'английский', '英語'],
    ru: ['ru', 'russian', '러시아어', '러시아어뜻', 'русский', 'ロシア語'],
    ja: ['ja', 'jp', 'japanese', '일본어', '일본어뜻', 'японский', '日本語'],
    example: ['example', 'sentence', 'context', '예문', '문장', 'пример', '例文'],
    exampleTranslation: ['exampletranslation', 'example_translation', '예문해석', '예문번역', 'переводпримера', '例文訳'],
    inflections: ['inflections', 'inflection', 'conjugation', 'declension', 'forms', '굴절형', '활용형', '변화형', 'формы', '活用'],
    tags: ['tags', 'tag', 'category', 'domain', 'topic', '태그', '분야', '카테고리', '주제', 'теги', 'タグ', '分野'],
    reviewStatus: ['reviewstatus', 'review_status', 'status', '검토상태', '상태']
  };

  function normalizeHeaderKey(h) {
    return String(h || '')
      .replace(/^\uFEFF/, '')
      .trim()
      .toLowerCase()
      .replace(/[\s\-_().]/g, '');
  }

  function autoMapColumns(headers) {
    const mapping = {};
    const usedFields = new Set();

    (headers || []).forEach((rawHeader) => {
      const norm = normalizeHeaderKey(rawHeader);
      let matchedField = '';
      let confidence = 'unmapped';

      for (const [field, aliases] of Object.entries(HEADER_ALIASES)) {
        if (usedFields.has(field)) continue;
        if (aliases.some((alias) => normalizeHeaderKey(alias) === norm)) {
          matchedField = field;
          confidence = 'high';
          break;
        }
      }

      if (!matchedField && norm) {
        for (const [field, aliases] of Object.entries(HEADER_ALIASES)) {
          if (usedFields.has(field)) continue;
          if (aliases.some((alias) => norm.includes(normalizeHeaderKey(alias)) && normalizeHeaderKey(alias).length >= 2)) {
            matchedField = field;
            confidence = 'medium';
            break;
          }
        }
      }

      if (matchedField) {
        usedFields.add(matchedField);
      }
      mapping[rawHeader] = { field: matchedField, confidence };
    });

    return mapping;
  }

  /**
   * RFC-4180 compliant CSV/TSV parser supporting quoted newlines and auto-delimiter detection.
   */
  function parseDelimitedText(text) {
    const clean = String(text || '').replace(/^\uFEFF/, '');
    const firstLine = clean.split(/\r?\n/)[0] || '';
    const tabCount = (firstLine.match(/\t/g) || []).length;
    const commaCount = (firstLine.match(/,/g) || []).length;
    const semiCount = (firstLine.match(/;/g) || []).length;

    let delimiter = ',';
    if (tabCount > commaCount && tabCount >= semiCount) delimiter = '\t';
    else if (semiCount > commaCount && semiCount > tabCount) delimiter = ';';

    const rows = [];
    let currentRow = [];
    let currentCell = '';
    let inQuotes = false;

    for (let i = 0; i < clean.length; i++) {
      const ch = clean[i];
      const next = clean[i + 1];

      if (inQuotes) {
        if (ch === '"' && next === '"') {
          currentCell += '"';
          i++;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          currentCell += ch;
        }
      } else {
        if (ch === '"') {
          inQuotes = true;
        } else if (ch === delimiter) {
          currentRow.push(currentCell);
          currentCell = '';
        } else if (ch === '\r' && next === '\n') {
          currentRow.push(currentCell);
          rows.push(currentRow);
          currentRow = [];
          currentCell = '';
          i++;
        } else if (ch === '\n' || ch === '\r') {
          currentRow.push(currentCell);
          rows.push(currentRow);
          currentRow = [];
          currentCell = '';
        } else {
          currentCell += ch;
        }
      }
    }

    if (currentCell.length > 0 || currentRow.length > 0) {
      currentRow.push(currentCell);
      rows.push(currentRow);
    }

    const nonEmptyRows = rows.filter((r) => r.some((cell) => String(cell).trim() !== ''));
    if (nonEmptyRows.length === 0) {
      return { headers: [], records: [] };
    }

    const headers = nonEmptyRows[0].map((h, idx) => String(h).trim() || `Column_${idx + 1}`);
    const records = nonEmptyRows.slice(1).map((row) => {
      const obj = {};
      headers.forEach((h, idx) => {
        obj[h] = row[idx] !== undefined ? String(row[idx]).trim() : '';
      });
      return obj;
    });

    return { headers, records };
  }

  /**
   * Pure Browser Offline XLSX Parser (ZIP Central Directory + DecompressionStream + XML)
   * Reads .xlsx workbooks with zero external dependencies or server calls.
   */
  async function parseXlsxArrayBuffer(arrayBuffer) {
    if (typeof DecompressionStream === 'undefined') {
      throw new Error('현재 브라우저가 DecompressionStream을 지원하지 않습니다. CSV 또는 최신 브라우저를 사용해 주세요.');
    }

    const view = new DataView(arrayBuffer);
    const bytes = new Uint8Array(arrayBuffer);

    // Find End of Central Directory (EOCD: 0x06054b50)
    let eocdOffset = -1;
    for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) {
      if (view.getUint32(i, true) === 0x06054b50) {
        eocdOffset = i;
        break;
      }
    }
    if (eocdOffset === -1) {
      throw new Error('유효한 XLSX(ZIP) 아카이브가 아닙니다.');
    }

    const totalEntries = view.getUint16(eocdOffset + 10, true);
    const cdOffset = view.getUint32(eocdOffset + 16, true);

    const zipEntries = {};
    let ptr = cdOffset;
    const decoder = new TextDecoder('utf-8');

    for (let i = 0; i < totalEntries; i++) {
      if (view.getUint32(ptr, true) !== 0x02014b50) break;
      const method = view.getUint16(ptr + 10, true);
      const compSize = view.getUint32(ptr + 20, true);
      const fileNameLen = view.getUint16(ptr + 28, true);
      const extraLen = view.getUint16(ptr + 30, true);
      const commentLen = view.getUint16(ptr + 32, true);
      const localHeaderOffset = view.getUint32(ptr + 42, true);

      const fileName = decoder.decode(bytes.slice(ptr + 46, ptr + 46 + fileNameLen));
      ptr += 46 + fileNameLen + extraLen + commentLen;

      const lhNameLen = view.getUint16(localHeaderOffset + 26, true);
      const lhExtraLen = view.getUint16(localHeaderOffset + 28, true);
      const dataStart = localHeaderOffset + 30 + lhNameLen + lhExtraLen;
      const compData = bytes.slice(dataStart, dataStart + compSize);

      zipEntries[fileName] = { method, compData };
    }

    async function readZipText(path) {
      const entry = zipEntries[path];
      if (!entry) return null;
      if (entry.method === 0) {
        return decoder.decode(entry.compData);
      }
      if (entry.method === 8) {
        const ds = new DecompressionStream('deflate-raw');
        const writer = ds.writable.getWriter();
        writer.write(entry.compData);
        writer.close();
        const outBuf = await new Response(ds.readable).arrayBuffer();
        return decoder.decode(outBuf);
      }
      throw new Error(`지원하지 않는 압축 방식(${entry.method}): ${path}`);
    }

    // Parse Shared Strings
    const sharedStrings = [];
    const ssXml = await readZipText('xl/sharedStrings.xml');
    if (ssXml) {
      const doc = new DOMParser().parseFromString(ssXml, 'application/xml');
      const siNodes = doc.getElementsByTagName('si');
      for (let i = 0; i < siNodes.length; i++) {
        const tNodes = siNodes[i].getElementsByTagName('t');
        let text = '';
        for (let j = 0; j < tNodes.length; j++) {
          text += tNodes[j].textContent || '';
        }
        sharedStrings.push(text);
      }
    }

    // Parse Workbook Sheet Names
    const sheets = [];
    const wbXml = await readZipText('xl/workbook.xml');
    const relsXml = await readZipText('xl/_rels/workbook.xml.rels');
    const relMap = {};
    if (relsXml) {
      const relDoc = new DOMParser().parseFromString(relsXml, 'application/xml');
      const relNodes = relDoc.getElementsByTagName('Relationship');
      for (let i = 0; i < relNodes.length; i++) {
        const id = relNodes[i].getAttribute('Id');
        let target = relNodes[i].getAttribute('Target') || '';
        target = target.replace(/^\//, '');
        if (!target.startsWith('xl/')) target = 'xl/' + target;
        relMap[id] = target;
      }
    }

    if (wbXml) {
      const wbDoc = new DOMParser().parseFromString(wbXml, 'application/xml');
      const sheetNodes = wbDoc.getElementsByTagName('sheet');
      for (let i = 0; i < sheetNodes.length; i++) {
        const name = sheetNodes[i].getAttribute('name') || `Sheet${i + 1}`;
        const rId = sheetNodes[i].getAttribute('r:id');
        const path = relMap[rId] || `xl/worksheets/sheet${i + 1}.xml`;
        sheets.push({ name, path });
      }
    }

    if (sheets.length === 0) {
      sheets.push({ name: 'Sheet1', path: 'xl/worksheets/sheet1.xml' });
    }

    function colRefToIndex(ref) {
      const letters = (ref || '').replace(/[0-9]/g, '');
      let col = 0;
      for (let i = 0; i < letters.length; i++) {
        col = col * 26 + (letters.charCodeAt(i) - 64);
      }
      return Math.max(0, col - 1);
    }

    const parsedSheets = {};
    for (const sheet of sheets) {
      const sheetXml = await readZipText(sheet.path);
      if (!sheetXml) continue;
      const sDoc = new DOMParser().parseFromString(sheetXml, 'application/xml');
      const rowNodes = sDoc.getElementsByTagName('row');
      const matrix = [];

      for (let r = 0; r < rowNodes.length; r++) {
        const cNodes = rowNodes[r].getElementsByTagName('c');
        const rowArr = [];
        for (let c = 0; c < cNodes.length; c++) {
          const cell = cNodes[c];
          const ref = cell.getAttribute('r');
          const colIdx = ref ? colRefToIndex(ref) : c;
          const type = cell.getAttribute('t');
          let val = '';

          if (type === 'inlineStr') {
            const tNode = cell.getElementsByTagName('t')[0];
            val = tNode ? tNode.textContent || '' : '';
          } else {
            const vNode = cell.getElementsByTagName('v')[0];
            const rawVal = vNode ? vNode.textContent || '' : '';
            if (type === 's') {
              val = sharedStrings[parseInt(rawVal, 10)] || '';
            } else {
              val = rawVal;
            }
          }
          rowArr[colIdx] = String(val).trim();
        }
        if (rowArr.some((v) => v && v.trim() !== '')) {
          matrix.push(rowArr);
        }
      }

      if (matrix.length > 0) {
        const headers = matrix[0].map((h, i) => (h && h.trim()) || `Column_${i + 1}`);
        const records = matrix.slice(1).map((r) => {
          const obj = {};
          headers.forEach((h, i) => {
            obj[h] = r[i] !== undefined ? r[i] : '';
          });
          return obj;
        });
        parsedSheets[sheet.name] = { headers, records };
      } else {
        parsedSheets[sheet.name] = { headers: [], records: [] };
      }
    }

    return {
      sheetNames: Object.keys(parsedSheets),
      sheets: parsedSheets
    };
  }

  function detectLanguageHeuristic(text) {
    const s = String(text || '');
    if (/[\uAC00-\uD7A3]/.test(s)) return 'ko';
    if (/[\u3040-\u30FF\u4E00-\u9FAF]/.test(s)) return 'ja';
    if (/[\u0400-\u04FF]/.test(s)) return 'ru';
    return 'en';
  }

  /**
   * Transform mapped records into canonical LexemeEntry objects.
   */
  function buildEntriesFromMappedRows(records, columnMapping, options = {}) {
    const defaultLanguage = options.defaultLanguage || 'auto';
    const sourceLabel = options.source || 'csv_import';
    const defaultTag = options.defaultTag || '';
    const entries = [];

    (records || []).forEach((row) => {
      const mapped = { translations: {} };
      Object.entries(columnMapping || {}).forEach(([header, cfg]) => {
        const field = typeof cfg === 'string' ? cfg : cfg.field;
        if (!field) return;
        const val = row[header] !== undefined ? String(row[header]).trim() : '';
        if (!val) return;

        if (['ko', 'en', 'ru', 'ja'].includes(field)) {
          mapped.translations[field] = val;
        } else {
          mapped[field] = val;
        }
      });

      // Fallback if lemma wasn't mapped directly
      if (!mapped.lemma) {
        const fallbackKey = Object.keys(mapped.translations).find((k) => mapped.translations[k]);
        if (fallbackKey) {
          mapped.lemma = mapped.translations[fallbackKey];
          if (!mapped.language) mapped.language = fallbackKey;
        }
      }

      if (!mapped.lemma) return;

      const lang = mapped.language
        ? mapped.language.toLowerCase()
        : (defaultLanguage === 'auto' ? detectLanguageHeuristic(mapped.lemma) : defaultLanguage);

      // Build primary meaning from meaning column or Korean/English translation
      const primaryMeaning = mapped.meaning
        || (lang !== 'ko' && mapped.translations.ko)
        || (lang !== 'en' && mapped.translations.en)
        || Object.values(mapped.translations).find((v) => v && v !== mapped.lemma)
        || '(가져온 어휘 - 뜻 보완 필요)';

      // Support multi-sense delimiter '||' in meaning cells
      const rawMeanings = primaryMeaning.split('||').map((m) => m.trim()).filter(Boolean);
      const senses = rawMeanings.map((m, idx) => ({
        order: idx + 1,
        pos: mapped.pos || '',
        meaning: m,
        translations: mapped.translations,
        example: idx === 0 ? (mapped.example || '') : '',
        exampleTranslation: idx === 0 ? (mapped.exampleTranslation || '') : ''
      }));

      const inflections = mapped.inflections
        ? mapped.inflections.split(/[;|]/).map((item) => item.trim()).filter(Boolean)
        : [];

      const tags = mapped.tags
        ? mapped.tags.split(/[,;|]/).map((t) => t.trim().replace(/^#/, '')).filter(Boolean)
        : [];
      if (defaultTag && !tags.includes(defaultTag)) {
        tags.push(defaultTag);
      }

      entries.push(Schema.createLexemeEntry({
        language: lang,
        lemma: mapped.lemma,
        homonymIndex: parseInt(mapped.homonymIndex, 10) || 1,
        pronunciation: mapped.pronunciation || '',
        senses,
        inflections,
        tags,
        provenance: {
          source: sourceLabel,
          adapter: sourceLabel === 'excel_import' ? 'OfflineXLSXParser' : 'OfflineCSVParser',
          enrichedFields: [],
          updatedAt: new Date().toISOString()
        },
        reviewStatus: mapped.reviewStatus || 'verified'
      }));
    });

    return entries;
  }

  return {
    HEADER_ALIASES,
    autoMapColumns,
    parseDelimitedText,
    parseXlsxArrayBuffer,
    detectLanguageHeuristic,
    buildEntriesFromMappedRows
  };
}));
