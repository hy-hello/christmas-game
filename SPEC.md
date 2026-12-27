# SPEC.md — christmas-game 마스터 스펙 인덱스

> **단일 원본(Source of Truth):** `https://github.com/hy-hello/christmas-game`
> GitHub Pages 배포 URL: `https://hy-hello.github.io/christmas-game/`
> 진행 방식: **스펙 드리븐** — `specs/` 문서를 먼저 합의·확정하고 나서 `game/`에 구현한다.

## 🎮 확정 콘셉트

> **`christmas-game` — 하늘섬 선물 받기 아케이드**
> 겨울 하늘섬 위 밤하늘에서 **30초 동안** 선물·별을 받고 고드름·석탄을 피하는 픽셀 아트 캐주얼 아케이드.
> 서버 없는 정적 웹 게임 · 모바일 세로 화면 우선 + 데스크톱 대응 · `localStorage` 최고 기록 + 도전장 URL 링크 + `canvas` PNG 결과 카드

## 📚 스펙 문서 인덱스

| 단계 | 문서 | 내용 | 상태 |
| --- | --- | --- | --- |
| 1 | [specs/01-concept.md](specs/01-concept.md) | 한 줄 콘셉트 · 타깃 · 분위기(레퍼런스 카드 계승) · 핵심 루프 · 범위 | **확정** (하늘섬 선물 받기 아케이드) |
| 2 | [specs/02-gameplay.md](specs/02-gameplay.md) | 조작법 · 아이템/장애물 표 · 점수·콤보·등급 · 난이도 3구간 · 종료 조건 · 닉네임 | **승인 완료** (2026-12-28) |
| 3 | [specs/03-ui-audio.md](specs/03-ui-audio.md) | 4화면 흐름(타이틀 → 플레이 HUD → 일시정지 → 결과 카드) · 오르골 BGM·효과음 · 접근성 | **승인 완료** (2026-12-28) |
| 4 | [specs/04-share-save.md](specs/04-share-save.md) | `localStorage` 4키(`cg:`) · 도전장 링크(`?n=&s=&g=&c=`) · 1080×1080 PNG 결과 카드 | **승인 완료** (2026-12-28) |
| 5 | [specs/05-checklist.md](specs/05-checklist.md) | 0~6단계 완료 기준 (스펙 → 프로토타입 → 그래픽·사운드 → 공유·저장 → QA → 배포) | QA 완료 · 배포됨 |

## ✅ 현재 진행 단계

- **현재 단계: 완료 — 게임 구현 · QA · GitHub Pages 배포 (2026-12-28)**
- [x] 0단계 · 레포 구조 재정리 (`reference/` · `specs/` · `game/` · 루트 문서 · 랜딩 페이지)
- [x] 1단계 · 콘셉트 확정 — [specs/01-concept.md](specs/01-concept.md) (`하늘섬 선물 받기 아케이드`)
- [x] 2단계 · 게임플레이 스펙 — [specs/02-gameplay.md](specs/02-gameplay.md)
- [x] 3단계 · 화면·사운드 스펙 — [specs/03-ui-audio.md](specs/03-ui-audio.md)
- [x] 4단계 · 저장·공유 스펙 — [specs/04-share-save.md](specs/04-share-save.md)
- [x] `specs/01~04` 사용자 승인 (2026-12-28, 김혜연 님 — "specs/01~05 이대로 승인할게")
- [x] 2단계 · `game/` 코어 루프 구현 — `game/src/game.js` · `renderer.js` · `main.js`
- [x] 3단계 · 그래픽·오르골 사운드 — `game/src/audio.js` · `particles.js` · `game/assets/winter-island-blend.png`
- [x] 4단계 · 저장·도전장·PNG 결과 카드 — `game/src/storage.js` · `share.js` · `share-card.js`
- [x] 5단계 · QA 체크리스트 검증 완료 — [specs/05-checklist.md](specs/05-checklist.md) (모바일 실기기·카톡 인앱 등 6항목은 미확인으로 문서에 명시)
- [x] 6단계 · `main` 푸시 및 GitHub Pages 배포 — `https://hy-hello.github.io/christmas-game/game/`

## 🗂 저장소 구조 원칙

1. **`reference/christmas-card-2026/`** — 기존 크리스마스 인사 카드. **읽기 전용 레퍼런스** (원본 수정 금지)
2. **`specs/`** — 게임 설계 문서 01~05. 구현 전에 여기서 먼저 합의·갱신
3. **`game/`** — 새 게임 구현 폴더 (`index.html`, `styles.css`, `src/`, `assets/`)
4. **루트 `index.html`** — GitHub Pages 랜딩 페이지 (게임 바로 플레이 · 참고 카드 · 스펙 링크)

## 📌 공통 원칙

- 서버 없는 정적 웹 앱: 순수 HTML / CSS / Vanilla JS
- 외부 CDN·원격 스크립트·외부 폰트·외부 이미지 사용 0건
- 저장은 `localStorage`(`cg:` 접두사: `cg:bestScore` · `cg:nickname` · `cg:muted` · `cg:plays`), 공유는 URL 파라미터 + `canvas` PNG
- 모바일 세로 화면 우선 + 데스크톱 대응
- 배포: GitHub Pages (`main` 브랜치 `/` 루트 자동 배포)

## 🔗 라이브 확인 주소

- 랜딩 페이지: `https://hy-hello.github.io/christmas-game/`
- 게임 페이지: `https://hy-hello.github.io/christmas-game/game/`
- 참고용 카드: `https://hy-hello.github.io/christmas-game/reference/christmas-card-2026/`
- 스펙 폴더: `https://github.com/hy-hello/christmas-game/tree/main/specs`

## 📝 변경 시 확인

- 기능·규칙·디자인 변경은 **`specs/*.md` 먼저 갱신** → 그다음 `game/` 구현
- `specs/05-checklist.md` QA 항목 확인
- `main` 푸시 후 GitHub Pages 자동 반영(HTTP 200) 확인
