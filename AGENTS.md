# 에이전트용 안내

이 저장소는 레퍼런스 데이터 허브다. 원본 데이터는 두 파일이다.

- `data/references.json`: 링크 레퍼런스 (메뉴 `3D·효과`, `링크`)
- `data/gallery.json`: 이미지 레퍼런스 (메뉴 `소방차`, `소방관`, `심벌`)

## 읽기

- 두 파일 모두 `items` 배열이 본문이다.
- 배포 주소에서는 `<사이트>/data/<파일명>` 으로 바로 받을 수 있다.
- 웹 화면의 상태는 URL 해시에 들어간다: `#view=fx&q=검색어&cat=3D&tag=react`
  - `view`: `trucks`(기본) · `firefighters` · `symbols` · `fx` · `links`

## 링크 추가·수정 (`data/references.json`)

`items`에 객체를 추가한다.

| 필드 | 필수 | 규칙 |
|---|---|---|
| `id` | O | 소문자·숫자·하이픈, 전체에서 유일 |
| `title` | O | 자료 이름 |
| `url` | O | http(s) 절대주소, 전체에서 유일 |
| `category` | O | 최상위 `categories` 중 하나. 새 분류는 `categories`에 먼저 추가 |
| `tags` | O | 문자열 배열 (빈 배열 허용) |
| `summary` | O | 무엇이고 언제 쓰는지 1~2문장 |
| `added` | O | YYYY-MM-DD |
| `updated` | - | YYYY-MM-DD |
| `section` | - | `"fx"`면 `3D·효과` 메뉴, 생략하면 `링크` 메뉴 |

## 이미지 추가 (`data/gallery.json`)

이미지 파일은 `images/<section>/` 아래에 넣는다. 긴 변 500px 안팎의 썸네일이면 충분하다.

| 필드 | 필수 | 규칙 |
|---|---|---|
| `id` | O | 소문자·숫자·하이픈, 두 파일 전체에서 유일 |
| `section` | O | 최상위 `sections`의 키 (`trucks`, `firefighters`, `symbols`) |
| `title` | O | 이미지 설명 |
| `image` | O | `images/`로 시작하는 저장소 내 상대경로 |
| `width`, `height` | - | 이미지 픽셀 크기 |
| `page` | O | 원본 출처 페이지 주소 |
| `author` | O | 저작자. 모르면 `저작자 미상` |
| `license` | O | 라이선스 이름 (예: `CC BY-SA 4.0`) |
| `licenseUrl` | - | 라이선스 전문 주소 |
| `source` | - | 출처 서비스 이름 |
| `added` | O | YYYY-MM-DD |

커밋 전에 반드시 실행: `node scripts/validate.mjs`

## 금지

- 확인하지 않은 URL이나 추측한 요약을 넣지 않는다.
- 라이선스가 확인되지 않은 이미지를 넣지 않는다. 재배포가 허용된 것(CC, 퍼블릭 도메인 등)만 넣고 저작자와 라이선스를 반드시 적는다.
- 비밀값, 개인정보, 내부 전용 주소를 넣지 않는다. 이 사이트는 공개 배포를 전제로 한다.
