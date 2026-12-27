# CLAUDE.md — christmas-game 작업 규칙

VS Code + Claude Code 및 피클(pikki)이 함께 이 레포를 유지보수할 때 지키는 규칙입니다.

## 프로젝트 개요

- 레포: `https://github.com/hy-hello/christmas-game` (Public)
- 배포: GitHub Pages (`main` branch, `/` root) → `https://hy-hello.github.io/christmas-game/` (게임: `https://hy-hello.github.io/christmas-game/game/`)
- 진행 방식: **스펙 드리븐** — `specs/01~05` 설계 문서를 먼저 합의·갱신한 뒤 구현
- 기술 스택: 순수 HTML / CSS / Vanilla JS (빌드 도구·외부 CDN 없음)

## 폴더 구조

| 경로 | 역할 | 편집 |
| --- | --- | --- |
| `reference/christmas-card-2026/` | 기존 크리스마스 인사 카드 (레퍼런스) | **읽기 전용 (수정 금지)** |
| `specs/01-concept.md` ~ `05-checklist.md` | 게임 설계 문서 · QA 체크리스트 | 편집 (코드보다 먼저) |
| `game/` | 새 게임 구현 폴더 (`src/`, `assets/`) | 게임 코드는 여기에만 |
| `index.html` | 프로젝트 랜딩 페이지 (제작 중 안내) | 편집 |
| `README.md` · `SPEC.md` · `CLAUDE.md` | 소개 · 마스터 스펙 인덱스 · 작업 규칙 | 편집 |

## 작업 규칙 (반드시 지킬 것)

1. **`reference/christmas-card-2026/` 는 읽기 전용 레퍼런스**
   - 안의 파일(`index.html`, `styles.css`, `particles.js`, `audio.js`, `app.js`, `assets/`, `README.md`)은 읽기만 한다. 수정·삭제·이동 금지.
   - 필요한 이미지·코드는 **복사**해서 `game/` 안에서 사용한다.
2. **새 게임 코드는 `game/` 에만 작성**
   - 루트는 랜딩 페이지·문서만 둔다. 게임 구현 파일은 `game/src/`, `game/assets/`에만 추가한다.
3. **코드 전에 반드시 `specs/*.md` 합의·갱신**
   - 새 기능·규칙·문구·디자인 변경은 구현 전에 해당 `specs/*.md`를 먼저 고치고 합의한다.
   - 아직 정하지 않은 항목은 `[미정]`으로 명확히 남긴다.
   - 구현 후 `specs/05-checklist.md`의 해당 항목을 체크한다.
4. **외부 CDN 금지**
   - 폰트·스크립트·이미지·오디오는 모두 레포 내부 상대 경로만 사용한다. (피클 미니앱 오프라인 샌드박스 호환 유지)
5. **`git pull` → 작업 → `git push`**
   - 작업 시작 전 `git pull`로 최신화하고, 끝나면 `git push origin main`.
   - 큰 변경이나 동시 작업 시 브랜치 + PR 사용.

## 추가 원칙

- **모듈 역할 분리:** 화면(`index.html`/CSS), 로직, 오디오, 파티클, 저장·공유 모듈을 분리한다. (`specs/03-ui-audio.md`, `04-share-save.md` 참고)
- **공개/비공개 분리:** 개인 원본 사진, 민감한 메모, 미공개 실험 스크립트는 이 공개 레포에 커밋하지 않는다.
- **경로 대소문자:** 에셋은 대소문자를 정확히 맞춘 상대 경로로 참조한다.

## 변경 시 확인

- `specs/05-checklist.md`의 QA 항목 확인
- `main` 푸시 후 GitHub Pages 자동 반영(HTTP 200) 확인
