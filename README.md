# Code Sculpted Faces

A project by [@karmiphuc](https://github.com/karmiphuc) · [How the faces are built](docs/portrait-pipeline.md) · [Project card](https://raw.githubusercontent.com/karmiphuc/code-sculpted-faces/main/.github/social-preview.jpg)

![Four portraits sculpted and shaded from code. The Falconer, Archer III, Villager II and Samurai.](docs/cover.webp)

**80 human faces in JavaScript and Three.js.** Turn a head in the light, strip it back to clay, compare two skin finishes or compose a new sitter from 26 landmark studies. The viewer builds the portraits on your machine. It needs no model files, external textures, network connection or generation service at runtime.

[Browse all 80 portraits](docs/collection.webp) · [See the verification record](docs/checkpoints.md) · [Original project](https://github.com/karmiphuc/code-sculpted-armies)

## Open the studio

Use Node.js 22 and npm in a checkout of this repository.

```sh
npm ci --ignore-scripts
npm run build
```

Open **Faces.html** in a WebGL 2 browser. The single file works offline and can be moved away from the checkout.

- **All faces** opens a searchable collection. Use the arrows to step through it or press **R** for a random portrait.
- **Drag** to turn, scroll or pinch to zoom, and shift-drag or slide two fingers to pan. The angle controls jump to a front, three-quarter or profile view. **L** reverses the key light.
- **Skin**, **Clay** and **Compare** are on keys **1**, **2** and **3**. In Compare, drag the divider across the eyelid or cheek.
- **Compose** opens the selected face's recipe. Change the skull, eyes, nose, mouth, grooming or skin. **Save JSON** keeps the recipe. **Save PNG** renders a 1440 × 1800 portrait without the interface.

![One sitter in clay, base skin and detailed skin at the same camera angle](docs/detail.webp)

*Squad leader III, from left to right in clay, base skin and detailed skin. The skin pair uses the same mesh, lighting and camera.*

## Use it in your own project

The [API guide](docs/api.md) covers geometry, materials, camera units, recipes and disposal. Inspect the example in Node, then render a review sheet with an installed Chrome.

```sh
node examples/inspect.mjs
npm run proof -- examples/portrait.json
```

The [example recipe](examples/portrait.json) combines a curly cut, a different jaw and separate eye, nose, mouth and skin studies. Open it in **Compose → Open JSON** to change one feature at a time.

The [portrait skill](skills/code-sculpted-faces/SKILL.md) includes a review guide for the eyes, mouth, profile and hairline.

To take the skill to another project, run `npm run skill` from a Git checkout. Copy the folder printed at the end. It contains the guide and a self-contained source kit with the examples, checks and dependency lockfile. The build leaves out generated pages and private maps.

## Check a change

```sh
npm test
npm run format:check
npm run check -- --all
npm run proof -- leader3
```

The first two commands work without a browser. The full viewer test and the proof tool use an installed Google Chrome, or a Chromium executable selected with `CHROME_BIN`. Build the viewer before running the browser tests. The proof command writes a six-view comparison to `out/proofs/leader3.webp`.

## Origin and license

This is an independent extraction from [Code Sculpted Armies](https://github.com/karmiphuc/code-sculpted-armies/tree/d688301c5d0ca4cd9478e7f9a0a061ec8cf4b3f7/studio). The original repository keeps the complete work. This project contains the portrait pipeline, its tests and small rendered illustrations. Optional registered material maps and source plates are excluded.

[MIT](LICENSE) · [Three.js license](THIRD-PARTY-NOTICES.md)
