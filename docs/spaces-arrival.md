# CRUDA SPACES arrival — 10 December 2026

The introduction now identifies CRUDA SPACES. The former “A GLOBAL FIRM”,
“VISUAL”, location list and looping progress line are removed from the loader.

The brand fades in, rests for 1450 ms after its opacity transition completes,
then dissolves into the residence over 1100 ms. The title and navigation share
the same opening state, replacing an independent hero animation that used to
play behind the exiting curtain. The reading interval no longer counts time
spent loading the document or scripts.

The introduction runs once per session. Hash destinations, history navigation
and reduced motion bypass it. Skip and Escape reveal the page immediately.
The inline timeout restores interaction if the motion script fails; pending
asynchronous work cannot restart the introduction after it has been released.
A stable scrollbar gutter avoids a width shift when scrolling is unlocked.

Validation:
- Chromium: desktop 1440 px, mobile 390 px and small mobile 320 px.
- Delayed motion script, skip, Escape, reduced motion, anchor arrival, missing
  motion script, JavaScript disabled and repeat visits.
- No layout shifts recorded in those scenarios (CLS 0).
- Gallery tabs, concept carousel and FAQ interaction after the introduction.
- WebKit mobile, repeat visit and reduced motion enabled during the intro.
- TypeScript check and production build passed.
- The full prepush command reaches a pre-existing essay-image aspect-ratio
  failure for `emigrar-te-devuelve-el-lapiz` (3:2 image, checker expects 16:9).
  Essay content, images and checker are unchanged from the production base.
  The separate production build succeeds.
