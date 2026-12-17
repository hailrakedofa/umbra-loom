# Umbra Loom

A pocket shadow theatre. Bring a lantern koi to life, then take the whole cast into a print studio.

**[Open Umbra-Loom.html on GitHub](dist/Umbra-Loom.html)** → **Download raw file** (↓) → open the saved HTML in your browser.

One file contains all six puzzles and the studio. Play offline without a ZIP, installer or server.

![A red-tailed koi at sunset, a crane above a jade forest and a star-covered whale over cloud banks, rendered by Umbra Loom](docs/plates.webp)

## Play in under a minute

Drag the red tail toward the fish. Fit its **dark shadow** into the dashed outline and release when the outline lights up. Choose **Watch a move** for a rehearsal. The first two plates only ask for placement. Later ones add 45° turns. Finish the last piece and the print starts moving.

Seeing code instead of the theatre? The GitHub viewer and **Raw** show the source. Use **Download raw file**, then double-click the saved `.html` file. If you already have a source checkout, `index.html` still works with the `src` folder beside it.

## Two ways to play

**Theatre.** Six illustrated puzzles, 25 pieces, no timer or locked levels. Choose any plate from the collection. For a drag-free move, select a glass piece and tap its dotted shape. If the angle is off, use the turn buttons. **Hint** shows where the glass belongs and offers an optional assisted placement.

**Print studio.** Mix up to twelve figures from any plate. Choose the light, move the sun and try raising **Lift**: the same cutout casts a larger, longer shadow. Drag any figure, or select its layer and tap empty space. Flip, rotate, recolor and reorder figures. The layer picker also reaches objects hidden behind others.

* **Export PNG** saves a 2880 × 1800 print without handles or guides.
* The **disk** saves an editable JSON scene. The **folder** opens it. Undo restores your previous composition.
* Each plate and the studio have separate undo histories. Progress and your current print stay in your browser where local storage is available. Undo history lasts for this session. Local file storage varies between browsers; save a JSON copy before moving the app.

### Keyboard

| Key | Action |
| --- | --- |
| 1–5 | Choose an available puzzle piece |
| Arrow keys | Move the selection; hold Shift for a larger step |
| R / Shift+R | Rotate right / left |
| H | Show or hide a hint |
| Ctrl+Z / Ctrl+Shift+Z | Undo / redo (⌘ on Mac) |
| Delete | Remove the selected studio figure |
| Esc / ? | Cancel a gesture or preview / open help |

Sound starts off. Turn on the speaker to hear the little synthesized bells. The pause control freezes ambient motion, and the initial setting honors reduced motion.

## Behind the screen

The lamp sits at height 1 and the screen at 0. For a point `p` on glass lifted by `d` and a lamp at `l`, the projected point is `l + (p − l) / (1 − d)`. The puzzle uses the inverse to test placements in screen space. No pixel comparison or server is involved.

* [Plates](src/plates.js) contains the original paths, engraving, palette and articulation points.
* [Loom](src/loom.js) holds projection math, snapping, bounded histories and validation of saved scenes.
* [Paper](src/paper.js) draws seeded landscapes and paper grain. [Theatre](src/theatre.js) projects the figures, articulates the cutouts and renders prints.
* [App](src/app.js) connects input, the rehearsal, optional Web Audio, local storage and file export.

## Check a portable copy

Open **Help** and scroll to the end for the version and build ID. That short ID identifies the bundled sources. To check that your file exactly matches a particular revision, compare its full SHA-256 with [the checksum from the same revision](dist/Umbra-Loom.sha256). Only the HTML is needed to play.

- Windows PowerShell: `(Get-FileHash .\Umbra-Loom.html -Algorithm SHA256).Hash`
- macOS: `shasum -a 256 Umbra-Loom.html`
- Linux: `sha256sum Umbra-Loom.html`

Run the command in the download folder. Ignore differences in letter case. Before moving or replacing the file, save a JSON copy of any print you want to keep. Browser storage does not travel with the file.

## Build and verification

For contributors, use Node.js 20 or later. Edit `index.html` and `src/`, not the generated files. [The packer](tools/pack.cjs) inlines the same styles and scripts in document order. It normalizes source line endings and embeds no timestamps.

```sh
node tools/pack.cjs
npm test
```

Commit `dist/Umbra-Loom.html` and `dist/Umbra-Loom.sha256` with the source change. `npm test` starts with `node tools/pack.cjs --check`, a read-only check that fails if either file is missing or stale.

[The optional browser suite](tests/browser.cjs) needs Playwright and Chromium. Install the test tools once, then run:

```sh
npm install --no-save --package-lock=false playwright
npx playwright install chromium
node tests/browser.cjs
```

Set `CHROME_PATH` to a compatible Chromium binary to skip the browser download. To test a copy saved from GitHub, pass its path to `node tests/browser.cjs` as the first argument. The suite compares its bytes to the tracked build, then tests it alone in a temporary folder with networking disabled. It also tests the source entry point. Checks cover all six plates, desktop drags, emulated touch, keyboard controls, undo, PNG export, JSON round-trips and blocked storage. Touch emulation is not a physical-device test.
