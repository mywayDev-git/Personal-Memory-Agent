# 저장소 지도와 브랜치 목록

## 현재 브랜치: 14개

2026-12-03 이슈 #13에서 이름을 표준화하고 28개 중간·중복·완료 브랜치를 정리했습니다. 정리 전 42개 head는 보존 태그로 남겼습니다. main은 문서 반영으로 전진할 수 있고, 아래 다른 개발 브랜치의 커밋은 동일합니다.

| 현재 브랜치 | 이전 이름 | 이름 변경 당시 head |
| --- | --- | --- |
| `feat/memory-extraction-pipeline` | `8-feature/model-memory-extract` | [`f6de2b2`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/f6de2b2cc2251f537eee61883ceaa28c1da6db42) |
| `chore/upload-test` | `9-upload-test` | [`ea3e30a`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/ea3e30a7e1afb53ebf2e12a8dfc01a5db54418ca) |
| `backup/initial-worktree` | `backup/current-work` | [`d3aa483`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/d3aa4839c393e0d17487df630c00be2cc561a009) |
| `backup/before-feature-split` | `codex/backup-feature-split-20261019` | [`26f274f`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/26f274f3e9ba5d96b2de724d8913a78d92e3f2ff) |
| `backup/compact-identifiers` | `codex/backup-latency-compact-identifiers-20261022` | [`6632ef5`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/6632ef52faeaf4c71c84debec233d0ddc040def5) |
| `backup/ten-second-response` | `codex/backup-latency-ten-second-20261022` | [`9080119`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/9080119d30b0bb032d7667f0cb0ca5d59502e571) |
| `exp/cpu-gpu-first-response` | `codex/first-response-cpu-gpu` | [`2badc76`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/2badc76b2a1a069ae8f286a360fcc090cbf61b91) |
| `exp/compact-identifiers` | `codex/latency-compact-identifiers` | [`e7f39d2`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/e7f39d27e3ef602483479a7c7e32795a7754c5d6) |
| `exp/ten-second-response` | `codex/latency-ten-second` | [`0700cd3`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/0700cd304fd91b47a4d76be74e59e3b598af5c64) |
| `integration/mvp` | `codex/mvp-development` | [`1b5c0cc`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/1b5c0cc75728243ae510e57a102728c88edc631f) |
| `exp/pre-multilingual-baseline` | `codex/pre-multilingual-search` | [`71a0113`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/71a011387b8b38701e2e4e417eee3a3060ffc58a) |
| `feat/memory-extraction-baseline` | `feature/ai/1-memory-extraction` | [`d9f634d`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/d9f634d3617a9054b1a5ec29bbb87b2db6255bf0) |
| `main` | `main` | [`bd415d3`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/bd415d39287167e2db27ba1a58746a06b8b0cde7) |
| `demo/plant-thought` | `twins1909/event-graph-model-comparison-20261109` | [`9f4c246`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/9f4c246e5db23257bf87571894256d29a0e4c9f3) |

