# Reviewing a portrait

## Find the right change

| Symptom | First check | Source |
| --- | --- | --- |
| Two faces collapse to the same person without hair | Compare jaw width, eye spacing, brow hood, chin depth and mouth line at fixed zoom | `src/fit/casting.mjs`, `src/fit/variants.mjs` |
| A lip or eyelid floats on the turn | Inspect the corners from the far side and check the aperture where the two surfaces share a row | `src/sculpt/life.mjs`, `src/sculpt/mouth.mjs`, `src/sculpt/head.mjs` |
| The profile feels flat | Check the bridge, lower septum, maxilla and dental arch against the side view | `src/fit/section.mjs`, `src/sculpt/midface.mjs` |
| A crease is on the cheek or cuts into the eye | Compare base and detail. Verify local mapping at the eyelid, nostril or lip boundary | `src/fit/transfer.mjs`, `src/fit/complexion.mjs` |
| A beard changes between visits | Reuse the same grooming, seed and expression. Check shared mutable data | `src/catalog.mjs`, `src/sculpt/barber.mjs` |
| Hair separates from the temple | Follow the guide root into the scalp and inspect both sides of the part | `src/sculpt/hair.mjs` |
| Skin detail swims during rotation | Keep the sampling coordinates in object space and update centimetres per physical pixel | `src/render/material.mjs`, `src/render/complexion.mjs` |
| The jaw floats above the neck | Reverse the light and inspect the short-range contact term | `src/sculpt/contact.mjs` |
| A profile or beard is clipped | Compare camera span, eye height and the silhouette bounds at phone width | `web/framing.mjs`, `tests/framing.mjs` |

## Use three views

**Front.** Cover the hair with the clay view. Check that cheek volume, eye openings, lower lip and jaw still separate the identities. Keep small side-to-side differences intentional.

**Turn.** Watch the far eye, the near mouth corner and the nasal wing. A floating highlight or duplicate line can be invisible in a straight portrait.

**Profile.** Follow one unbroken outline from brow to tip to chin. Look behind the ear for gaps at the hair roots. Check the bottom of the longest beard without zooming out.

## Interpret the evidence

Keep the mesh buffers, the packed skin data and the final pixels as three distinct checks. A correct texture digest cannot certify the lighting. A low landmark error cannot certify likeness. A matching front view cannot certify the profile.

For a material-only change, compare the geometry by index, position, normal, colour, UV, skin and extra attributes. For a sculpt change, expect geometry differences on the requested identity and document the new silhouette. Check the rest of the catalogue for unintended changes. Review both the direct study and the composites that borrow its features.
