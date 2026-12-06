# v0.18 — Orbital Front

Front를 천구형 서재로 개편한 디자인 릴리스.

- 12개 zodiac constellation SVG 추가
- 선택된 category node 뒤에 constellation 표시
- 최근 cover 보유 도서 최대 6권을 node 주변에 고정 배치하고 미세 drift/3D tilt 적용
- 책 표지는 공전하지 않음
- far / middle / near 3단계 별 배경
- far/middle은 정적 canvas를 통째로 미세 parallax 처리
- near star만 소수의 느린 twinkle 적용
- category별 국소 nebula accent
- focus node를 반투명 흑요석형 천체 스타일로 변경
- Front의 기존 최근 시리즈 카드 영역 제거 및 텍스트 밀도 축소
- 모바일에서 책 최대 3권, 별 개수 감소, pointer parallax 비활성화
- prefers-reduced-motion 대응

Constellation 좌표는 0–1000 viewBox를 사용하며, Gemini/Aquarius/Pisces 연결선은 시각적 식별성을 위해 일부 정리하였다.