전체 42개 대응표와 태그 링크는 [이름 변경 기록](BRANCH_MIGRATION.md)에 있습니다. MVP 검토는 [초안 PR #14](https://github.com/mywayDev-git/Personal-Memory-Agent/pull/14)에서 이어갑니다.

## 이전 안내 작성 당시의 이력

아래는 PR #12를 작성하던 시점의 원래 브랜치 이름과 고정 커밋 목록입니다. 과거 이름과 계보를 보존하기 위해 표를 유지합니다. 현재 접근에는 위 이름 또는 보존 태그를 사용하세요.


확인일: 2026-12-03 / Asia/Seoul. 이 문서는 GitHub 정리 직전의 원격 브랜치 41개와 커밋 위치를 기록합니다. 이후 관리 문서용 작업 브랜치는 아래 과거 목록에 포함하지 않습니다. 표의 커밋 링크는 확인 당시 버전으로 고정되어 있고 브랜치는 나중에 전진할 수 있습니다. main은 이번 문서 정리로 아래 초기 위치에서 전진할 수 있습니다.

## 주요 개발 계보

아래는 주요 경로를 압축한 그림입니다. 화살표는 Git 계보이며 중간 커밋 일부를 생략했습니다. 기존 코드를 복사·재사용한 관계까지 표현한 그림은 아닙니다.

```mermaid
flowchart TD
  A["초기 커밋 7bc8659 · 2026-09-22"]
  A --> B["10월: 로컬 모델 평가·기억 추출·검색 검증"]
  B --> B1["근거 기반 대화·검색 진단"]
  B1 --> B2["기능 분리·성능 실험"]
  A --> C["10월: 기억 추출 파이프라인"]
  C --> C1["시간·관계 검증·팀원 앱 통합"]
  A --> D["11-09: 앱 반입 ff1794d"]
  D --> D1["시연 UI·모델·대화·검색 개선"]
  D1 --> D2["11-13: Plant Thought UX 9f4c246"]
  A --> E["11-17: MVP 반입 0dedadc"]
  E --> E1["문맥·기억 동작·사건 네트워크"]
  E1 --> E2["11-20: 초안·복구 개선 1b5c0cc"]
```

초기 백업·문서·업로드 시험의 작은 분기는 그림에서 생략했습니다. 전체 확인 목록은 아래에 있습니다.

## MVP의 기존 6개 커밋

| 커밋 | 작업 |
| --- | --- |
| 0dedadc | MVP 개발 상태 등록 |
| 4b0521e | 최신 요청 검증·대화 분석 패널 |
| 6ae7507 | 문맥 기반 기억 동작·분류 대화 |
| b7a0577 | 사건 네트워크·대화 생명주기 |
| 4aa943e | 검색 방식 연결·기록 변경 시 색인 |
| 1b5c0cc | 문맥 기반 초안·대화 복구 |

기존 커밋 순서와 제목을 요약한 것입니다. 새 검증 결과나 기능별 승인 기록이 아닙니다. 통합 검토는 [PR #14](https://github.com/mywayDev-git/Personal-Memory-Agent/pull/14)에서 진행합니다.

## 정리 전 원격 브랜치 41개

역할은 이름·커밋·계보를 바탕으로 분류한 관리용 안내입니다. 기능 검증이나 통합 승인 상태를 뜻하지 않습니다. 날짜는 커밋에 기록된 날짜입니다.

| 브랜치 | 확인한 head | 커밋 날짜 | 관리상 역할 |
| --- | --- | --- | --- |
| `3-ai-1차-로컬-llm-모델-테스트-및-평가` | [`58cadea`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/58cadea75aa2865cd9058f9839343a9d84430e29) | 2026-10-10 | 초기 모델·추출 검증 · 기록 보존 |
| `4-ai-구조-검증-실패-원인-분석` | [`9f726eb`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/9f726eb632833e324dff6136a4aedaa595ebf6d6) | 2026-10-11 | 초기 모델·추출 검증 · 기록 보존 |
| `7-ai-메모리-유닛-추출-불완전-문제-해결` | [`8a118fb`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/8a118fb5bdb8401672567167ef7a94628fc8ca28) | 2026-10-12 | 초기 모델·추출 검증 · 기록 보존 |
| `8-feature/model-memory-extract` | [`f6de2b2`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/f6de2b2cc2251f537eee61883ceaa28c1da6db42) | 2026-10-19 | 기억 추출 개발 · 기록 보존 |
| `9-upload-test` | [`ea3e30a`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/ea3e30a7e1afb53ebf2e12a8dfc01a5db54418ca) | 2026-10-12 | 업로드 시험 · 정리 검토 후보 |
| `backup/current-work` | [`d3aa483`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/d3aa4839c393e0d17487df630c00be2cc561a009) | 2026-10-10 | 백업·체크포인트 · 기록 보존 |
| `codex/answer-validation-checkpoint-20261014` | [`dfe4e76`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/dfe4e7692801c32f226a00edaf644a7788d3c966) | 2026-10-14 | 백업·체크포인트 · 기록 보존 |
| `codex/backup-feature-split-20261019` | [`26f274f`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/26f274f3e9ba5d96b2de724d8913a78d92e3f2ff) | 2026-10-19 | 백업·체크포인트 · 기록 보존 |
| `codex/backup-latency-compact-identifiers-20261022` | [`6632ef5`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/6632ef52faeaf4c71c84debec233d0ddc040def5) | 2026-10-22 | 백업·체크포인트 · 기록 보존 |
| `codex/backup-latency-ten-second-20261022` | [`9080119`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/9080119d30b0bb032d7667f0cb0ca5d59502e571) | 2026-10-22 | 백업·체크포인트 · 기록 보존 |
| `codex/chat-memory-integration` | [`e6cdb1c`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/e6cdb1cc88d0dd809e92a2356d1f7311b82206b5) | 2026-10-21 | 검색·대화·UI 개발 · 기록 보존 |
| `codex/checkpoint-memory-chat-20261018` | [`4befcf9`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/4befcf9b0d7cb91054deeda61096b0e6c9239524) | 2026-10-18 | 백업·체크포인트 · 기록 보존 |
| `codex/cpu-gpu-performance` | [`0c342de`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/0c342def68c3150a1393fd72bb4d5202dca77285) | 2026-10-19 | 성능 개발·실험 · 채택 여부 별도 검토 |
| `codex/database-performance` | [`71fcab6`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/71fcab63fdd75aaff8999e4ca64e30d29252aeea) | 2026-10-19 | 성능 개발·실험 · 채택 여부 별도 검토 |
| `codex/diagnostics-with-1017-test-env` | [`71b5c8b`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/71b5c8b27280d0a080bd1bf97b1b136e97f3e636) | 2026-10-18 | 검색 진단 · 동일 head 쌍 보존 |
| `codex/event-graph-search-20261109` | [`7bc8659`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/7bc8659a5918c56250ab7b8277740cac2981a393) | 2026-09-22 | 초기 커밋과 동일한 위치 · 정리 검토 후보 |
| `codex/evidence-chat` | [`9b2b99f`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/9b2b99f20ae29f8576a9720bdbf76afe1a0abc26) | 2026-10-18 | 근거 기반 대화 · 동일 head 쌍 보존 |
| `codex/feature-general-memory-chat` | [`9b2b99f`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/9b2b99f20ae29f8576a9720bdbf76afe1a0abc26) | 2026-10-18 | 근거 기반 대화 · 동일 head 쌍 보존 |
| `codex/figma-redesign` | [`6b88d17`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/6b88d17e44365d4c753d17f9b3ab77d14a65beae) | 2026-10-19 | 검색·대화·UI 개발 · 기록 보존 |
| `codex/first-response-cpu-gpu` | [`2badc76`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/2badc76b2a1a069ae8f286a360fcc090cbf61b91) | 2026-10-22 | 성능 개발·실험 · 채택 여부 별도 검토 |
| `codex/interpretation-reuse` | [`31a2493`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/31a249328036142c54f7443e65b20a2fe6d93ce2) | 2026-10-21 | 성능 개발·실험 · 채택 여부 별도 검토 |
| `codex/latency-compact-identifiers` | [`e7f39d2`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/e7f39d27e3ef602483479a7c7e32795a7754c5d6) | 2026-10-22 | 성능 개발·실험 · 채택 여부 별도 검토 |
| `codex/latency-ten-second` | [`0700cd3`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/0700cd304fd91b47a4d76be74e59e3b598af5c64) | 2026-10-22 | 성능 개발·실험 · 채택 여부 별도 검토 |
| `codex/latency-validated-drafts` | [`fb8092d`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/fb8092d9da80f0ff909f2234fa12bb11291bf881) | 2026-10-21 | 성능 개발·실험 · 채택 여부 별도 검토 |
| `codex/memory-agent-checkpoint-20261013` | [`91c2ff7`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/91c2ff7c43afa1a94fc8c654498f6808936a1f9d) | 2026-10-13 | 백업·체크포인트 · 기록 보존 |
| `codex/multilingual-search` | [`5a57d39`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/5a57d390922a6e0632c647c019cbbd9035ed584c) | 2026-10-20 | 검색·대화·UI 개발 · 기록 보존 |
| `codex/mvp-development` | [`1b5c0cc`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/1b5c0cc75728243ae510e57a102728c88edc631f) | 2026-11-20 | MVP 통합 검토 · PR #14 |
| `codex/native-keyword-search` | [`2bbabba`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/2bbabbafe948d7169be51c4d75fad1aaf156e50b) | 2026-10-19 | 성능 개발·실험 · 채택 여부 별도 검토 |
| `codex/pre-multilingual-search` | [`71a0113`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/71a011387b8b38701e2e4e417eee3a3060ffc58a) | 2026-10-19 | 백업·체크포인트 · 기록 보존 |
| `codex/pre-search-diagnostics-20261017` | [`cfc8f52`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/cfc8f5233984593bf6e35efba311c73359b54b82) | 2026-10-17 | 백업·체크포인트 · 기록 보존 |
| `codex/query-tree-experiment` | [`77e15e1`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/77e15e1ba1812494ceb376b20abf6833add74e6a) | 2026-10-14 | 검색·대화·UI 개발 · 기록 보존 |
| `codex/response-latency` | [`3f70a4e`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/3f70a4e5e16e49d8e82ff08737b3c9b9e2c632ae) | 2026-10-20 | 성능 개발·실험 · 채택 여부 별도 검토 |
| `codex/response-latency-recheck` | [`8cb40f5`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/8cb40f501d27c5f95884b2aa078f71f65024f305) | 2026-10-21 | 성능 개발·실험 · 채택 여부 별도 검토 |
| `codex/search-diagnostics-v1` | [`71b5c8b`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/71b5c8b27280d0a080bd1bf97b1b136e97f3e636) | 2026-10-18 | 검색 진단 · 동일 head 쌍 보존 |
| `codex/search-explanation-correction` | [`2b095b1`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/2b095b1f22b6e71e40d4fa465f2245de1ec2605f) | 2026-10-19 | 검색·대화·UI 개발 · 기록 보존 |
| `codex/selective-memory-capture` | [`35ca8a1`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/35ca8a1b4b14c2f4ffda30280352ebf89a66aeab) | 2026-10-19 | 검색·대화·UI 개발 · 기록 보존 |
| `codex/semantic-response-latency` | [`28d9672`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/28d9672c8c5ac89fe4a66d083380ec29bbe402ad) | 2026-10-20 | 성능 개발·실험 · 채택 여부 별도 검토 |
| `feature/ai/1-memory-extraction` | [`d9f634d`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/d9f634d3617a9054b1a5ec29bbb87b2db6255bf0) | 2026-10-10 | 기억 추출 개발 · 기록 보존 |
| `feature/event-graph-search` | [`ff1794d`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/ff1794d7cff2a08bf6387c271b4803a36ad5c027) | 2026-11-09 | 시연 개발의 앱 반입 기준 |
| `main` | [`7bc8659`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/7bc8659a5918c56250ab7b8277740cac2981a393) | 2026-09-22 | 기본 안내 · 문서 정리 대상 |
| `twins1909/event-graph-model-comparison-20261109` | [`9f4c246`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/9f4c246e5db23257bf87571894256d29a0e4c9f3) | 2026-11-13 | 시연 앱 · 개발 이력 보존 |

## 동일 head와 정리 검토 후보

- codex/evidence-chat와 codex/feature-general-memory-chat: 동일 head 9b2b99f.
- codex/search-diagnostics-v1과 codex/diagnostics-with-1017-test-env: 동일 head 71b5c8b.
- 정리 직전 main과 codex/event-graph-search-20261109: 동일한 초기 head 7bc8659.

이름의 목적·참조 관계가 다를 수 있으므로 동일 head라는 이유만으로 삭제하지 않습니다. 첫 안내 정리(PR #12)에서는 이름을 변경하지 않았습니다. 이후 승인된 이슈 #13에서 현재 이름과 보존 태그로 정리했으며, 새 대응표는 위 링크에서 확인합니다.

## 보존·통합 판단 기준

1. 개발 중이거나 검토 중인 브랜치는 유지합니다.
2. 실험은 코드 커밋·모델·데이터·설정·하드웨어·성공과 실패 결과를 연결합니다. 기록에 없는 값은 추정하지 않습니다.
3. 제품에 넣을 변경은 원본 커밋과 관련 이슈를 연결한 PR에서 검토합니다.
4. 보존 위치와 참조 관계를 확인한 뒤 완료·중복 브랜치의 삭제를 별도로 결정합니다.
5. 과거 실험을 실제로 재실행하지 않았다면 재검증한 것으로 표시하지 않습니다.

## 기존 기능 이슈

- [#1 Memory Extraction](https://github.com/mywayDev-git/Personal-Memory-Agent/issues/1)
- [#2 동일인·동명이인 UX](https://github.com/mywayDev-git/Personal-Memory-Agent/issues/2)
- [#3 로컬 LLM 평가](https://github.com/mywayDev-git/Personal-Memory-Agent/issues/3)
- [#4 구조 검증 실패 분석](https://github.com/mywayDev-git/Personal-Memory-Agent/issues/4)
- [#5 Confidence 관리](https://github.com/mywayDev-git/Personal-Memory-Agent/issues/5)
- [#6 출력 길이 제한](https://github.com/mywayDev-git/Personal-Memory-Agent/issues/6)
- [#7 추출 불완전 문제](https://github.com/mywayDev-git/Personal-Memory-Agent/issues/7)
- [#8 Memory Unit 파이프라인](https://github.com/mywayDev-git/Personal-Memory-Agent/issues/8)
- [#9 업로드 시험](https://github.com/mywayDev-git/Personal-Memory-Agent/issues/9)

현재 완료 상태는 각 이슈 원문에서 확인합니다. GitHub 안내·이름 정리는 기존 기능 이슈의 완료 상태를 바꾸지 않습니다.
