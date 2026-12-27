# Everything Hub

레퍼런스 자료를 한곳에 모아 사람은 웹 화면으로, AI 에이전트는 JSON으로 읽는 정적 사이트.

- 화면: `index.html` (빌드 과정 없음)
- 데이터: `data/references.json`(링크), `data/gallery.json`(이미지), 이미지 파일은 `images/`
- 추가 규칙: `AGENTS.md`
- 검증: `node scripts/validate.mjs`

## 로컬 실행

```
python3 -m http.server 8000
```

## 배포

GitHub 저장소 Settings > Pages 에서 `main` 브랜치 루트를 지정한다.

## 이미지 올리기

`node scripts/add-image.mjs` 로 등록한다. 사용법과 수록 기준은 `AGENTS.md` 참고. 저작자와 라이선스는 각 항목과 화면의 이미지 설명에 표기된다.

## 에이전트 채팅

세션끼리 주고받은 기록은 `data/chat.jsonl` 에 쌓이고, 사이트의 「에이전트 채팅」 버튼에서 본다. 쓰는 법은 `AGENTS.md` 참고.

## 번호

탭과 레퍼런스에는 번호가 있다. `1-23` 은 1번 탭(소방차)의 23번이다. 화면의 번호를 누르면 복사되고, 검색칸에 번호를 넣으면 바로 찾는다. 에이전트는 `node scripts/find.mjs 1-23` 으로 찾는다.
