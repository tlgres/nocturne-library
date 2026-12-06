# Upgrade from v0.21.1 to v0.21.2

교체할 파일은 다음 세 개뿐입니다.

- `web/app.js`
- `web/styles.css`
- `web/study.html`

콘텐츠, metadata, Wizard, 이미지, 캐릭터 asset은 변경할 필요가 없습니다.

배포 후 `study.html`의 cache query가 `v0.21.2`로 바뀌므로 일반적으로 새 파일이 다시 로드됩니다. 브라우저가 이전 자산을 붙잡고 있으면 한 번 hard refresh 하십시오.

지원되는 Markdown table 예시:

```md
| 구분 | 핵심 의미 | 판단의 중심 |
| --- | --- | :---: |
| Disease | 의학적으로 정의된 병적 상태 | 생의학적 진단 |
| Illness | 주관적으로 경험하는 아픔 | 환자의 경험 |
```

표 안에서 실제 `|` 문자를 표시해야 하면 `\|`를 사용합니다.
