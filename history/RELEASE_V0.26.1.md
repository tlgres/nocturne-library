# v0.26.1 — Series-level publishing

- Wizard 책 정보에 시리즈 전체 `Public / Draft` 상태를 추가했습니다.
- 새 시리즈 생성 시에도 공개 상태를 지정할 수 있습니다.
- `Draft` 시리즈는 front page, 카테고리 서가, 검색, 유성 기록/궤도 문헌실, Reader navigator에서 제외됩니다.
- Draft 책의 `book.html` / `study.html` 직접 접근도 공개 Reader에서 차단합니다.
- sitemap 생성 시 Draft 시리즈와 Draft만 사용하는 카테고리를 제외합니다.
- 기존 meta.json에 `publish`가 없으면 Public으로 간주하여 하위 호환성을 유지합니다.

> 이 상태는 공개 UI/Reader 레벨의 비공개 기능입니다. 정적 GitHub Pages 저장소에 원본 파일 자체가 배포되어 있다면, 파일 URL을 이미 아는 사용자의 raw asset 접근까지 보안적으로 차단하는 기능은 아닙니다.
