# game/ — christmas-game 구현 폴더

> **상태: 구현 완료 · QA · 배포됨** — 🎮 https://hy-hello.github.io/christmas-game/game/

**「하늘섬 선물 받기 아케이드」** 의 실제 구현이 들어 있습니다.
설계도는 [`../specs/01-concept.md`](../specs/01-concept.md) ~ [`../specs/05-checklist.md`](../specs/05-checklist.md) 를 따릅니다.

## 구조

```text
game/
├── README.md          ← 이 문서
├── index.html         ← 게임 진입점 (타이틀 · 플레이 HUD · 일시정지 · 결과 카드 · 모달)
├── styles.css         ← 픽셀 감성 UI · 반응형 · 접근성(prefers-reduced-motion 포함)
├── assets/
│   └── winter-island-blend.png   ← 겨울 하늘섬 픽셀 아트 (reference에서 복사 · 원본 무수정)
└── src/
    ├── main.js        ← 화면 상태 전환 · 입력(터치/마우스/키보드) · 고정 타임스텝 루프
    ├── game.js        ← 순수 게임 로직 (낙하물 · 충돌 · 점수/콤보/피버 · 난이도 · 종료 조건)
    ├── renderer.js    ← 필드 캔버스(720×1280, 논리 360×640) 픽셀 스프라이트 · 이펙트
    ├── particles.js   ← 배경 별 · 눈송이 · 별똥별 · 패럴랙스
    ├── audio.js       ← Web Audio 합성 오르골 BGM(Jingle Bells) + 효과음
    ├── storage.js     ← localStorage `cg:` 4키 래퍼 · 도전장 URL 파라미터 검증
    ├── share.js       ← 도전장 링크 생성 · 클립보드 · 파일 공유/다운로드
    └── share-card.js  ← 1080×1080 결과 카드 PNG 생성 (Canvas)
```

## 작업 전 지켜야 할 것

1. **스펙 먼저:** [`../specs/01-concept.md`](../specs/01-concept.md) ~ [`04-share-save.md`](../specs/04-share-save.md) 가 확정되어 있고, 바뀐 내용은 코드 전에 스펙 문서부터 갱신합니다.
2. **여기에만 작성:** 새 게임 코드·에셋·문서는 이 `game/` 폴더 안에만 추가합니다.
3. **레퍼런스는 읽기 전용:** [`../reference/christmas-card-2026/`](../reference/christmas-card-2026/) 의 파일은 참고만 하고 수정하지 않습니다. 필요한 에셋은 복사해서 `game/assets/`에 둡니다.
4. **외부 CDN 금지:** 폰트·스크립트·이미지·오디오는 모두 레포 내부 상대 경로·Web Audio 합성만 사용합니다.
5. **확인:** 구현 후 [`../specs/05-checklist.md`](../specs/05-checklist.md) 의 QA 항목을 확인합니다.

## 저장 키 (`localStorage`, 이 4개만 사용)

| 키 | 의미 | 기본값 |
| --- | --- | --- |
| `cg:bestScore` | 최고 점수 | `0` |
| `cg:nickname` | 마지막 닉네임 (최대 8글자, 비면 `익명`) | `""` |
| `cg:muted` | 소리 음소거 (`"1"`=음소거) | `"1"` |
| `cg:plays` | 누적 플레이 횟수(결과 화면 도달 시 +1) | `0` |

- 배포: GitHub Pages (레포 `main` 브랜치 `/` 루트 자동 배포)
- 게임 주소: `https://hy-hello.github.io/christmas-game/game/`
