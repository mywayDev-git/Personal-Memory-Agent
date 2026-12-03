# 브랜치 이름 변경과 보존 기록

실행일: 2026-12-03 / Asia/Seoul. 관련 이슈: [#13](https://github.com/mywayDev-git/Personal-Memory-Agent/issues/13).

## 결과와 범위

- 기존 원격 브랜치 42개에서 14개로 정리했습니다.
- main은 유지하고, 유지할 개발·실험·백업 브랜치 13개의 이름을 변경했습니다.
- 원래 42개 브랜치의 head 각각에 설명이 있는 보존 태그를 만들고 원격의 실제 커밋과 대조했습니다.
- 다른 유지 브랜치에 head가 포함되고 열린 PR의 원본·대상으로 사용되지 않는 중간·중복·완료 브랜치 28개를 정리했습니다.
- 기존 커밋을 재작성하지 않았으며 애플리케이션 코드·UI·개인 기록·모델을 변경하지 않았습니다.
- main은 관리 문서 PR을 반영하여 전진할 수 있습니다. 나머지 13개 유지 브랜치는 아래 원본 head와 동일합니다.
- 고유 이력을 가진 백업 4개와 기준·업로드 시험 2개는 별도 판단 전까지 이름을 정리해 남겼습니다. 성능 실험 3개도 채택·종료 여부를 단정하지 않고 유지합니다.

기계 판독용 원본 대응표: [BRANCH_MIGRATION_20261203.json](BRANCH_MIGRATION_20261203.json).

## 전체 42개 대응표

표의 head는 정리 직전 버전입니다. main의 현재 head와 혼동하지 마세요. 태그는 현재 제품 출시·검증 통과를 뜻하지 않는 보존용 스냅샷입니다.

| 이전 이름 | 현재 위치 | 정리 전 head | 고정 보존 태그 |
| --- | --- | --- | --- |
| `3-ai-1차-로컬-llm-모델-테스트-및-평가` | 브랜치 종료 · 태그 보존 | [`58cadea`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/58cadea75aa2865cd9058f9839343a9d84430e29) | [`archive/2026-12-03/local-model-evaluation`](https://github.com/mywayDev-git/Personal-Memory-Agent/tree/archive/2026-12-03/local-model-evaluation) |
| `4-ai-구조-검증-실패-원인-분석` | 브랜치 종료 · 태그 보존 | [`9f726eb`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/9f726eb632833e324dff6136a4aedaa595ebf6d6) | [`archive/2026-12-03/structured-output-analysis`](https://github.com/mywayDev-git/Personal-Memory-Agent/tree/archive/2026-12-03/structured-output-analysis) |
| `7-ai-메모리-유닛-추출-불완전-문제-해결` | 브랜치 종료 · 태그 보존 | [`8a118fb`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/8a118fb5bdb8401672567167ef7a94628fc8ca28) | [`archive/2026-12-03/memory-unit-extraction-fix`](https://github.com/mywayDev-git/Personal-Memory-Agent/tree/archive/2026-12-03/memory-unit-extraction-fix) |
| `8-feature/model-memory-extract` | [`feat/memory-extraction-pipeline`](https://github.com/mywayDev-git/Personal-Memory-Agent/tree/feat/memory-extraction-pipeline) | [`f6de2b2`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/f6de2b2cc2251f537eee61883ceaa28c1da6db42) | [`archive/2026-12-03/memory-extraction-pipeline`](https://github.com/mywayDev-git/Personal-Memory-Agent/tree/archive/2026-12-03/memory-extraction-pipeline) |
| `9-upload-test` | [`chore/upload-test`](https://github.com/mywayDev-git/Personal-Memory-Agent/tree/chore/upload-test) | [`ea3e30a`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/ea3e30a7e1afb53ebf2e12a8dfc01a5db54418ca) | [`archive/2026-12-03/upload-test`](https://github.com/mywayDev-git/Personal-Memory-Agent/tree/archive/2026-12-03/upload-test) |
| `backup/current-work` | [`backup/initial-worktree`](https://github.com/mywayDev-git/Personal-Memory-Agent/tree/backup/initial-worktree) | [`d3aa483`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/d3aa4839c393e0d17487df630c00be2cc561a009) | [`archive/2026-12-03/initial-worktree`](https://github.com/mywayDev-git/Personal-Memory-Agent/tree/archive/2026-12-03/initial-worktree) |
| `codex/answer-validation-checkpoint-20261014` | 브랜치 종료 · 태그 보존 | [`dfe4e76`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/dfe4e7692801c32f226a00edaf644a7788d3c966) | [`archive/2026-12-03/answer-validation-checkpoint`](https://github.com/mywayDev-git/Personal-Memory-Agent/tree/archive/2026-12-03/answer-validation-checkpoint) |
| `codex/backup-feature-split-20261019` | [`backup/before-feature-split`](https://github.com/mywayDev-git/Personal-Memory-Agent/tree/backup/before-feature-split) | [`26f274f`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/26f274f3e9ba5d96b2de724d8913a78d92e3f2ff) | [`archive/2026-12-03/before-feature-split`](https://github.com/mywayDev-git/Personal-Memory-Agent/tree/archive/2026-12-03/before-feature-split) |
| `codex/backup-latency-compact-identifiers-20261022` | [`backup/compact-identifiers`](https://github.com/mywayDev-git/Personal-Memory-Agent/tree/backup/compact-identifiers) | [`6632ef5`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/6632ef52faeaf4c71c84debec233d0ddc040def5) | [`archive/2026-12-03/compact-identifiers-backup`](https://github.com/mywayDev-git/Personal-Memory-Agent/tree/archive/2026-12-03/compact-identifiers-backup) |
| `codex/backup-latency-ten-second-20261022` | [`backup/ten-second-response`](https://github.com/mywayDev-git/Personal-Memory-Agent/tree/backup/ten-second-response) | [`9080119`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/9080119d30b0bb032d7667f0cb0ca5d59502e571) | [`archive/2026-12-03/ten-second-response-backup`](https://github.com/mywayDev-git/Personal-Memory-Agent/tree/archive/2026-12-03/ten-second-response-backup) |
| `codex/chat-memory-integration` | 브랜치 종료 · 태그 보존 | [`e6cdb1c`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/e6cdb1cc88d0dd809e92a2356d1f7311b82206b5) | [`archive/2026-12-03/memory-chat-integration`](https://github.com/mywayDev-git/Personal-Memory-Agent/tree/archive/2026-12-03/memory-chat-integration) |
| `codex/checkpoint-memory-chat-20261018` | 브랜치 종료 · 태그 보존 | [`4befcf9`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/4befcf9b0d7cb91054deeda61096b0e6c9239524) | [`archive/2026-12-03/memory-chat-checkpoint`](https://github.com/mywayDev-git/Personal-Memory-Agent/tree/archive/2026-12-03/memory-chat-checkpoint) |
| `codex/cpu-gpu-performance` | 브랜치 종료 · 태그 보존 | [`0c342de`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/0c342def68c3150a1393fd72bb4d5202dca77285) | [`archive/2026-12-03/cpu-gpu-performance`](https://github.com/mywayDev-git/Personal-Memory-Agent/tree/archive/2026-12-03/cpu-gpu-performance) |
| `codex/database-performance` | 브랜치 종료 · 태그 보존 | [`71fcab6`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/71fcab63fdd75aaff8999e4ca64e30d29252aeea) | [`archive/2026-12-03/database-performance`](https://github.com/mywayDev-git/Personal-Memory-Agent/tree/archive/2026-12-03/database-performance) |
| `codex/diagnostics-with-1017-test-env` | 브랜치 종료 · 태그 보존 | [`71b5c8b`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/71b5c8b27280d0a080bd1bf97b1b136e97f3e636) | [`archive/2026-12-03/search-diagnostics-test-env`](https://github.com/mywayDev-git/Personal-Memory-Agent/tree/archive/2026-12-03/search-diagnostics-test-env) |
| `codex/event-graph-search-20261109` | 브랜치 종료 · 태그 보존 | [`7bc8659`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/7bc8659a5918c56250ab7b8277740cac2981a393) | [`archive/2026-12-03/event-graph-initial`](https://github.com/mywayDev-git/Personal-Memory-Agent/tree/archive/2026-12-03/event-graph-initial) |
| `codex/evidence-chat` | 브랜치 종료 · 태그 보존 | [`9b2b99f`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/9b2b99f20ae29f8576a9720bdbf76afe1a0abc26) | [`archive/2026-12-03/evidence-chat`](https://github.com/mywayDev-git/Personal-Memory-Agent/tree/archive/2026-12-03/evidence-chat) |
| `codex/feature-general-memory-chat` | 브랜치 종료 · 태그 보존 | [`9b2b99f`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/9b2b99f20ae29f8576a9720bdbf76afe1a0abc26) | [`archive/2026-12-03/general-memory-chat`](https://github.com/mywayDev-git/Personal-Memory-Agent/tree/archive/2026-12-03/general-memory-chat) |
| `codex/figma-redesign` | 브랜치 종료 · 태그 보존 | [`6b88d17`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/6b88d17e44365d4c753d17f9b3ab77d14a65beae) | [`archive/2026-12-03/archive-design`](https://github.com/mywayDev-git/Personal-Memory-Agent/tree/archive/2026-12-03/archive-design) |
| `codex/first-response-cpu-gpu` | [`exp/cpu-gpu-first-response`](https://github.com/mywayDev-git/Personal-Memory-Agent/tree/exp/cpu-gpu-first-response) | [`2badc76`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/2badc76b2a1a069ae8f286a360fcc090cbf61b91) | [`archive/2026-12-03/cpu-gpu-first-response`](https://github.com/mywayDev-git/Personal-Memory-Agent/tree/archive/2026-12-03/cpu-gpu-first-response) |
| `codex/interpretation-reuse` | 브랜치 종료 · 태그 보존 | [`31a2493`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/31a249328036142c54f7443e65b20a2fe6d93ce2) | [`archive/2026-12-03/interpretation-reuse`](https://github.com/mywayDev-git/Personal-Memory-Agent/tree/archive/2026-12-03/interpretation-reuse) |
| `codex/latency-compact-identifiers` | [`exp/compact-identifiers`](https://github.com/mywayDev-git/Personal-Memory-Agent/tree/exp/compact-identifiers) | [`e7f39d2`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/e7f39d27e3ef602483479a7c7e32795a7754c5d6) | [`archive/2026-12-03/compact-identifiers`](https://github.com/mywayDev-git/Personal-Memory-Agent/tree/archive/2026-12-03/compact-identifiers) |
| `codex/latency-ten-second` | [`exp/ten-second-response`](https://github.com/mywayDev-git/Personal-Memory-Agent/tree/exp/ten-second-response) | [`0700cd3`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/0700cd304fd91b47a4d76be74e59e3b598af5c64) | [`archive/2026-12-03/ten-second-response`](https://github.com/mywayDev-git/Personal-Memory-Agent/tree/archive/2026-12-03/ten-second-response) |
| `codex/latency-validated-drafts` | 브랜치 종료 · 태그 보존 | [`fb8092d`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/fb8092d9da80f0ff909f2234fa12bb11291bf881) | [`archive/2026-12-03/validated-drafts`](https://github.com/mywayDev-git/Personal-Memory-Agent/tree/archive/2026-12-03/validated-drafts) |
| `codex/memory-agent-checkpoint-20261013` | 브랜치 종료 · 태그 보존 | [`91c2ff7`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/91c2ff7c43afa1a94fc8c654498f6808936a1f9d) | [`archive/2026-12-03/memory-agent-checkpoint`](https://github.com/mywayDev-git/Personal-Memory-Agent/tree/archive/2026-12-03/memory-agent-checkpoint) |
| `codex/multilingual-search` | 브랜치 종료 · 태그 보존 | [`5a57d39`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/5a57d390922a6e0632c647c019cbbd9035ed584c) | [`archive/2026-12-03/multilingual-search`](https://github.com/mywayDev-git/Personal-Memory-Agent/tree/archive/2026-12-03/multilingual-search) |
| `codex/mvp-development` | [`integration/mvp`](https://github.com/mywayDev-git/Personal-Memory-Agent/tree/integration/mvp) | [`1b5c0cc`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/1b5c0cc75728243ae510e57a102728c88edc631f) | [`archive/2026-12-03/mvp`](https://github.com/mywayDev-git/Personal-Memory-Agent/tree/archive/2026-12-03/mvp) |
| `codex/native-keyword-search` | 브랜치 종료 · 태그 보존 | [`2bbabba`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/2bbabbafe948d7169be51c4d75fad1aaf156e50b) | [`archive/2026-12-03/native-keyword-search`](https://github.com/mywayDev-git/Personal-Memory-Agent/tree/archive/2026-12-03/native-keyword-search) |
| `codex/pre-multilingual-search` | [`exp/pre-multilingual-baseline`](https://github.com/mywayDev-git/Personal-Memory-Agent/tree/exp/pre-multilingual-baseline) | [`71a0113`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/71a011387b8b38701e2e4e417eee3a3060ffc58a) | [`archive/2026-12-03/pre-multilingual-baseline`](https://github.com/mywayDev-git/Personal-Memory-Agent/tree/archive/2026-12-03/pre-multilingual-baseline) |
| `codex/pre-search-diagnostics-20261017` | 브랜치 종료 · 태그 보존 | [`cfc8f52`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/cfc8f5233984593bf6e35efba311c73359b54b82) | [`archive/2026-12-03/pre-search-diagnostics`](https://github.com/mywayDev-git/Personal-Memory-Agent/tree/archive/2026-12-03/pre-search-diagnostics) |
| `codex/query-tree-experiment` | 브랜치 종료 · 태그 보존 | [`77e15e1`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/77e15e1ba1812494ceb376b20abf6833add74e6a) | [`archive/2026-12-03/query-tree`](https://github.com/mywayDev-git/Personal-Memory-Agent/tree/archive/2026-12-03/query-tree) |
| `codex/response-latency` | 브랜치 종료 · 태그 보존 | [`3f70a4e`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/3f70a4e5e16e49d8e82ff08737b3c9b9e2c632ae) | [`archive/2026-12-03/response-latency`](https://github.com/mywayDev-git/Personal-Memory-Agent/tree/archive/2026-12-03/response-latency) |
| `codex/response-latency-recheck` | 브랜치 종료 · 태그 보존 | [`8cb40f5`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/8cb40f501d27c5f95884b2aa078f71f65024f305) | [`archive/2026-12-03/response-latency-recheck`](https://github.com/mywayDev-git/Personal-Memory-Agent/tree/archive/2026-12-03/response-latency-recheck) |
| `codex/search-diagnostics-v1` | 브랜치 종료 · 태그 보존 | [`71b5c8b`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/71b5c8b27280d0a080bd1bf97b1b136e97f3e636) | [`archive/2026-12-03/search-diagnostics`](https://github.com/mywayDev-git/Personal-Memory-Agent/tree/archive/2026-12-03/search-diagnostics) |
| `codex/search-explanation-correction` | 브랜치 종료 · 태그 보존 | [`2b095b1`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/2b095b1f22b6e71e40d4fa465f2245de1ec2605f) | [`archive/2026-12-03/search-explanation-correction`](https://github.com/mywayDev-git/Personal-Memory-Agent/tree/archive/2026-12-03/search-explanation-correction) |
| `codex/selective-memory-capture` | 브랜치 종료 · 태그 보존 | [`35ca8a1`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/35ca8a1b4b14c2f4ffda30280352ebf89a66aeab) | [`archive/2026-12-03/selective-memory-capture`](https://github.com/mywayDev-git/Personal-Memory-Agent/tree/archive/2026-12-03/selective-memory-capture) |
| `codex/semantic-response-latency` | 브랜치 종료 · 태그 보존 | [`28d9672`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/28d9672c8c5ac89fe4a66d083380ec29bbe402ad) | [`archive/2026-12-03/semantic-response-latency`](https://github.com/mywayDev-git/Personal-Memory-Agent/tree/archive/2026-12-03/semantic-response-latency) |
| `docs/repository-navigation-20261203` | 브랜치 종료 · 태그 보존 | [`459776f`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/459776fa6f8f622cac0273ef7310b8e4ef2c6056) | [`archive/2026-12-03/repository-navigation`](https://github.com/mywayDev-git/Personal-Memory-Agent/tree/archive/2026-12-03/repository-navigation) |
| `feature/ai/1-memory-extraction` | [`feat/memory-extraction-baseline`](https://github.com/mywayDev-git/Personal-Memory-Agent/tree/feat/memory-extraction-baseline) | [`d9f634d`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/d9f634d3617a9054b1a5ec29bbb87b2db6255bf0) | [`archive/2026-12-03/memory-extraction-baseline`](https://github.com/mywayDev-git/Personal-Memory-Agent/tree/archive/2026-12-03/memory-extraction-baseline) |
| `feature/event-graph-search` | 브랜치 종료 · 태그 보존 | [`ff1794d`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/ff1794d7cff2a08bf6387c271b4803a36ad5c027) | [`archive/2026-12-03/event-graph-import`](https://github.com/mywayDev-git/Personal-Memory-Agent/tree/archive/2026-12-03/event-graph-import) |
| `main` | [`main`](https://github.com/mywayDev-git/Personal-Memory-Agent/tree/main) | [`bd415d3`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/bd415d39287167e2db27ba1a58746a06b8b0cde7) | [`archive/2026-12-03/main`](https://github.com/mywayDev-git/Personal-Memory-Agent/tree/archive/2026-12-03/main) |
| `twins1909/event-graph-model-comparison-20261109` | [`demo/plant-thought`](https://github.com/mywayDev-git/Personal-Memory-Agent/tree/demo/plant-thought) | [`9f4c246`](https://github.com/mywayDev-git/Personal-Memory-Agent/commit/9f4c246e5db23257bf87571894256d29a0e4c9f3) | [`archive/2026-12-03/plant-thought-demo`](https://github.com/mywayDev-git/Personal-Memory-Agent/tree/archive/2026-12-03/plant-thought-demo) |

## PR 연결

원래 MVP 초안 PR [#11](https://github.com/mywayDev-git/Personal-Memory-Agent/pull/11)의 head 이름이 바뀌면 GitHub가 해당 PR을 닫습니다. 같은 커밋의 새 `integration/mvp`에서 [후속 초안 PR #14](https://github.com/mywayDev-git/Personal-Memory-Agent/pull/14)을 만들고 원래 PR에 후속 링크를 남겼습니다. 원래 설명·논의는 #11에 남고, 검토할 항목은 후속 PR에서 이어갑니다. 두 PR 모두 제품 코드를 main에 병합한 이력이 아닙니다.

## 기존 로컬 작업 폴더 갱신

이름 변경은 작업 폴더 경로를 바꾸지 않습니다. 현재 사용하는 브랜치에 해당하는 명령만 실행합니다. 저장하지 않은 작업이 있다면 먼저 현재 상태를 확인하세요.

### 기존 MVP 작업 폴더

```powershell
git branch -m codex/mvp-development integration/mvp
git fetch origin --prune --tags
git branch --set-upstream-to=origin/integration/mvp integration/mvp
```

### 기존 Plant Thought 시연 작업 폴더

```powershell
git branch -m twins1909/event-graph-model-comparison-20261109 demo/plant-thought
git fetch origin --prune --tags
git branch --set-upstream-to=origin/demo/plant-thought demo/plant-thought
```

이 작업을 실행한 로컬 미러의 시연 브랜치는 직접 갱신합니다. 다른 PC·클론은 자동으로 바뀌지 않습니다. 개인 작업 브랜치가 원격 정리 대상이었다면 로컬 코드를 삭제하지 말고 대응표의 태그 또는 이어받은 개발 브랜치를 확인합니다.

## 새로 복제

```powershell
git clone --branch integration/mvp https://github.com/mywayDev-git/Personal-Memory-Agent.git Personal-Memory-Agent
```

시연 버전은 `--branch demo/plant-thought`로 선택합니다. 실행 방법은 해당 브랜치의 README를 확인합니다. 보존된 과거 README의 이전 브랜치명은 당시 이력으로 남겼으므로 실제 복제·업데이트에는 이 문서의 현재 이름을 사용합니다.

## 과거 버전 확인

```powershell
git fetch origin --tags
git switch --detach archive/2026-12-03/plant-thought-demo
```

태그는 Git으로 추적한 코드·문서·자료의 버전입니다. Git에 포함되지 않은 개인 DB·모델·로컬 산출물을 백업하는 기능은 아닙니다. 실험 결과를 재현하려면 해당 시점의 모델·데이터·설정·하드웨어 기록도 확인합니다.
