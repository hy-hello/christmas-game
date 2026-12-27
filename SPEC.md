# SPEC.md — christmas-game 마스터 스펙 인덱스

> **단일 원본(Source of Truth):** `https://github.com/hy-hello/christmas-card-2026` (레포 이름 `christmas-game` 변경 예정)
> GitHub Pages 배포 URL: `https://hy-hello.github.io/christmas-card-2026/`
> 진행 방식: **스펙 드리븐** — `specs/` 문서를 먼저 합의·확정하고 나서 `game/`에 구현한다.

## 📚 스펙 문서 인덱스

| 단계 | 문서 | 내용 | 상태 |
| --- | --- | --- | --- |
| 1 | [specs/01-concept.md](specs/01-concept.md) | 한 줄 콘셉트 · 타깃 · 분위기(레퍼런스 카드 기반) · 핵심 루프 초안 | 초안 작성 · 확정 대기 |
| 2 | [specs/02-gameplay.md](specs/02-gameplay.md) | 조작법 · 규칙 · 점수/난이도 · 승리/종료 조건 템플릿 | 템플릿 작성 · 확정 대기 |
| 3 | [specs/03-ui-audio.md](specs/03-ui-audio.md) | 화면 흐름(시작→플레이→결과) · 픽셀 아트/3D/오르골 레퍼런스 연결 | 초안 작성 · 확정 대기 |
| 4 | [specs/04-share-save.md](specs/04-share-save.md) | `localStorage` 최고 기록 · URL 파라미터 결과 링크 · `canvas` PNG 결과 카드 | 초안 작성 · 확정 대기 |
| 5 | [specs/05-checklist.md](specs/05-checklist.md) | 단계별 완료 기준 (QA 체크리스트) | 작성 완료 |

## ✅ 현재 진행 단계

- **현재 단계: 0단계 완료 → 1~4단계 스펙 확정 대기 (게임 본 구현 전)**
- [x] 0단계 · 레포 구조 재정리 (`reference/` · `specs/` · `game/` · 루트 문서 · 랜딩 페이지)
- [ ] 1단계 · 콘셉트 확정 — [specs/01-concept.md](specs/01-concept.md)
- [ ] 2단계 · 게임플레이 확정 — [specs/02-gameplay.md](specs/02-gameplay.md)
- [ ] 3단계 · 화면·사운드 확정 — [specs/03-ui-audio.md](specs/03-ui-audio.md)
- [ ] 4단계 · 저장·공유 확정 — [specs/04-share-save.md](specs/04-share-save.md)
- [ ] 5단계 · `game/` 구현 및 QA 통과 — [specs/05-checklist.md](specs/05-checklist.md)

## 🗂 저장소 구조 원칙

1. **`reference/christmas-card-2026/`** — 기존 크리스마스 인사 카드. **읽기 전용 레퍼런스** (원본 수정 금지)
2. **`specs/`** — 게임 설계 문서 01~05. 구현 전에 여기서 먼저 합의·갱신
3. **`game/`** — 새 게임 구현 폴더. 스펙 확정 후 여기에만 코드 작성
4. **루트 `index.html`** — GitHub Pages 랜딩 페이지 (제작 중 안내 · 참고 카드 · 스펙 링크)

## 📌 공통 원칙

- 서버 없는 정적 웹 앱: 순수 HTML / CSS / Vanilla JS
- 외부 CDN·원격 스크립트·외부 폰트·외부 이미지 사용 0건
- 저장은 `localStorage`(`cg:` 접두사), 공유는 URL 파라미터 + `canvas` PNG
- 모바일 세로 화면 우선 + 데스크톱 대응
- 배포: GitHub Pages (`main` 브랜치 `/` 루트 자동 배포)

## 🔗 라이브 확인 주소

- 랜딩 페이지: `https://hy-hello.github.io/christmas-card-2026/`
- 참고용 카드: `https://hy-hello.github.io/christmas-card-2026/reference/christmas-card-2026/`
- 스펙 폴더: `https://github.com/hy-hello/christmas-card-2026/tree/main/specs`

## 📝 변경 시 확인

- 기능·규칙·디자인 변경은 **`specs/*.md` 먼저 갱신** → 그다음 `game/` 구현
- `specs/05-checklist.md` QA 항목 확인
- `main` 푸시 후 GitHub Pages 자동 반영(HTTP 200) 확인
