# Spaces — final interaction pass, 10 December 2026

The landing page keeps its approved type, layout and content. CTA arrows now use consistent 12–14 px SVG strokes, restrained two-pixel hover movement and a softer background transition. Gallery arrows use 16 px SVGs while retaining 44–48 px touch targets. Process images keep their native 16:9 ratio, removing the empty bands.

Demo links navigate in the same tab. A shared 440 ms veil joins `/spaces` and `/spaces/residence`; the viewing header has an explicit Back to Spaces link. Return navigation restores the clicked CTA's scroll position and focus. Native modified clicks, browser history and ordinary links without JavaScript remain available. When embedded viewing changes history, the return link falls back to its real destination. A slow embedded load must not cancel a pending click. Reduced motion bypasses the veil.

The story anchor scrolls with a 1.05 s deceleration and clears the fixed header. It preserves the canonical pathname and query string. Image tabs preload the requested image and crossfade the previous view over 680 ms; stale requests cannot overwrite a newer selection. Failed loads preserve the previous view. Project galleries have explicit ends, and FAQ disclosures expand over 420 ms using native details semantics.

The pricing description distinguishes the offered ten-chapter scope from the current nine-chapter public viewing. Package prices and inclusions are unchanged.

## Verification

Browser checks: Chrome desktop 1440 px; mobile 390 px; reduced motion at 320 px; WebKit mobile. Confirmed arrows, header clearance, rapid tab selection, no horizontal overflow, same-tab navigation, exact return position and focus, browser Back/Forward, gallery boundaries and repeated disclosure toggles. No page errors in these runs. Also verified first-visit brand hold, failed-image recovery, actual embedded tour Next/Previous and return, and no-JavaScript round-trip navigation. Private review index: seven sections, 36 images and six videos; all referenced files present and media metadata loaded.

`npm run build` passes. The prepush command passes typecheck and essay parity, but the pre-existing essay image aspect-ratio check still rejects the 3:2 hero in `content/essays/emigrar-te-devuelve-el-lapiz.md`. Essay source and checker are unchanged against origin/main. This unrelated image was not altered by the Spaces work.
