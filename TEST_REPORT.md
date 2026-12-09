# 테스트 보고서 (Test Report) — Universal Multilingual Vocabulary

- **점검 일시**: 2026-12-09
- **테스트 환경**: Python 3 unittest (`openpyxl`, `xml.etree.ElementTree`) + Universal UMD JS Test Suite (`tests/test_suite.js`, `tests/test_runner.html`)
- **데이터 정책 검증**: 실제 개인 단어장 미사용 (합성 데이터 100%), 유료 API/AI 추론/별도 서버 호출 0건

---

## 1. Python 정적·구조·XLSX 호환성 자동 검증 결과 (`tests/test_excel_and_schema.py`)

| 테스트 ID | 검증 항목 | 검증 내용 | 결과 |
| :--- | :--- | :--- | :--- |
| `test_01` | 필수 산출물 및 디렉토리 무결성 | `index.html`, `styles.css`, `src/*.js`(11개), `samples/*`, `tests/*` 존재 여부 | **PASS** |
| `test_02` | JS 구문 균형 및 유료 API/서버 차단 | 중괄호/괄호 쌍 검증 및 `openai`, `anthropic`, `googleapis`, `localhost` URL 미포함 확인 | **PASS** |
| `test_03` | HTML 스크립트 참조 무결성 | `index.html` 내 11개 `<script defer src="...">` 상대 경로 유효성 검증 | **PASS** |
| `test_04` | `.xlsx` XML 구조 및 오프라인 파서 호환성 | `openpyxl` 생성 다중 시트 `.xlsx`의 `workbook.xml`, `rels`, `inlineStr` XML 추출 검증 | **PASS** |
| `test_05` | 공개 사전 어댑터 외부 호출 기본 차단 | `externalCallsEnabled: false`, `useMockAdapter: true` 기본값 고정 확인 | **PASS** |
| `test_06` | SM-2 간격 반복 알고리즘 수학적 동치성 | 1회차(1일) → 2회차(6일) → 오답 리셋(1일, EF=1.96) 참조 구현 대조 검증 | **PASS** |

---

## 2. 브라우저 UMD 모듈 단위·통합 테스트 명세 (`tests/test_suite.js`)

브라우저에서 `tests/test_runner.html`을 열면 아래 9개 스위트가 실시간 실행됩니다.

1. **T01 (언어 레지스트리 및 확장)**: 기본 `ko/en/ru/ja` 등록, 커스텀 언어(`la`) 동적 추가, 러시아어 강세 기호(`U+0301`) 정규화 검증.
2. **T02 (동음이의어·다의어·굴절형 스키마)**: 단일 표제어 하위 복수 `senses[]`, `inflections[]`, `auto_needs_review` 상태 생성 검증.
3. **T03 (3단계 중복 탐지)**: 완전중복(`exact_duplicate`), 동음이의/다의어 분기(`homonym_or_polysemy`, 다음 번호 자동 채번), 굴절형 역추적(`inflection_match`) 검증.
4. **T04 (모의 사전 어댑터 및 차단 가드)**: 승인 전 `forceExternal: true` 요청 차단(`blocked: true`) 및 모의 사전 동음이의어 후보 반환 검증.
5. **T05 (CSV 파싱 및 열 자동 매핑)**: 한글/영문/혼합 헤더(`단어`, `뜻`, `발음`, `품사`, `굴절형`, `분야`) 자동 매핑 및 엔트리 변환 검증.
6. **T06 (SM-2 간격 반복 및 오답 통계)**: 반복 횟수 증가, 난이도 계수(EF 하한 1.3), 망각(Lapse) 카운트 누적 검증.
7. **T07 (객관식 및 주관식 퀴즈 채점)**: 동일 언어/품사 기반 4지선다 오답 선지 구성 및 굴절형 입력 정답 인정(`inflection_accepted`) 검증.
8. **T08 (Anki 호환 CSV 내보내기)**: UTF-8 BOM(`﻿`), `#separator:Comma`, `#html:true`, `#tags column:9` 및 계층 태그 출력 검증.
9. **T09 (로컬 백업·복원 무결성)**: JSON 스냅샷 직렬화 후 재파싱 시 어휘 및 사용자 설정 무손실 복원 검증.
