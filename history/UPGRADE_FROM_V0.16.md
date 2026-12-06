# Upgrade from v0.16 to v0.17

Library & Reading Polish.

주요 변경:
- Study 설정에서 Markdown 외부 링크 표시/텍스트만 전환
- Wizard Markdown 링크 제거 도구
- Wizard 강의 삭제 (md 파일 + meta.json lectures 항목)
- 연속 QUIZ를 한 문제씩 표시하는 queue
- DIALOGUE Flow: 긴 대화는 2개 활성 + 앞뒤 1개 흐림, 4개 이하는 전체 표시
- Shelf 데스크톱 2열 / 모바일 1열
- Front 선택된 카테고리 node 클릭 시 해당 서가 이동
- 강의별 createdAt/updatedAt/characters/readMinutes 기록 및 Book 목차 표시
- diary/journal은 category 없이 content/diary, content/journal에 생성 가능하며 일반 서가에서 분리
- Wizard DIALOGUE 화자 이미지 선택 UI 정리

주의: 강의 삭제는 실제 로컬 md 파일을 삭제합니다. Git에 커밋된 상태에서 사용하는 것을 권장합니다.
