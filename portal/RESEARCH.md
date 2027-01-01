# Fran · Biblioteca

The library is a section of the existing Fran portal at `/portal/fran/research`.
Use the shared navigation and Archivo / neutral surfaces / orange selection system.
Keep full research in chapters, a short entry summary, adjustable reading text,
source downloads and expandable screenshots. A read marker is not an approval.

## Private content

This repository is public. Never commit client research, source attachments,
transcripts, meeting notes or credentials here. Content lives in the existing
private portal store under `portal:cruda:research:v1:`. All reads and imports
require the existing Fran session. Imports also require a matching Origin.
Assets are available only through the authenticated asset route, never `/public`.

The import helper accepts a private `research-library` directory with `content.json`
and an `assets/` folder, the portal origin, and the existing Fran key file. It uses
Fran's normal login; Redis credentials remain on the server. Uploads are chunked,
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

Validate the Next build, authenticated/unauthenticated HTML/data/assets/import
routes, origin enforcement, import conflicts, desktop and mobile reading, search,
chapter navigation, text enlargement, evidence zoom and read-marker persistence.
