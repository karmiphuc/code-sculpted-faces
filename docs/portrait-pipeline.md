# What makes the face hold together on a turn?

![Three close views of the same face in clay, base skin and detailed skin](detail.webp)

Look at the upper eyelid on the left of the image. The ridge already exists in clay. In the centre its edge is soft. On the right a darker fold follows it, down to the corner. If that fold ran straight through the eye, adding more texture would make the mistake easier to see.

The portrait is built in three passes. Each one has its own useful test.

## 1. Separate identity from colour

The project starts with [26 sets of measurements](../src/fit/readings.mjs) digitised from generated front and side studies of fictional adults. A front view tells us how far the corners of an eye sit from the centre line. A profile tells us how far the cornea projects and where the brow turns over it. The two views have their own origins and scales.

[Skull sections](../src/fit/section.mjs) convert both views to centimetres. Between adjacent samples a cubic curve interpolates a width or depth. Where consecutive slopes have opposite signs, the tangent is zero. This keeps a turning point in the cheek or jaw from growing an extra bulge between measurements.

The other 54 sitters have [casting rows](../src/fit/casting.mjs). Take Archer III as an example. Its skull comes from Handgunner I, its eye openings from Machine gunner I and its nose from Archer I. The [fitter](../src/fit/variants.mjs) recovers the eye spacing in physical units, checks the available temple width and fits each corner again. It does the same kind of work for the nose, dental arch and chin. The groom has its own inputs. Turn off the hair in **Clay** to judge whether the sitter still reads as an individual.

**Test the silhouette.** Look at the profile before deciding that a nose needs more contrast. Inspect the bridge against the forehead, the underside of the tip against the lip, then the chin against the throat. A pigment adjustment cannot move any of those boundaries.

## 2. Make the surfaces meet

[The head cutter](../src/sculpt/head.mjs) builds rows around the skull. The eye opening has dedicated columns, with extra rows near the lid margins. [Each lid](../src/sculpt/life.mjs) interpolates seven interior readings between its two corners. The visible eye surface uses the same aperture. This matters at grazing angles where a detached eyeball would show through the upper lid.

The mouth also has two edges. A single dark line can look like a closed mouth head-on and disappear on a turn. [The mouth surface](../src/sculpt/mouth.mjs) gives the upper and lower lip their own profiles. [The midface](../src/sculpt/midface.mjs) connects the nose and cheek above them. Hair guides and short fibres attach to the corresponding scalp or jaw.

There are two scales of occlusion. [The mesh builder](../src/sculpt/pen.mjs) estimates broad shelter with a coarse grid of cells. At portrait distance those cells are too large to describe the shadow below a chin. [The contact pass](../src/sculpt/contact.mjs) estimates how much of the jaw the nearby throat sees, and vice versa, using small surface patches. The original lighting volumes are constants. They emit no additional meshes.

**Test the joins.** Rotate past three quarters, reverse the key light and repeat. The far eyelid should clear the bridge. Watch for daylight at the nostril rim, the mouth seam, a sideburn root or the underside of the jaw.

## 3. Put each detail back on its feature

A skin chart has 704 columns and 790 rows. The first 594 rows describe the face in angular and vertical coordinates. The last 196 rows carry the ear and neck charts. Two signed fields, stored around byte value 128, describe local contrast and pigment. [The texture packer](../src/skin.mjs) adds horizontal and vertical differences for the GPU. A four-channel upload occupies 2,224,640 bytes before mipmaps.

The public path starts with [seeded grain](../src/fit/grain.mjs) and shapes [creases and pigment](../src/fit/complexion.mjs) with the sitter's own landmarks. The same recipe produces a repeatable surface. When the optional registered maps are present, [the transfer code](../src/fit/transfer.mjs) also maps high-contrast features between source and recipient.

For an eyelid the address is local. Find the horizontal fraction between the recipient's corners. At that fraction evaluate its roof and floor. Measure where the point sits relative to those two arcs and reconstruct it between the source arcs. Above the eye, use the brow as a second boundary. At a lip, use the mouth seam and the lip border. A covered upper lip needs a clean donor, or a second ghost moustache appears under the actual hairs.

The mapping happens before the two gradient channels are computed. The derivative of a warped height field depends on the warp. Copying the donor's slope directly would carry its old feature spacing into the new face.

**Test the registration.** [The transfer test](../tests/transfer.mjs) sends known lid and lip coordinates through the map and measures their distance from the intended source features. At the 95th percentile the lid error was 0.00116 mm. Reusing the same texture address gave 5.39336 mm. This is a test of coordinate conversion on these inputs. It cannot tell us whether an expression feels alive.

## 4. Compare like with like

The [offline viewer](../web/main.mjs) renders the base pass, copies it to a second canvas and swaps the relief texture on the existing mesh. The detailed pass uses the same lens, light direction, geometry and framing. Moving the divider then clips one canvas, without rebuilding the head.

**Clay** has a different purpose. It removes hair and the shirt, uses neutral pigments and changes the light. Compare the two coloured views to isolate the skin change. Use clay to diagnose shape.

The [checkpoint record](checkpoints.md) separates buffer equality, numerical registration and on-screen comparisons. For the original investigation into a misplaced nose, see [His nose was on his cheek](https://github.com/karmiphuc/code-sculpted-armies/blob/d688301c5d0ca4cd9478e7f9a0a061ec8cf4b3f7/docs/devblog/2026-12-31-his-nose-was-on-his-cheek.md).
