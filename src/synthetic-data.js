(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./schema'));
  } else {
    root.UMV = root.UMV || {};
    root.UMV.SyntheticData = factory(root.UMV.Schema);
  }
}(typeof self !== 'undefined' ? self : this, function (Schema) {
  'use strict';

  function getSyntheticDataset() {
    const now = new Date();
    const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString();
    const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString();

    const rawItems = [
      {
        language: 'ko',
        lemma: '배',
        homonymIndex: 1,
        etymologyNote: '동음이의어 ① 과일(梨)',
        pronunciation: '[배] / bae',
        senses: [
          { pos: '명사', meaning: '배나무의 열매 (과일)', translations: { ko: '배', en: 'pear', ru: 'груша', ja: '梨(なし)' }, example: '시원하고 아삭한 배를 깎아 먹었다.', exampleTranslation: 'I peeled and ate a crisp, cool pear.' }
        ],
        inflections: [{ form: '배가', grammarTag: '주격' }, { form: '배를', grammarTag: '목적격' }],
        tags: ['음식·식재료', '동음이의어'],
        provenance: { source: 'manual', adapter: 'SyntheticSeed-v1' },
        reviewStatus: 'verified',
        srs: { repetitions: 2, intervalDays: 6, easeFactor: 2.6, dueDate: tomorrow, totalReviews: 2, correctCount: 2, wrongCount: 0, lapses: 0 }
      },
      {
        language: 'ko',
        lemma: '배',
        homonymIndex: 2,
        etymologyNote: '동음이의어 ② 선박(船)',
        pronunciation: '[배] / bae',
        senses: [
          { pos: '명사', meaning: '물 위로 사람이나 짐을 실어 나르는 탈것', translations: { ko: '배', en: 'ship / boat', ru: 'корабль', ja: '船(ふね)' }, example: '섬으로 들어가기 위해 아침 첫 배를 탔다.', exampleTranslation: 'We took the first morning ferry to enter the island.' }
        ],
        inflections: [{ form: '배편', grammarTag: '파생명사' }],
        tags: ['교통·여행', '동음이의어'],
        provenance: { source: 'manual', adapter: 'SyntheticSeed-v1' },
        reviewStatus: 'verified',
        srs: { repetitions: 1, intervalDays: 1, easeFactor: 2.5, dueDate: yesterday, totalReviews: 1, correctCount: 1, wrongCount: 0, lapses: 0 }
      },
      {
        language: 'en',
        lemma: 'bank',
        homonymIndex: 1,
        etymologyNote: '동음이의어 ① 금융기관',
        pronunciation: '/bæŋk/',
        senses: [
          { pos: 'noun', meaning: '은행, 금융 기관', translations: { ko: '은행', en: 'bank', ru: 'банк', ja: '銀行' }, example: 'Central banks adjust liquidity through open market operations.', exampleTranslation: '중앙은행은 공개시장조작을 통해 유동성을 조절한다.' },
          { pos: 'verb', meaning: '예금하다, 은행과 거래하다', translations: { ko: '예금하다', en: 'to bank', ru: 'класть в банк', ja: '預金する' }, example: 'You can bank your savings safely.', exampleTranslation: '저축액을 안전하게 예금할 수 있다.' }
        ],
        inflections: [{ form: 'banks', grammarTag: '복수형/3sg' }, { form: 'banked', grammarTag: '과거형' }],
        tags: ['경제·금융', '다의어', '동음이의어'],
        provenance: { source: 'mock_dictionary', adapter: 'MockOpenDict-v1.0', enrichedFields: ['pronunciation', 'inflections'] },
        reviewStatus: 'auto_needs_review',
        srs: { repetitions: 0, intervalDays: 1, easeFactor: 2.36, dueDate: yesterday, totalReviews: 2, correctCount: 1, wrongCount: 1, lapses: 1 }
      },
      {
        language: 'en',
        lemma: 'bank',
        homonymIndex: 2,
        etymologyNote: '동음이의어 ② 강둑·제방',
        pronunciation: '/bæŋk/',
        senses: [
          { pos: 'noun', meaning: '강둑, 제방, 경사지', translations: { ko: '강둑, 제방', en: 'riverbank', ru: 'берег реки', ja: '土手・岸' }, example: 'Ancient settlements often developed along river banks.', exampleTranslation: '고대 취락은 종종 강둑을 따라 발달했다.' }
        ],
        inflections: [{ form: 'riverbank', grammarTag: '복합명사' }],
        tags: ['지리·역사', '동음이의어'],
        provenance: { source: 'manual', adapter: 'SyntheticSeed-v1' },
        reviewStatus: 'verified',
        srs: { repetitions: 0, intervalDays: 0, easeFactor: 2.5, dueDate: yesterday, totalReviews: 0, correctCount: 0, wrongCount: 0, lapses: 0 }
      },
      {
        language: 'ru',
        lemma: 'писать',
        homonymIndex: 1,
        etymologyNote: '불완료상 동사 (원형)',
        pronunciation: 'писа́ть [pʲɪˈsatʲ]',
        senses: [
          { pos: 'глагол(동사)', meaning: '쓰다, 집필하다, 작성하다', translations: { ko: '쓰다, 작성하다', en: 'to write', ru: 'писать', ja: '書く' }, example: 'Исследователь пишет отчёт на основе синтетических данных.', exampleTranslation: '연구자는 합성 데이터를 바탕으로 보고서를 작성한다.' },
          { pos: 'глагол(동사)', meaning: '그림을 그리다 (회화)', translations: { ko: '그림을 그리다', en: 'to paint', ru: 'писать картину', ja: '絵を描く' }, example: 'Художник пишет портрет маслом.', exampleTranslation: '화가가 유화로 초상화를 그린다.' }
        ],
        inflections: [
          { form: 'пишу', grammarTag: '1인칭단수(я)' },
          { form: 'пишешь', grammarTag: '2인칭단수(ты)' },
          { form: 'пишет', grammarTag: '3인칭단수(он/она)' },
          { form: 'писал', grammarTag: '과거남성(Прош.)' },
          { form: 'написать', grammarTag: '완료상(СВ)' }
        ],
        tags: ['기초동사', '다의어', '굴절형'],
        provenance: { source: 'mock_dictionary', adapter: 'MockOpenDict-v1.0', enrichedFields: ['pronunciation', 'senses', 'inflections'] },
        reviewStatus: 'auto_needs_review',
        srs: { repetitions: 0, intervalDays: 1, easeFactor: 2.22, dueDate: yesterday, totalReviews: 3, correctCount: 1, wrongCount: 2, lapses: 2 }
      },
      {
        language: 'ru',
        lemma: 'лук',
        homonymIndex: 1,
        etymologyNote: '동음이의어 ① 채소(양파)',
        pronunciation: 'лук [luk]',
        senses: [
          { pos: 'существительное(명사)', meaning: '양파, 파', translations: { ko: '양파, 파', en: 'onion', ru: 'лук', ja: '玉ねぎ' }, example: 'Зелёный лук добавляют в салат.', exampleTranslation: '쪽파를 샐러드에 넣는다.' }
        ],
        inflections: [{ form: 'лука', grammarTag: '생격(Род.)' }],
        tags: ['음식·식재료', '동음이의어'],
        provenance: { source: 'excel_import', adapter: 'OfflineXLSXParser' },
        reviewStatus: 'verified',
        srs: { repetitions: 1, intervalDays: 1, easeFactor: 2.5, dueDate: yesterday, totalReviews: 1, correctCount: 1, wrongCount: 0, lapses: 0 }
      },
      {
        language: 'ja',
        lemma: '橋',
        homonymIndex: 1,
        etymologyNote: '동음이의어 (はし - 교량)',
        pronunciation: 'はし (hashi)',
        senses: [
          { pos: '名詞(명사)', meaning: '다리, 교량', translations: { ko: '다리(교량)', en: 'bridge', ru: 'мост', ja: '橋' }, example: '石造りの古い橋を渡る。', exampleTranslation: '돌로 만든 오래된 다리를 건너다.' }
        ],
        inflections: [{ form: '橋梁', grammarTag: '한자숙어' }],
        tags: ['교통·여행', '동음이의어'],
        provenance: { source: 'csv_import', adapter: 'OfflineCSVParser' },
        reviewStatus: 'verified',
        srs: { repetitions: 2, intervalDays: 6, easeFactor: 2.5, dueDate: tomorrow, totalReviews: 2, correctCount: 2, wrongCount: 0, lapses: 0 }
      },
      {
        language: 'ja',
        lemma: '食べる',
        homonymIndex: 1,
        etymologyNote: '상일단 동사 활용 예시',
        pronunciation: 'たべる (taberu)',
        senses: [
          { pos: '動詞(동사)', meaning: '먹다, 식사하다', translations: { ko: '먹다', en: 'to eat', ru: 'есть', ja: '食べる' }, example: '毎日バランスの良い食事を食べる。', exampleTranslation: '매일 균형 잡힌 식사를 한다.' }
        ],
        inflections: [
          { form: '食べます', grammarTag: 'ます형(정중)' },
          { form: '食べた', grammarTag: 'た형(과거)' },
          { form: '食べない', grammarTag: 'ない형(부정)' }
        ],
        tags: ['기초동사', '굴절형'],
        provenance: { source: 'mock_dictionary', adapter: 'MockOpenDict-v1.0', enrichedFields: ['inflections'] },
        reviewStatus: 'auto_needs_review',
        srs: { repetitions: 0, intervalDays: 1, easeFactor: 2.36, dueDate: yesterday, totalReviews: 2, correctCount: 1, wrongCount: 1, lapses: 1 }
      }
    ];

    return rawItems.map((item) => Schema.createLexemeEntry(item));
  }

  return {
    getSyntheticDataset
  };
}));
