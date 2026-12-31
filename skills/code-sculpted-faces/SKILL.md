---
name: code-sculpted-faces
description: Sculpt, light, compare and review human portrait busts using the Code Sculpted Faces JavaScript and Three.js kit. Use for original faces, head shape, eyelids, lips, ears, scalp, beards, skin detail, deterministic portrait recipes, offline contact sheets and integrating the heads into another scene.
---

# Code Sculpted Faces

## Find the kit

Use the user's existing Code Sculpted Faces checkout when available. The packaged skill includes its own `kit/` beside this file. Copy that folder to a writable project directory before editing the bundled version. In the source repository the project root is two levels above this file. Identify it by the package name `code-sculpted-faces`, `src/index.mjs` and `web/index.html`.

Work in the face project. Avoid changes to a consuming game, equipment or another repository unless requested. Keep reusable art, registered skin charts, source plates, rendered demos and editable scenes private.

## Start a study

1. Read the project README and `docs/api.md`. Use Node.js 22. Install from the lockfile with `npm ci --ignore-scripts` and build with `npm run build`.
2. Open `Faces.html` in a WebGL 2 browser. Choose a face in **All faces**. Record its ID, light direction and camera framing before making changes.
3. Use **Compose** or `composeFace({ from: 'leader3' })` to keep the starting identity. Select feature donors from the 26 direct studies. Save small JSON recipes. Use `examples/portrait.json` as a working example.
4. To change the library, identify the smallest relevant layer in [the review guide](references/review.md). Preserve the original IDs and donor registrations. Keep new mixtures outside the 80 reference slots unless the user requests a change to that collection.
5. Generate a proof with `npm run proof -- leader3` or `npm run proof -- examples/portrait.json`. Use an installed Chrome or set `CHROME_BIN` to a Chromium executable. Inspect the resulting WebP under `out/proofs/`.

## Review and deliver

Compare at the same crop, yaw, pitch, light and expression. Inspect the silhouette in clay, then turn the head under reversed light. Use **Compare** to isolate the skin change. A plausible front view alone is insufficient.

Run `npm test`, `npm run format:check`, `npm run build` and `npm run check -- --all`. For a changed renderer, open the built page offline and inspect at least one new proof. Keep a reference capture independent of candidate code. Investigate a changed digest before changing a fixture.

Deliver the recipe, a proof and the relevant source or offline page. State which parts were compared, what changed and what remains visually uncertain. Keep generated evidence in the intended private destination. The small illustrations in `docs/` can be regenerated from public procedural inputs with `npm run collection`.
