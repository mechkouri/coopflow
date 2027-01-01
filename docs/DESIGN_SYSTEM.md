# Design system

Source: the Stitch designs in `design-reference/`. Tokens are in `src/app/globals.css`.

| Token | Value | Use |
| --- | --- | --- |
| primary | #236B50 | Actions, active state |
| sage | #A9BDA7 | Secondary accents |
| canvas | #F8F9F6 | Page background |
| ink | #17251F | Text |
| terracotta | #C87955 | Alerts and highlights |
| line | #E7EAE4 | Borders |

Type: Inter, Noto Sans Arabic for Arabic, JetBrains Mono for references. Sidebar collapses on desktop and
becomes a drawer on small screens. Layout uses logical properties so right-to-left needs no separate styles.

Accessibility and phone rules: targets at least 24 px (WCAG 2.5.8); the sticky header never covers the focused
element (2.4.11); inputs use 16 px text on phones so they do not zoom; tables become labelled cards below 768 px.

Demo photographs are free-licence Unsplash photos without labels or text (see IMAGE_CREDITS.md), because labelled
mock-ups carried certification-style claims. They are placeholders, not photographs of real goods.
