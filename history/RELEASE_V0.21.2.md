# v0.21.2 — Table & Popup Visibility Hotfix

- Web Study Reader에서 GFM형 Markdown table 렌더링을 지원합니다.
- `:---`, `---:`, `:---:` 정렬 표기를 처리합니다.
- 표는 본문 폭을 넘을 경우 자체 가로 스크롤을 사용하며 모바일에서도 Reader 레이아웃을 깨지 않습니다.
- 표 셀 내부에서도 기존 inline Markdown/CLOZE 렌더링 경로를 사용합니다.
- Messages/Video 우회 popup을 QUIZ와 CAST에 따라 서로 다른 저채도 accent로 구분합니다.
- QUIZ popup은 violet, CAST popup은 blue-cyan 계열이며 collapsed 상태에서도 accent/glow가 유지됩니다.
- Study 정적 asset cache query를 `v0.21.2`로 갱신했습니다.
