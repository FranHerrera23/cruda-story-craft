# Fran · Biblioteca

The library is a section of the existing Fran portal at `/portal/fran/research`.
Use the shared navigation and Archivo / neutral surfaces / orange selection system.
Keep full research in chapters, a short entry summary, adjustable reading text,
source downloads and expandable screenshots. A read marker is not an approval.

## Access and storage

This repository is public. Never commit client research, source attachments,
transcripts, meeting notes or credentials here. Content lives in the existing
portal store under `portal:cruda:research:v1:`. Fran explicitly requested password-free
access to the whole Fran client portal on January 1, 2027. Reading, search, content
editing, meeting editing and Sales review work without a login. Do not reintroduce
a password or a read-only overlay. Existing client-specific links retain their own scope.

Research HTML, data, index and assets are served without a session and remain
noindex/no-store. Anyone with the link can read them. Data remains out of the
public Git repository. UI writes require same-origin requests and existing validation
and concurrency checks. Machine-only bulk research/directory imports retain
authentication; there is no password screen in the portal.

The import helper accepts a private `research-library` directory with `content.json`
and an `assets/` folder, the portal origin, and the existing Fran key file. It uses
the legacy machine authentication endpoint; Redis credentials remain on the server. Uploads are chunked,
verified and immutable. The library pointer switches only once all files exist,
with a compare-and-set check against concurrent imports. Older versions remain.

    node scripts/import-research.mjs /private/library https://www.thecruda.com /private/fran-key.txt

The app keeps read markers, open sections, font size and scroll positions in the
browser. These preferences are not synced to other devices or treated as approval.

## Changes

Edit `portal/research.js` and `portal/research.css`, then run
`node scripts/build-portal-assets.mjs`. The shared portal menu is in
`portal/server/workspace.ts`; global lookup lives in `portal/navigation.js`.
Do not change other client data while maintaining the library.

Validate the Next build, password-free HTML/data/assets and UI editing routes,
protected bulk imports, origin enforcement, import conflicts, desktop and mobile reading, search,
chapter navigation, text enlargement, evidence zoom and read-marker persistence.

## Fullscreen reading

A visible Pantalla completa control expands the reader to the full viewport, hiding
the portal navigation and library index. Chapters, text settings and reading actions
remain available. Salir or Escape returns to the split layout at the same paragraph.
The mode stays active across chapters and exits when returning to the library list.
It does not change the browser or system fullscreen setting. Keep comfortable line
lengths and keyboard/mobile access; do not stretch prose across a large display.

Content Engine and Meetings use the same control and viewport behavior through
`portal/reading-mode.js` and `portal/reading-mode.css`, included in the shared
navigation bundle. Their edit, comment, review and next/previous actions remain
available. The mode survives navigation between items, exits on return to the
list, and preserves the visible text line when toggled. Escape closes an open
dialog first; a subsequent Escape exits reading mode. Opening the mode selects
the current item in the URL so mobile layout changes keep the same document.
Keep the implementation scoped to Fran's reader views; no content or approval
state should change when entering or leaving fullscreen reading.
