(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.UMV = root.UMV || {};
    root.UMV.Languages = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const DEFAULT_LANGUAGES = {
    ko: {
      code: 'ko',
      name: '한국어',
      nativeName: '한국어',
      phoneticLabel: '표준발음 / 로마자',
      direction: 'ltr',
      inflectionPresets: ['현재형', '과거형', '미래형', '존댓말', '연결형', '피동/사동'],
      posList: ['명사', '동사', '형용사', '부사', '관형사', '조사', '숙어/표현']
    },
    en: {
      code: 'en',
      name: '영어',
      nativeName: 'English',
      phoneticLabel: 'IPA 발음기호',
      direction: 'ltr',
      inflectionPresets: ['3인칭단수(3sg)', '과거형(Past)', '과거분사(PP)', '현재분사(-ing)', '복수형(Plural)', '비교급/최상급'],
      posList: ['noun', 'verb', 'adjective', 'adverb', 'preposition', 'conjunction', 'idiom']
    },
    ru: {
      code: 'ru',
      name: '러시아어',
      nativeName: 'Русский',
      phoneticLabel: '강세(Ударение) / 전사',
      direction: 'ltr',
      inflectionPresets: ['주격(Им.)', '생격(Род.)', '여격(Дат.)', '대격(Вин.)', '조격(Тв.)', '전치격(Пр.)', '1인칭단수(я)', '3인칭복수(они)', '과거형(Прош.)', '완료상(СВ)'],
      posList: ['существительное(명사)', 'глагол(동사)', 'прилагательное(형용사)', 'наречие(부사)', 'предлог(전치사)', 'фразеологизм(숙어)']
    },
    ja: {
      code: 'ja',
      name: '일본어',
      nativeName: '日本語',
      phoneticLabel: '요미가나(読み方) / 로마자',
      direction: 'ltr',
      inflectionPresets: ['ます형(정중)', 'ない형(부정)', 'た형(과거)', 'て형(연결)', '가능형', '수동형', '사역형'],
      posList: ['名詞(명사)', '動詞(동사)', '形容詞(い형용사)', '形容動詞(な형용사)', '副詞(부사)', '慣用句(관용구)']
    }
  };

  class LanguageRegistry {
    constructor(customLanguages = {}) {
      this.languages = JSON.parse(JSON.stringify(DEFAULT_LANGUAGES));
      if (customLanguages && typeof customLanguages === 'object') {
        Object.keys(customLanguages).forEach((code) => {
          this.registerLanguage(customLanguages[code]);
        });
      }
    }

    registerLanguage(langConfig) {
      if (!langConfig || !langConfig.code) {
        throw new Error('언어 코드(code)는 필수입니다.');
      }
      const code = String(langConfig.code).trim().toLowerCase();
      this.languages[code] = {
        code,
        name: langConfig.name || code.toUpperCase(),
        nativeName: langConfig.nativeName || langConfig.name || code.toUpperCase(),
        phoneticLabel: langConfig.phoneticLabel || '발음 표기',
        direction: langConfig.direction === 'rtl' ? 'rtl' : 'ltr',
        inflectionPresets: Array.isArray(langConfig.inflectionPresets) && langConfig.inflectionPresets.length
          ? langConfig.inflectionPresets
          : ['기본형', '활용형1', '활용형2'],
        posList: Array.isArray(langConfig.posList) && langConfig.posList.length
          ? langConfig.posList
          : ['명사', '동사', '형용사', '부사', '표현'],
        isCustom: !DEFAULT_LANGUAGES[code]
      };
      return this.languages[code];
    }

    get(code) {
      const normalized = String(code || '').trim().toLowerCase();
      return this.languages[normalized] || {
        code: normalized || 'unknown',
        name: normalized || '기타',
        nativeName: normalized || 'Other',
        phoneticLabel: '발음 표기',
        direction: 'ltr',
        inflectionPresets: ['활용형'],
        posList: ['기타'],
        isCustom: true
      };
    }

    getAll() {
      return Object.values(this.languages);
    }

    getCustomLanguages() {
      const custom = {};
      Object.keys(this.languages).forEach((code) => {
        if (this.languages[code].isCustom) {
          custom[code] = this.languages[code];
        }
      });
      return custom;
    }

    normalizeText(text, langCode) {
      if (text === null || text === undefined) return '';
      let s = String(text).trim().normalize('NFC');
      const code = String(langCode || '').toLowerCase();
      if (code === 'ru') {
        // Strip combining acute accent (U+0301) used for Russian stress marks
        s = s.replace(/\u0301/g, '').toLowerCase();
      } else if (code === 'en') {
        s = s.toLowerCase().replace(/^to\s+/, '');
      } else if (code === 'ja') {
        s = s.replace(/[・〜～]/g, '');
      } else {
        s = s.toLowerCase();
      }
      return s.replace(/\s+/g, ' ').trim();
    }
  }

  return {
    DEFAULT_LANGUAGES,
    LanguageRegistry
  };
}));
