# 작업 규칙
- 커밋 기록을 절대 수정하지 말 것: force push, rebase, commit --amend, squash 금지
- API 키를 코드나 파일에 절대 쓰지 말 것. 나중에 서버 함수에서 process.env.ANTHROPIC_API_KEY로만 읽을 것
- 화면 설명과 안내 문구는 중학교 2학년이 이해할 수 있는 한국어로 쓸 것
- 정투상도 정답은 도형 데이터에서 자동 계산하고, 도형이나 계산을 바꾸면 tests/geometry.test.mjs를 꼭 실행할 것
- 디자인을 바꾸기 전에는 무엇을 왜 바꾸는지 먼저 나에게 설명할 것
