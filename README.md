# Personal Memory Agent

대학 캡스톤 I 프로젝트. 개인 기록을 저장하고, 대화로 기억을 찾으며, 답변의 근거를 확인하는 앱을 개발합니다.

## 현재 개발 위치

MVP 제품 개발을 중심으로 진행하며 기존 연구·실험·시연 이력을 보존합니다. **main은 현재 저장소 안내와 관리 문서의 기준입니다. MVP 제품 코드는 아직 main에 통합하지 않았습니다.**

| 찾는 내용 | 위치 |
| --- | --- |
| MVP 제품 개발 | [integration/mvp](https://github.com/mywayDev-git/Personal-Memory-Agent/tree/integration/mvp) |
| MVP 실행 안내 | [MVP의 ui/README.md](https://github.com/mywayDev-git/Personal-Memory-Agent/blob/integration/mvp/ui/README.md) |
| MVP 통합 검토 | [초안 PR #14](https://github.com/mywayDev-git/Personal-Memory-Agent/pull/14) |
| 기존 Plant Thought 시연 앱 | [시연 브랜치의 안내](https://github.com/mywayDev-git/Personal-Memory-Agent/blob/demo/plant-thought/plant-thought/README.md) |
| 초기 커밋부터의 개발 경로·41개 브랜치 | [저장소 지도](docs/REPOSITORY_MAP.md) |
| 앞으로의 PR·이슈 작성 기준 | [GitHub 운영 기준](docs/WORKFLOW.md) |
| 이번 GitHub 정리와 후속 결정 | [관리 이슈 #10](https://github.com/mywayDev-git/Personal-Memory-Agent/issues/10) |

## 브랜치 이름 정리

현재 원격 브랜치는 **14개**입니다. 정리 전 42개 브랜치의 커밋은 설명이 있는 보존 태그 42개로 남겼습니다. 기존 코드·커밋은 동일하고, main에는 관리 문서만 반영합니다.

- [현재 이름·원래 이름·보존 위치와 로컬 갱신 안내](docs/BRANCH_MIGRATION.md)
- [42개 원본 커밋의 기계 판독용 대응표](docs/BRANCH_MIGRATION_20261203.json)
- [이름 변경·정리 이슈 #13](https://github.com/mywayDev-git/Personal-Memory-Agent/issues/13)
- 기존 PR #11의 검토는 [후속 초안 PR #14](https://github.com/mywayDev-git/Personal-Memory-Agent/pull/14)에서 이어갑니다. MVP 제품 코드는 아직 병합하지 않았습니다.

## 개발 흐름을 읽는 방법

- 10월의 기억 추출·검색·답변·성능 실험, 11월의 시연 앱, 이후 MVP는 여러 커밋 계보로 나뉘어 있습니다.
- MVP와 시연 앱의 Git 공통 조상은 초기 커밋입니다. 시연 기능이 MVP에 모두 들어 있다고 가정하지 않습니다.
- 브랜치 이름이나 최신 날짜만으로 기능의 완성도·실험 채택·병합 여부를 판단하지 않습니다.
- 기존 이슈의 미완료 항목과 실패 사례는 해당 기록에 남깁니다. 문서 정리를 기능 검증 통과로 표시하지 않습니다.

## 검증과 보존

2026-12-03 관리 작업은 소개 문서·브랜치 목록·PR 작성 양식과 검토 경로를 정리한 것입니다. 애플리케이션 코드, 개인 데이터, 모델, 기존 개발 커밋은 변경하지 않습니다.

MVP 실행·모델 응답·보안·데이터 삭제 검증은 [PR #14](https://github.com/mywayDev-git/Personal-Memory-Agent/pull/14)의 별도 검토 항목입니다. 과거 시연 앱의 테스트 결과를 MVP 전체의 통과 결과로 사용하지 않습니다.
