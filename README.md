# IR Procedure Prep

A static, mobile-friendly equipment preparation reference generated from the supplied **Procedures 5.pdf**.

## Why this repo is GitHub Pages friendly

- No React, npm, bundler or build step.
- All assets use relative paths, so it works from a project site such as `https://USERNAME.github.io/REPOSITORY/`.
- `.nojekyll` is included.
- Plain JavaScript event handling keeps procedure cards/buttons functional without framework hydration issues.
- A service worker caches the app for offline use after the first successful load over HTTPS.

## Publish with GitHub Pages

1. Put the contents of this folder in the **root** of your GitHub repository.
2. Commit and push to the `main` branch.
3. In GitHub, open **Settings → Pages**.
4. Under **Build and deployment**, select **Deploy from a branch**.
5. Choose `main` and `/ (root)`, then **Save**.
6. Open the GitHub Pages URL after deployment finishes.

No workflow file is required.

## Included files

- `index.html` — app shell
- `styles.css` — responsive dark clinical UI
- `app.js` — search, filters, favourites, checklists, copy/reset, hash routing
- `data.js` — source-derived procedure/equipment dataset
- `source-audit.json` — source gaps and numbering discrepancies found during generation
- `manifest.webmanifest` — installable-app metadata
- `service-worker.js` — offline cache
- `.nojekyll` — prevents Jekyll processing

## Source handling

The catalogue follows the source document's contents list. Source wording is preserved in the dataset rather than silently filling in missing details.

The PDF contains 108 contents entries. Four contents entries do not have a corresponding setup page in the supplied body: **2.6**, **6.6 (ATO?)**, **7.7**, and **11.5**. These remain visible in the app and are clearly flagged rather than populated from outside knowledge.

The source also contains two differing GAE pages (79 and 82), and TIPS is split into neck-table and abdomen-table pages (87 and 88). Both are retained as selectable variants. Later body section numbering also differs from the contents list; `source-audit.json` records those mismatches.

## Clinical note

This app is a source-derived local reference/checklist, not a clinical protocol. Confirm current local policy, device IFU, medication orders and supervising consultant preference before use.
