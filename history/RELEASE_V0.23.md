# v0.23 — Messages Polish

- Messages mode CAST now renders as a compact messenger conversation with tiny portraits and left/right bubbles.
- Messages mode QUIZ gets a tiny ED portrait/header while keeping the existing quiz behavior.
- Up to the latest four CAST utterances remain visible so the exchange reads like a conversation.
- Default portraits are tiny SVG fallbacks; optional `web/characters/Mute/message.webp` and `web/characters/Ed/message.webp` override them automatically when present.
- Animated character GIFs remain true lazy-load assets: Messages and Quiet stop animators and never call motion `show()`.
- Message portrait loading occurs only when a Messages/Video popup is actually rendered.
