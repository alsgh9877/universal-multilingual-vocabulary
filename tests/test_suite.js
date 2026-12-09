(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(
      require('../src/languages'),
      require('../src/schema'),
      require('../src/srs'),
      require('../src/dedup'),
      require('../src/dictionary-adapter'),
      require('../src/importer'),
      require('../src/exporter'),
      require('../src/quiz'),
      require('../src/storage'),
      require('../src/synthetic-data')
    );
  } else {
    root.UMV_TESTS = factory(
      root.UMV.Languages,
      root.UMV.Schema,
      root.UMV.SRS,
      root.UMV.Dedup,
      root.UMV.DictionaryAdapter,
      root.UMV.Importer,
      root.UMV.Exporter,
      root.UMV.Quiz,
      root.UMV.Storage,
      root.UMV.SyntheticData
    );
  }
}(typeof self !== 'undefined' ? self : this, function (
  Languages, Schema, SRS, Dedup, DictionaryAdapter, Importer, Exporter, Quiz, Storage, SyntheticData
) {
  'use strict';

  function assert(cond, msg) {
    if (!cond) throw new Error(msg || 'Assertion failed');
  }

  async function runAllTests() {
    const results = [];
    async function test(name, fn) {
      const start = performance.now();
      try {
        await fn();
        results.push({ name, passed: true, durationMs: (performance.now() - start).toFixed(2) });
      } catch (err) {
        results.push({ name, passed: false, error: err.message, durationMs: (performance.now() - start).toFixed(2) });
      }
    }

    await test('T01: 기본 4개 언어(ko, en, ru, ja) 및 사용자 정의 언어 확장 등록', () => {
      const reg = new Languages.LanguageRegistry();
      assert(reg.getAll().length === 4, '기본 언어는 4개여야 함');
      reg.registerLanguage({ code: 'la', name: '라틴어', phoneticLabel: '고전발음' });
      assert(reg.get('la').name === '라틴어', '라틴어 확장 등록 실패');
      assert(reg.normalizeText('писа́ть', 'ru') === 'писать', '러시아어 강세 기호 정규화 실패');
    });

    await test('T02: 동음이의어·다의어·굴절형 스키마 및 출처 메타데이터 생성', () => {
      const entry = Schema.createLexemeEntry({
        language: 'ru',
        lemma: 'писать',
        homonymIndex: 1,
        senses: [
          { pos: '동사', meaning: '쓰다' },
          { pos: '동사', meaning: '그리다' }
        ],
        inflections: ['пишу:1인칭단수', 'писал:과거남성'],
        source: 'mock_dictionary'
      });
      assert(entry.senses.length === 2, '다의어 2개 보존 실패');
      assert(entry.inflections.length === 2, '굴절형 2개 보존 실패');
      assert(entry.reviewStatus === 'auto_needs_review', '자동생성 기본 검토상태 오류');
    });

    await test('T03: 3단계 중복 탐지 (완전중복 / 동음이의·다의어 / 굴절형 역추적)', () => {
      const reg = new Languages.LanguageRegistry();
      const seed = SyntheticData.getSyntheticDataset();
      const dupExact = Dedup.inspectDuplicate({ language: 'ko', lemma: '배', meaning: '배나무의 열매' }, seed, reg);
      assert(dupExact.status === 'exact_duplicate', '완전중복 탐지 실패');

      const dupHomonym = Dedup.inspectDuplicate({ language: 'ko', lemma: '배', meaning: '곱절, 두 배' }, seed, reg);
      assert(dupHomonym.status === 'homonym_or_polysemy', '동음이의어/다의어 후보 탐지 실패');
      assert(dupHomonym.suggestedHomonymIndex === 3, '다음 동음이의어 번호(3) 계산 실패');

      const dupInf = Dedup.inspectDuplicate({ language: 'ru', lemma: 'пишу', meaning: '쓴다' }, seed, reg);
      assert(dupInf.status === 'inflection_match', '굴절형 역추적 탐지 실패');
    });

    await test('T04: 모의 사전 어댑터 보완 및 외부 네트워크 호출 기본 차단 검증', async () => {
      const adapter = new DictionaryAdapter.DictionaryAdapter();
      assert(adapter.getStatus().externalCallsEnabled === false, '외부 호출 기본 비활성 위반');

      const blocked = await adapter.lookup('bank', 'en', { forceExternal: true });
      assert(blocked.blocked === true && blocked.ok === false, '승인 전 외부 호출 차단 실패');

      const mockRes = await adapter.lookup('bank', 'en');
      assert(mockRes.ok && mockRes.candidates.length === 2, '모의 사전 동음이의어 2건 조회 실패');
      assert(mockRes.candidates[0].reviewStatus === 'auto_needs_review', '모의 사전 검토필요 플래그 누락');
    });

    await test('T05: CSV 파싱 및 다국어 열 헤더 자동 매핑', () => {
      const csv = '언어,단어,뜻,발음,품사,굴절형,분야\nru,лук,양파,лук [luk],명사,лука:생격,음식';
      const parsed = Importer.parseDelimitedText(csv);
      const mapping = Importer.autoMapColumns(parsed.headers);
      assert(mapping['단어'].field === 'lemma', '단어->lemma 매핑 실패');
      assert(mapping['뜻'].field === 'meaning', '뜻->meaning 매핑 실패');
      assert(mapping['굴절형'].field === 'inflections', '굴절형->inflections 매핑 실패');

      const entries = Importer.buildEntriesFromMappedRows(parsed.records, mapping);
      assert(entries.length === 1 && entries[0].inflections[0].form === 'лука', '매핑 엔트리 빌드 실패');
    });

    await test('T06: SuperMemo-2(SM-2) 간격 반복 알고리즘 및 오답 통계 계산', () => {
      let srs = { repetitions: 0, intervalDays: 0, easeFactor: 2.5 };
      srs = SRS.reviewCard(srs, 4); // 1st pass -> 1 day
      assert(srs.intervalDays === 1 && srs.repetitions === 1, '1회차 간격 오류');
      srs = SRS.reviewCard(srs, 4); // 2nd pass -> 6 days
      assert(srs.intervalDays === 6 && srs.repetitions === 2, '2회차 간격 오류');
      srs = SRS.reviewCard(srs, 1); // Fail -> reset
      assert(srs.intervalDays === 1 && srs.repetitions === 0 && srs.lapses === 1, '오답 리셋 및 Lapse 증가 오류');
    });

    await test('T07: 객관식 4지선다 및 주관식 직접 입력 채점 (러시아어 강세 허용)', () => {
      const seed = SyntheticData.getSyntheticDataset();
      const ruVerb = seed.find((e) => e.lemma === 'писать');
      const mcq = Quiz.generateMultipleChoiceQuestion(ruVerb, seed, 'target_to_ko');
      assert(mcq.options.length === 4 && mcq.options.includes(mcq.correctAnswer), '4지선다 생성 오류');

      const typedOk = Quiz.evaluateTypedAnswer('писать', ruVerb, 'ko_to_target');
      assert(typedOk.isCorrect === true, '원형 입력 정답 판정 실패');

      const typedInf = Quiz.evaluateTypedAnswer('пишу', ruVerb, 'ko_to_target');
      assert(typedInf.isCorrect === true && typedInf.matchType === 'inflection_accepted', '굴절형 정답 인정 실패');
    });

    await test('T08: Anki 호환 UTF-8 BOM CSV 내보내기 형식 검증', () => {
      const seed = SyntheticData.getSyntheticDataset();
      const ankiCsv = Exporter.exportToAnkiCsv(seed);
      assert(ankiCsv.startsWith('\uFEFF#separator:Comma'), 'Anki CSV BOM 및 헤더 디렉티브 누락');
      assert(ankiCsv.includes('lang::ru') && ankiCsv.includes('domain::경제·금융'), 'Anki 계층 태그 출력 누락');
    });

    await test('T09: 로컬 백업 스냅샷 직렬화 및 무손실 복원 검증', () => {
      const sm = new Storage.LocalStorageManager();
      const seed = SyntheticData.getSyntheticDataset();
      const snap = sm.createBackupSnapshot({ entries: seed, customLanguages: {}, settings: { theme: 'dark' } });
      const restored = sm.parseBackupSnapshot(snap);
      assert(restored.entries.length === seed.length && restored.settings.theme === 'dark', '백업/복원 무결성 실패');
    });

    return {
      total: results.length,
      passed: results.filter((r) => r.passed).length,
      failed: results.filter((r) => !r.passed).length,
      results
    };
  }

  return { runAllTests };
}));

// CLI 진입점: `node tests/test_suite.js` 직접 실행 시에도 실제로 검증한다.
// (기존에는 runAllTests export만 있어 무출력 종료 코드 0의 false-pass가 발생했다.)
if (typeof module === 'object' && module.exports && typeof require !== 'undefined' && require.main === module) {
  module.exports.runAllTests().then((r) => {
    for (const t of r.results) {
      console.log(`[${t.passed ? 'PASS' : 'FAIL'}] ${t.name}${t.error ? ' - ' + t.error : ''} (${t.durationMs}ms)`);
    }
    console.log(`\nTotal: ${r.total} | Passed: ${r.passed} | Failed: ${r.failed}`);
    process.exit(r.failed ? 1 : 0);
  }).catch((e) => { console.error(e); process.exit(2); });
}
