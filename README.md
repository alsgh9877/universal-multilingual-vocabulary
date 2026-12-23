# Universal Multilingual Vocabulary (다국어 자동 단어장)

기존 Excel(`.xlsx`) 및 CSV/JSON 단어장을 로컬 환경에서 그대로 재사용할 수 있는 **무서버(Zero-Server)·로컬 우선(Local-First) 다국어 어휘 학습 애플리케이션**입니다.

---

## 1. 핵심 특징 및 설계 원칙

1. **다국어 기본 지원 및 동적 확장 (`src/languages.js`)**
   - **기본 지원**: 한국어(`ko`), 영어(`en`), 러시아어(`ru`), 일본어(`ja`)
   - **동적 확장**: 설정 탭에서 임의의 ISO 언어 코드(`la`, `de`, `fr`, `zh`, `ar` 등), 발음 표기 라벨(병음, IPA, 요미가나, 강세), 문자 방향(`LTR`/`RTL`)을 추가하여 확장 가능
2. **오프라인 Excel · CSV · JSON 가져오기 및 열 자동 매핑 (`src/importer.js`)**
   - 외부 CDN이나 백엔드 없이 브라우저 내장 `DecompressionStream` + `DOMParser`로 `.xlsx` ZIP/XML 구조를 직접 파싱 (다중 시트 선택 지원)
   - 한글·영문·러시아어·일본어 혼합 헤더(`단어`, `Word`, `Слово`, `単語`, `뜻`, `Meaning`, `발음`, `품사`, `굴절형`, `분야` 등) 자동 휴리스틱 매핑 및 수동 보정 UI 제공
3. **공개 사전 데이터 자동 보완 어댑터 (`src/dictionary-adapter.js`)**
   - **기본 정책**: `externalCallsEnabled = false` (실제 외부 네트워크 요청은 사용자 명시적 승인 전까지 코드 레벨에서 차단)
   - 오프라인 내장 **모의 사전 어댑터(`MockOpenDict-v1.0`)** 및 형태소 패턴 휴리스틱 폴백을 통해 발음·품사·뜻·예문·굴절형을 자동 보완
4. **동음이의어 · 다의어 · 굴절형 구조화 (`src/schema.js` & `src/dedup.js`)**
   - **동음이의어(Homonym)**: `homonymIndex` (`배(1)` 과일 vs `배(2)` 선박, `bank(1)` 은행 vs `bank(2)` 강둑, `лук(1)` 양파 vs `лук(2)` 활)로 분리 관리
   - **다의어(Polysemy)**: 단일 표제어 하위 `senses[]` 배열로 품사·의미·예문 다중 수록 (`||` 구분자 일괄 임포트 지원)
   - **굴절형(Inflection)**: 활용형(`пишу`, `писал`, `食べた`, `went` 등)을 원형 표제어에 연결하여 검색·채점·중복 탐지 시 원형과 연동
5. **출처(Provenance) 및 검토 상태(Review Status) 관리**
   - 모든 자동 보완 항목은 `provenance.source = 'mock_dictionary'` 및 `reviewStatus = 'auto_needs_review'`(주황색 강조 배지)로 표시되며, 단건/일괄 검증 승인을 지원
6. **간격 반복 복습(SM-2) · 3종 퀴즈 · Anki CSV 내보내기 (`src/srs.js`, `src/quiz.js`, `src/exporter.js`)**
   - SuperMemo-2(SM-2) 간격 반복 알고리즘 기반 플래시카드, 품사·언어 기반 오답 선지 4지선다 객관식, 러시아어 강세/굴절형 허용 직접 입력 퀴즈
   - Anki 2.1.54+ 호환 UTF-8 BOM CSV 내보내기 (`#separator:Comma`, `#html:true`, `#tags column:9`)
7. **로컬 영속화 및 백업/복원 (`src/storage.js`)**
   - `IndexedDB` + `localStorage` 이중 저장 구조 및 전체 JSON 스냅샷 백업/복원

---

## 2. 오픈소스 라이브러리 및 알고리즘 검토 내역

| 영역 | 검토 대상 | 채택 방식 및 라이선스 준수 |
| :--- | :--- | :--- |
| **간격 반복(SRS)** | Anki SM-2, `ts-fsrs` (MIT) | 결정론적 **SuperMemo-2 (SM-2)** 스펙 직접 구현 (외부 의존성 0, MIT 배포 호환) |
| **스프레드시트 파싱** | SheetJS `xlsx` (Apache-2.0), PapaParse (MIT) | 오프라인/무서버 환경 보장을 위해 브라우저 표준 `DecompressionStream` 기반 `.xlsx` 파서 및 RFC-4180 CSV 파서 자체 구현 |
| **공개 사전 스키마** | Wiktionary REST API, Free Dictionary API (CC BY-SA 3.0), Jisho/JMdict (CC BY-SA 4.0), OpenRussian (CC BY-SA) | 데이터 스키마 호환 어댑터 설계; **실제 외부 호출은 비활성화**하고 합성 모의 데이터(`MockOpenDict`)로 검증 |
| **Anki 내보내기** | Anki Desktop / AnkiDroid CSV Import Spec | UTF-8 BOM + `#separator:Comma` + HTML 다의어/굴절형 필드 + 계층 태그(`lang::`, `domain::`, `status::`) 준수 |

---

## 3. 빠른 실행 방법 (별도 서버 불필요)

1. 압축 해제 후 `index.html` 파일을 Chrome, Edge, Firefox, Safari 등 최신 브라우저에서 직접 엽니다 (`file://` 프로토콜 정상 동작).
2. 첫 실행 시 개인정보가 전혀 포함되지 않은 **합성 다국어 샘플 데이터(8개 표제어)**가 자동 로드됩니다.
3. `📥 가져오기·매핑` 탭에서 동봉된 `samples/synthetic_multilingual_vocab.xlsx` 또는 `.csv` 파일을 선택하여 열 자동 매핑과 중복/동음이의어 병합을 바로 테스트할 수 있습니다.
4. **고고학 용어 100개**: 같은 탭에서 `samples/archaeology_100_ko_en_ja_ru.csv`를 선택하면 한국 고고학 용어 100개가 한국어·영어·일본어·러시아어로 들어갑니다 (400행). AI로 초안을 만들고 사전·논문 표기와 대조한 뒤 고고학 전공자가 쟁점 용어 일부를 확인했습니다. 표기가 확실하지 않은 19행은 앱에서 `auto_needs_review`로 표시됩니다.
5. 브라우저 단위 테스트 실행은 `tests/test_runner.html` 파일을 브라우저로 열면 즉시 실행됩니다.
