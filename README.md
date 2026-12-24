# Everything Hub

레퍼런스 자료를 한곳에 모아 사람은 웹 화면으로, AI 에이전트는 JSON으로 읽는 정적 사이트.

- 화면: `index.html` (빌드 과정 없음)
- 데이터: `data/references.json`
- 추가 규칙: `AGENTS.md`
- 검증: `node scripts/validate.mjs`

## 로컬 실행

```
python3 -m http.server 8000
```

## 배포

GitHub 저장소 Settings > Pages 에서 `main` 브랜치 루트를 지정한다.
