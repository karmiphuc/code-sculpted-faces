# Portrait checkpoints

## 1 · Separate the head from its original renderer

The source is the [portrait studio at d688301](https://github.com/karmiphuc/code-sculpted-armies/tree/d688301c5d0ca4cd9478e7f9a0a061ec8cf4b3f7/studio). We retained its MIT license and took a copy of the portrait code. Nothing in this repository resolves files from that checkout.

The original renderer supplied both the sitter seed and some of the appearance parameters. The standalone catalogue stores the effective inputs per portrait. The cutter builds a neck, a registered skull, lids, mouth, ear shells, hair and optional binding. It preserves the packed joint weights and the studio's centimetre coordinate system. Five camera envelopes preserve the shadow density on the skin. Removing the other geometry from the original scene without compensating for that envelope made shadows visibly different.

**Reference tests.** We captured the reference before the split. Each space-delimited row of [reference.txt](../tests/reference.txt) contains the ID, vertex count, triangle count and geometry signature in full colour, then the same three values in clay, then the detailed and base procedural texture digests. The geometry signature hashes the concatenated lowercase SHA-256 digests of the raw index, position, normal, colour, UV, skin and extra buffers in that order. An unused all-zero expansion attribute was omitted. The texture digests cover all four uploaded channels, including derivatives.

The public tests cover all 80 identities, 160 geometries and 160 procedural textures. An additional local comparison checked all 80 registered skin finishes. All the retained mesh buffers and texture bytes matched their corresponding source. No private material, source images or generated meshes are required for the public tests.

**Render comparison.** Chrome 159 on Apple silicon, 458 × 530 pixels, same lens and light. Each identity was photographed frontally, at a turn, in profile under a reversed key light, with the earlier skin and in clay. The comparison decoded RGBA before counting differences.

| Finish | Views | Pixel-identical views | Changed RGB pixels | Largest channel change | Changed alpha |
| --- | ---: | ---: | ---: | ---: | ---: |
| Procedural | 400 | 321 | 88 of 97,096,000 | 2/255 | 0 |
| Registered, optional | 400 | 322 | 89 of 97,096,000 | 2/255 | 0 |

These are observations for one machine and renderer. WebGL shader precision, antialiasing and shadow sampling can differ between devices. The reproducible tests compare the input buffers, not screenshots across GPUs.

**Registration.** The synthetic transfer test probes 1,512 lid points, 378 mouth-seam points and 756 lip-border points across 54 composites. The largest coordinate round-trip errors were 0.00164, 0.00324 and 0.00406 mm respectively. These measure the numerical mapping between two sets of landmarks. They do not measure anatomical accuracy against a person.

## 2 · Add a recipe without editing the originals

`composeFace` registers each new recipe in a weak map. Only the caller retains the recipe. A JSON round trip through the same library version produced the same vertex and skin bytes. Swapping only the eye donor changed the geometry. The catalogue stayed at 80 entries and the original donor measurements were unchanged.

A separate development sweep built 156 combinations across all 26 direct studies with neutral and braced expressions, widths from −5% to +5% and both ends of the age range. We checked finite positions and texture coordinates. This is a numerical test. New mixtures still deserve a visual review in profile and in clay.

## 3 · Build the offline studio

The first layout let the width of 80 thumbnails set the size of the camera. The corrected grid sizes the scene to the viewport. Checking vertex extents then exposed clipped hair on phones and three long beards below the frame. The camera now reserves space for a turned skull, lowers the framing for long beards and brings the eye line back to the centre as the viewer zooms.

* [Projection tests](../tests/framing.mjs) cover 80 heads × five angles × four frames, including the PNG export. Shoulders may intentionally extend beyond the frame.
* [Browser tests](../tests/browser.mjs) exercise both finishes with networking disabled. The full sweep checks 80 distinct renders at phone width, the selected thumbnail, head coverage and the top and side margins. Ten layouts span 320 × 568 to 1440 × 900. Touch tests use Chrome device emulation.
* The comparison's base canvas matched an independently rendered base image. The detailed pass retained the silhouette and mesh object. PNG export produced a 1440 × 1800 image and restored the live view.
* Search, keyboard selection, lighting, pinch, rotation, the divider and the editor were exercised. The tests include an Enter key that used to activate the previous control after closing search.
* Opening an original in the editor retains its actual donor row. That includes the narrowest jaw at −7%. Recipes round-trip through JSON and the URL fragment. The original catalogue stays unchanged.
* Regenerating all three documentation illustrations from the procedural source produced the same files locally. The viewer uses the small contact sheet only for navigation.
