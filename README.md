# 🎄 christmas-game

픽셀 아트 + 오르골 감성의 크리스마스 미니 게임을 **스펙 드리븐(Spec-Driven)** 방식으로 새로 만드는 프로젝트입니다.

> **현재 상태: 스펙 작성 단계 (게임 본 구현 전)**
> 기존 크리스마스 인사 카드는 `reference/christmas-card-2026/` 에 **읽기 전용 레퍼런스**로 보존되어 있습니다.

## 🔗 라이브 링크 (GitHub Pages)

| 대상 | 경로 |
| --- | --- |
| 프로젝트 랜딩 페이지 | https://hy-hello.github.io/christmas-card-2026/ |
| 참고용 크리스마스 카드 (기존 카드 그대로) | [`./reference/christmas-card-2026/`](https://hy-hello.github.io/christmas-card-2026/reference/christmas-card-2026/) |
| 스펙 문서 (GitHub) | [specs/](https://github.com/hy-hello/christmas-card-2026/tree/main/specs) |

> 레포 이름을 `christmas-game`으로 바꾸면 주소의 `christmas-card-2026` 부분도 함께 바뀝니다.

## 📁 폴더 구조

```text
christmas-card-2026/  (→ christmas-game)
├── README.md                 ← 프로젝트 소개 (이 문서)
├── SPEC.md                   ← 마스터 스펙 인덱스 · 현재 진행 단계
├── CLAUDE.md                 ← 공동 작업 규칙 (Claude Code · 피클 공통)
├── index.html                ← 프로젝트 랜딩 페이지 (제작 중 안내 + 카드/스펙 링크)
├── reference/
│   └── christmas-card-2026/  ← 🔒 기존 크리스마스 카드 (읽기 전용 레퍼런스)
│       ├── index.html · styles.css · particles.js · audio.js · app.js
│       ├── assets/           ← 픽셀 아트 이미지 (오프닝 카드, 겨울 하늘섬)
│       └── README.md
├── specs/                    ← 스펙 드리븐 설계 문서 (01~05)
│   ├── 01-concept.md         ← 콘셉트 · 타깃 · 분위기 · 핵심 루프
│   ├── 02-gameplay.md        ← 조작 · 규칙 · 점수/난이도 · 승리/종료 조건
│   ├── 03-ui-audio.md        ← 화면 흐름 · 레퍼런스 연결 · 오르골 사운드
│   ├── 04-share-save.md      ← localStorage 저장 · URL 공유 · PNG 결과 카드
│   └── 05-checklist.md       ← 단계별 완료 기준 (QA 체크리스트)
└── game/                     ← 🎮 새 게임 작업 폴더 (아직 뼈대만)
    ├── README.md
    ├── src/.gitkeep
    └── assets/.gitkeep
```

## 🧭 스펙 드리븐 5단계 진행 가이드

| 단계 | 문서 | 할 일 | 완료 기준 |
| --- | --- | --- | --- |
| **1단계 · 콘셉트** | [specs/01-concept.md](specs/01-concept.md) | 게임 한 줄 콘셉트, 타깃, 분위기, 핵심 루프 정하기 | 문서의 `[미정]` 항목 확정 |
| **2단계 · 규칙 & 조작** | [specs/02-gameplay.md](specs/02-gameplay.md) | 탭/드래그 조작, 점수, 난이도, 게임오버 조건 적기 | 규칙·수치 확정 |
| **3단계 · 화면 & 소리** | [specs/03-ui-audio.md](specs/03-ui-audio.md) | 시작→플레이→결과 화면, 오르골·파티클 레퍼런스 연결 | 화면 흐름·사운드 확정 |
| **4단계 · 저장 & 공유** | [specs/04-share-save.md](specs/04-share-save.md) | `localStorage` 최고 기록 + URL 결과 링크 + PNG 결과 카드 규격 | 저장 키·공유 링크·PNG 규격 확정 |
| **5단계 · 구현 & 체크** | [game/](game/README.md) · [specs/05-checklist.md](specs/05-checklist.md) | 설계도 확정 후 `game/`에 구현 → QA 체크리스트 통과 → `main` 푸시(Pages 자동 배포) | 체크리스트 전체 체크 |

**진행 원칙:** 코드보다 스펙이 먼저입니다. 구현 중에 바뀐 내용이 생기면 코드 전에 `specs/*.md`를 먼저 갱신하고, 새 게임 코드는 `game/` 안에만 작성합니다.

## 🎄 참고용 크리스마스 카드

기존 카드는 아래 기능을 가진 픽셀 아트 3D 인사 카드로, 게임의 색감·파티클·오르골·에셋 레퍼런스로 사용합니다.

- 3D 기울기·패럴랙스 겨울 하늘섬 장면, 별·눈송이·별똥별 파티클
- Web Audio 기반 오르골 멜로디, 편집 패널(문구·테마·눈 속도·볼륨)
- 코드: `reference/christmas-card-2026/` · 라이브: [`./reference/christmas-card-2026/`](./reference/christmas-card-2026/)

> `reference/christmas-card-2026/` 안의 파일은 **수정하지 않습니다.**

## 🛠 기술 원칙

- 순수 HTML / CSS / Vanilla JS — 빌드 도구·외부 CDN 없음
- 서버 없음: 기록은 `localStorage`, 공유는 URL 파라미터 + `canvas` PNG
- 배포: GitHub Pages (`main` 브랜치 `/` 루트 자동 배포)
- 협업 규칙: [CLAUDE.md](CLAUDE.md) 참고 (`git pull` → 작업 → `git push`)
