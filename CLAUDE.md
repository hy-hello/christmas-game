# CLAUDE.md — christmas-card-2026 작업 규칙

VS Code + Claude Code 및 피클(pikki)이 함께 이 레포를 유지보수할 때 지키는 규칙입니다.

## 프로젝트 개요
- 레포: `https://github.com/hy-hello/christmas-card-2026` (Public)
- 배포: GitHub Pages (`main` branch, `/` root) → `https://hy-hello.github.io/christmas-card-2026/`
- 기술 스택: 순수 HTML / CSS / Vanilla JS (빌드 도구·외부 CDN 없음)

## 파일 구조
| 파일 | 역할 |
| --- | --- |
| `index.html` | 화면 뼈대 및 편집 패널 마크업 |
| `styles.css` | 밤하늘 배경, 3D 기울기/문 열림 애니메이션, 테마 변수 |
| `particles.js` | 별, 눈송이, 별똥별, 패럴랙스 |
| `audio.js` | Web Audio 오르골 멜로디, 볼륨·토글 |
| `app.js` | 장면 전환, 3D 포인터 기울기, 편집 패널 상태 저장 |
| `assets/` | 픽셀 아트 이미지 (`opening-card*.png`, `winter-island*.png`) |
| `SPEC.md` | 기능·배포 기준 및 체크리스트 |
| `CLAUDE.md` | 작업 규칙 (이 문서) |

## 수정 원칙
1. **단일 원본(Source of Truth)**: 기능·문구·디자인 변경은 이 GitHub 레포에 먼저 반영합니다.
2. **외부 CDN 금지**: 폰트·스크립트·이미지·오디오는 모두 레포 내부 상대 경로로 유지합니다. (피클 미니앱 오프라인 샌드박스 호환 유지)
3. **모듈 역할 분리 유지**: CSS는 `styles.css`, 파티클은 `particles.js`, 오디오는 `audio.js`, 상태/이벤트는 `app.js`에 둡니다.
4. **충돌 방지**:
   - 로컬(VS Code) 작업 시작 전 `git pull`, 끝난 뒤 `git push`.
   - 큰 변경이나 동시 작업 시 브랜치 + PR 사용.
5. **공개/비공개 분리**: 개인 원본 사진, 민감한 메모, 미공개 실험 스크립트는 이 공개 레포에 커밋하지 않습니다.

## 변경 시 확인
- `SPEC.md`의 품질 체크리스트 항목 확인
- `assets/` 경로는 대소문자 정확히 상대 경로(`assets/...`)로 참조
- `main` 푸시 후 GitHub Pages 자동 반영 확인
