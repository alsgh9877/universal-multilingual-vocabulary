(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.UMV = root.UMV || {};
    root.UMV.DictionaryAdapter = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // Policy: External network calls are disabled by default until explicit user approval.
  const DEFAULT_POLICY = {
    externalCallsEnabled: false,
    useMockAdapter: true,
    requireApprovalForExternal: true
  };

  // Curated synthetic mock lexical knowledge base (no external network required)
  const MOCK_LEXICON = {
    'ko:배': [
      {
        homonymIndex: 1,
        etymologyNote: '과일(梨)',
        pronunciation: '[배] / bae',
        senses: [
          { pos: '명사', meaning: '배나무의 열매 (과일)', translations: { ko: '배', en: 'pear', ru: 'груша', ja: '梨(なし)' }, example: '가을에는 달콤한 배가 제철이다.', exampleTranslation: 'Sweet pears are in season in autumn.' }
        ],
        inflections: [{ form: '배가', grammarTag: '주격' }, { form: '배를', grammarTag: '목적격' }],
        tags: ['음식·식재료', '자연']
      },
      {
        homonymIndex: 2,
        etymologyNote: '선박(舟/船)',
        pronunciation: '[배] / bae',
        senses: [
          { pos: '명사', meaning: '사람이나 짐을 싣고 물 위로 다니는 탈것', translations: { ko: '배', en: 'ship / boat', ru: 'корабль / лодка', ja: '船(ふね)' }, example: '항구에서 큰 배가 출항했다.', exampleTranslation: 'A large ship departed from the port.' }
        ],
        inflections: [{ form: '배를 타다', grammarTag: '관용구' }],
        tags: ['교통·여행']
      },
      {
        homonymIndex: 3,
        etymologyNote: '신체(腹)',
        pronunciation: '[배] / bae',
        senses: [
          { pos: '명사', meaning: '사람이나 동물의 몸에서 위장·창자 등이 들어 있는 부분', translations: { ko: '배', en: 'stomach / belly', ru: 'живот', ja: 'お腹(おなか)' }, example: '너무 많이 먹어서 배가 부르다.', exampleTranslation: 'I am full because I ate too much.' }
        ],
        inflections: [{ form: '배가 고프다', grammarTag: '관용구' }],
        tags: ['신체·건강']
      }
    ],
    'en:bank': [
      {
        homonymIndex: 1,
        etymologyNote: '금융기관 (from Italian banca)',
        pronunciation: '/bæŋk/',
        senses: [
          { pos: 'noun', meaning: '은행, 금융 기관', translations: { ko: '은행', en: 'bank', ru: 'банк', ja: '銀行(ぎんこう)' }, example: 'The central bank kept interest rates unchanged.', exampleTranslation: '중앙은행은 금리를 동결했다.' },
          { pos: 'verb', meaning: '예금하다, 은행과 거래하다', translations: { ko: '예금하다', en: 'to bank', ru: 'класть в банк', ja: '預金する' }, example: 'Where do you bank?', exampleTranslation: '어느 은행과 거래하세요?' }
        ],
        inflections: [{ form: 'banks', grammarTag: '복수형/3sg' }, { form: 'banked', grammarTag: '과거형' }, { form: 'banking', grammarTag: '현재분사' }],
        tags: ['경제·금융']
      },
      {
        homonymIndex: 2,
        etymologyNote: '지형 (from Old Norse bakki)',
        pronunciation: '/bæŋk/',
        senses: [
          { pos: 'noun', meaning: '강둑, 제방, 경사면', translations: { ko: '강둑, 제방', en: 'riverbank', ru: 'берег реки', ja: '土手(どて)・岸' }, example: 'We walked along the grassy bank of the river.', exampleTranslation: '우리는 풀밭이 우거진 강둑을 따라 걸었다.' }
        ],
        inflections: [{ form: 'riverbank', grammarTag: '파생어' }],
        tags: ['자연·지리']
      }
    ],
    'en:run': [
      {
        homonymIndex: 1,
        etymologyNote: '다의어 동사/명사',
        pronunciation: '/rʌn/',
        senses: [
          { pos: 'verb', meaning: '달리다, 뛰다', translations: { ko: '달리다', en: 'run', ru: 'бежать', ja: '走る(はしる)' }, example: 'She runs five kilometers every morning.', exampleTranslation: '그녀는 매일 아침 5킬로미터를 달린다.' },
          { pos: 'verb', meaning: '(사업·프로그램을) 운영하다, 실행하다', translations: { ko: '운영하다, 실행하다', en: 'operate / execute', ru: 'управлять / запускать', ja: '運営する・実行する' }, example: 'The script runs locally without a server.', exampleTranslation: '그 스크립트는 서버 없이 로컬에서 실행된다.' }
        ],
        inflections: [{ form: 'ran', grammarTag: '과거형(Past)' }, { form: 'run', grammarTag: '과거분사(PP)' }, { form: 'running', grammarTag: '현재분사(-ing)' }, { form: 'runs', grammarTag: '3sg' }],
        tags: ['일상회화', 'IT·데이터']
      }
    ],
    'ru:лук': [
      {
        homonymIndex: 1,
        etymologyNote: '식물 (채소)',
        pronunciation: 'лук [luk]',
        senses: [
          { pos: 'существительное(명사)', meaning: '양파, 파', translations: { ko: '양파, 파', en: 'onion', ru: 'лук', ja: '玉ねぎ(たまねぎ)' }, example: 'Нарежьте лук мелкими кубиками.', exampleTranslation: '양파를 잘게 깍둑썰기 하세요.' }
        ],
        inflections: [{ form: 'лука', grammarTag: '생격(Род.)' }, { form: 'луком', grammarTag: '조격(Тв.)' }],
        tags: ['음식·식재료']
      },
      {
        homonymIndex: 2,
        etymologyNote: '무기 (궁술)',
        pronunciation: 'лук [luk]',
        senses: [
          { pos: 'существительное(명사)', meaning: '활 (무기)', translations: { ko: '활', en: 'bow (weapon)', ru: 'лук', ja: '弓(ゆみ)' }, example: 'Древний воин натянул лук.', exampleTranslation: '고대 전사가 활시위를 당겼다.' }
        ],
        inflections: [{ form: 'луки', grammarTag: '복수주격' }, { form: 'из лука', grammarTag: '생격+전치사' }],
        tags: ['역사·군사']
      }
    ],
    'ru:писать': [
      {
        homonymIndex: 1,
        etymologyNote: '불완료상 동사 (спряжение I)',
        pronunciation: 'писа́ть [pʲɪˈsatʲ]',
        senses: [
          { pos: 'глагол(동사)', meaning: '쓰다, 집필하다, 작성하다', translations: { ko: '쓰다, 작성하다', en: 'to write', ru: 'писать', ja: '書く(かく)' }, example: 'Он пишет научную статью по истории.', exampleTranslation: '그는 역사학 학술 논문을 쓰고 있다.' }
        ],
        inflections: [
          { form: 'пишу', grammarTag: '1인칭단수(я)' },
          { form: 'пишешь', grammarTag: '2인칭단수(ты)' },
          { form: 'пишет', grammarTag: '3인칭단수(он/она)' },
          { form: 'пишут', grammarTag: '3인칭복수(они)' },
          { form: 'писал', grammarTag: '과거남성(Прош.)' },
          { form: 'написать', grammarTag: '완료상(СВ)' }
        ],
        tags: ['학술·연구', '기초동사']
      }
    ],
    'ja:橋': [
      {
        homonymIndex: 1,
        etymologyNote: '동음이의어 (はし - 미고형 악센트)',
        pronunciation: 'はし (hashi) [0]',
        senses: [
          { pos: '名詞(명사)', meaning: '다리, 교량', translations: { ko: '다리(교량)', en: 'bridge', ru: 'мост', ja: '橋' }, example: '川に新しい橋がかかった。', exampleTranslation: '강에 새로운 다리가 놓였다.' }
        ],
        inflections: [{ form: '橋を渡る', grammarTag: '관용구' }],
        tags: ['교통·여행', '도시·건축']
      }
    ],
    'ja:箸': [
      {
        homonymIndex: 1,
        etymologyNote: '동음이의어 (はし - 두고형 악센트)',
        pronunciation: 'はし (hashi) [1]',
        senses: [
          { pos: '名詞(명사)', meaning: '젓가락', translations: { ko: '젓가락', en: 'chopsticks', ru: 'палочки для еды', ja: '箸' }, example: '日本の箸は先が細い。', exampleTranslation: '일본 젓가락은 끝이 가늘다.' }
        ],
        inflections: [{ form: 'お箸', grammarTag: '미화어' }],
        tags: ['음식·식문화']
      }
    ],
    'ja:食べる': [
      {
        homonymIndex: 1,
        etymologyNote: '상일단 동사 (一段動詞)',
        pronunciation: 'たべる (taberu)',
        senses: [
          { pos: '動詞(동사)', meaning: '먹다, 식사하다', translations: { ko: '먹다', en: 'to eat', ru: 'есть / кушать', ja: '食べる' }, example: '昼ごはんに玄米と卵を食べます。', exampleTranslation: '점심으로 현미밥과 달걀을 먹습니다.' }
        ],
        inflections: [
          { form: '食べます', grammarTag: 'ます형(정중)' },
          { form: '食べない', grammarTag: 'ない형(부정)' },
          { form: '食べた', grammarTag: 'た형(과거)' },
          { form: '食べて', grammarTag: 'て형(연결)' }
        ],
        tags: ['일상회화', '기초동사']
      }
    ]
  };

  class DictionaryAdapter {
    constructor(policy = {}) {
      this.policy = Object.assign({}, DEFAULT_POLICY, policy);
      this.externalRequestLog = [];
    }

    setExternalApproval(approved) {
      this.policy.externalCallsEnabled = Boolean(approved);
    }

    getStatus() {
      return {
        mode: this.policy.externalCallsEnabled ? 'external_approved' : 'mock_offline_only',
        externalCallsEnabled: this.policy.externalCallsEnabled,
        supportedOpenSources: [
          { id: 'wiktionary_rest', name: 'Wiktionary REST API (CC BY-SA 3.0)', status: this.policy.externalCallsEnabled ? 'ready' : 'disabled_pending_approval' },
          { id: 'free_dict_api', name: 'Free Dictionary API (CC BY-SA 3.0)', status: this.policy.externalCallsEnabled ? 'ready' : 'disabled_pending_approval' },
          { id: 'jisho_jmdict', name: 'Jisho / JMdict API (CC BY-SA 4.0)', status: this.policy.externalCallsEnabled ? 'ready' : 'disabled_pending_approval' },
          { id: 'openrussian_cc', name: 'OpenRussian Dataset (CC BY-SA)', status: this.policy.externalCallsEnabled ? 'ready' : 'disabled_pending_approval' }
        ]
      };
    }

    /**
     * Lookup a lemma in mock dictionary (or gated external adapter).
     * Returns candidate entries with explicit provenance metadata.
     */
    async lookup(lemma, language = 'en', options = {}) {
      const cleanLemma = String(lemma || '').trim();
      const lang = String(language || 'en').trim().toLowerCase();
      if (!cleanLemma) {
        return { ok: false, error: '검색할 표제어를 입력하세요.', candidates: [] };
      }

      if (options.forceExternal && !this.policy.externalCallsEnabled) {
        this.externalRequestLog.push({ lemma: cleanLemma, lang, blockedAt: new Date().toISOString() });
        return {
          ok: false,
          blocked: true,
          error: '보안/비용 정책에 의해 실제 외부 사전 API 호출이 비활성화되어 있습니다. 설정에서 명시적 승인 후 활성화하거나 오프라인 모의 사전(Mock)을 사용하세요.',
          candidates: []
        };
      }

      const exactKey = `${lang}:${cleanLemma}`;
      const lowerKey = `${lang}:${cleanLemma.toLowerCase().replace(/\u0301/g, '')}`;
      const matches = MOCK_LEXICON[exactKey] || MOCK_LEXICON[lowerKey];

      if (matches && matches.length > 0) {
        return {
          ok: true,
          source: 'mock_dictionary',
          adapter: 'MockOpenDict-v1.0 (Wiktionary/JMdict/OpenRussian Schema)',
          candidates: matches.map((item) => ({
            language: lang,
            lemma: cleanLemma,
            homonymIndex: item.homonymIndex || 1,
            etymologyNote: item.etymologyNote || '',
            pronunciation: item.pronunciation || '',
            senses: JSON.parse(JSON.stringify(item.senses)),
            inflections: JSON.parse(JSON.stringify(item.inflections || [])),
            tags: [...(item.tags || [])],
            provenance: {
              source: 'mock_dictionary',
              adapter: 'MockOpenDict-v1.0',
              enrichedFields: ['pronunciation', 'senses', 'inflections', 'tags'],
              updatedAt: new Date().toISOString()
            },
            reviewStatus: 'auto_needs_review'
          }))
        };
      }

      // Deterministic morphological/phonetic heuristic fallback for unseeded words
      const heuristic = this._buildHeuristicCandidate(cleanLemma, lang);
      return {
        ok: true,
        source: 'mock_dictionary',
        adapter: 'MockHeuristicFallback-v1.0',
        isHeuristicFallback: true,
        candidates: [heuristic]
      };
    }

    _buildHeuristicCandidate(lemma, lang) {
      let pronunciation = `/${lemma}/`;
      let pos = '명사';
      const inflections = [];

      if (lang === 'en') {
        pronunciation = `/${lemma.toLowerCase()}/`;
        if (lemma.endsWith('ly')) pos = 'adverb';
        else if (lemma.endsWith('tion') || lemma.endsWith('ment') || lemma.endsWith('ness')) pos = 'noun';
        else if (lemma.endsWith('ive') || lemma.endsWith('ous') || lemma.endsWith('able')) pos = 'adjective';
        else pos = 'noun / verb';
        inflections.push({ form: `${lemma}s`, grammarTag: '복수형/3sg', reading: '', note: '모의 규칙 추정' });
      } else if (lang === 'ru') {
        pronunciation = `${lemma} [모의전사]`;
        if (lemma.endsWith('ть') || lemma.endsWith('ться')) {
          pos = 'глагол(동사)';
          const stem = lemma.replace(/ть(ся)?$/, '');
          inflections.push({ form: `${stem}л`, grammarTag: '과거남성(추정)', reading: '', note: '모의 규칙 추정' });
        } else if (lemma.endsWith('ый') || lemma.endsWith('ий') || lemma.endsWith('ая')) {
          pos = 'прилагательное(형용사)';
        } else {
          pos = 'существительное(명사)';
        }
      } else if (lang === 'ja') {
        pronunciation = `${lemma} (요미가나 검토 필요)`;
        if (lemma.endsWith('る') || lemma.endsWith('う') || lemma.endsWith('く') || lemma.endsWith('す')) {
          pos = '動詞(동사)';
        } else if (lemma.endsWith('い')) {
          pos = '形容詞(い형용사)';
        } else {
          pos = '名詞(명사)';
        }
      } else if (lang === 'ko') {
        pronunciation = `[${lemma}]`;
        if (lemma.endsWith('다')) {
          pos = '동사/형용사';
          const stem = lemma.slice(0, -1);
          inflections.push({ form: `${stem}고`, grammarTag: '연결형(추정)', reading: '', note: '모의 규칙 추정' });
        }
      }

      return {
        language: lang,
        lemma,
        homonymIndex: 1,
        etymologyNote: '모의 사전 휴리스틱 보완 (검토 필수)',
        pronunciation,
        senses: [
          {
            pos,
            meaning: `[자동보완-검토필요] ${lemma}의 뜻`,
            translations: {
              ko: lang === 'ko' ? lemma : `[검토필요] ${lemma}`,
              en: lang === 'en' ? lemma : '',
              ru: lang === 'ru' ? lemma : '',
              ja: lang === 'ja' ? lemma : ''
            },
            example: '',
            exampleTranslation: '',
            note: '모의 사전 미등록 표제어 — 형태소 패턴 기반 임시 보완'
          }
        ],
        inflections,
        tags: ['자동보완'],
        provenance: {
          source: 'mock_dictionary',
          adapter: 'MockHeuristicFallback-v1.0',
          enrichedFields: ['pronunciation', 'pos', 'meaning', 'inflections'],
          updatedAt: new Date().toISOString()
        },
        reviewStatus: 'auto_needs_review'
      };
    }

    /**
     * Batch enrich existing entries that are missing pronunciation, POS, or examples.
     */
    async enrichEntries(entries) {
      const updated = [];
      let enrichedCount = 0;

      for (const entry of entries) {
        const needsEnrich = !entry.pronunciation ||
          !entry.senses ||
          entry.senses.length === 0 ||
          !entry.senses[0].pos ||
          !entry.senses[0].example;

        if (!needsEnrich) {
          updated.push(entry);
          continue;
        }

        const res = await this.lookup(entry.lemma, entry.language);
        if (res.ok && res.candidates.length > 0) {
          const match = res.candidates.find((c) => c.homonymIndex === entry.homonymIndex) || res.candidates[0];
          const enrichedFields = [];
          const copy = JSON.parse(JSON.stringify(entry));

          if (!copy.pronunciation && match.pronunciation) {
            copy.pronunciation = match.pronunciation;
            enrichedFields.push('pronunciation');
          }
          if (copy.senses && copy.senses[0] && match.senses && match.senses[0]) {
            if (!copy.senses[0].pos && match.senses[0].pos) {
              copy.senses[0].pos = match.senses[0].pos;
              enrichedFields.push('pos');
            }
            if (!copy.senses[0].example && match.senses[0].example) {
              copy.senses[0].example = match.senses[0].example;
              copy.senses[0].exampleTranslation = match.senses[0].exampleTranslation || '';
              enrichedFields.push('example');
            }
          }
          if ((!copy.inflections || copy.inflections.length === 0) && match.inflections && match.inflections.length > 0) {
            copy.inflections = match.inflections;
            enrichedFields.push('inflections');
          }

          if (enrichedFields.length > 0) {
            enrichedCount += 1;
            copy.provenance = {
              source: 'mock_dictionary',
              adapter: res.adapter,
              enrichedFields,
              updatedAt: new Date().toISOString()
            };
            copy.reviewStatus = 'auto_needs_review';
          }
          updated.push(copy);
        } else {
          updated.push(entry);
        }
      }

      return { entries: updated, enrichedCount };
    }
  }

  return {
    DEFAULT_POLICY,
    MOCK_LEXICON,
    DictionaryAdapter
  };
}));
