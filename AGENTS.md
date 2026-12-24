# 에이전트용 안내

이 저장소는 레퍼런스 데이터 허브다. 데이터의 단일 원본은 `data/references.json` 하나다.

## 읽기

- 원본: `data/references.json` (`items` 배열)
- 배포 주소에서는 `<사이트>/data/references.json` 으로 바로 받을 수 있다.
- 웹 화면의 필터 상태는 URL 해시에 들어간다: `#q=검색어&cat=법령&tag=소방`

## 항목 추가·수정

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

커밋 전에 반드시 실행: `node scripts/validate.mjs`

## 금지

- 확인하지 않은 URL이나 추측한 요약을 넣지 않는다.
- 비밀값, 개인정보, 내부 전용 주소를 넣지 않는다. 이 사이트는 공개 배포를 전제로 한다.
