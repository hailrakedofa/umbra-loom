# Umbra Loom

A pocket shadow theatre. Bring a lantern koi to life, then take the whole cast into a print studio.

![A red-tailed koi at sunset, a crane above a jade forest and a star-covered whale over cloud banks, rendered by Umbra Loom](docs/plates.webp)

## Play in under a minute

1. [Download the source ZIP](https://github.com/hailrakedofa/umbra-loom/archive/refs/heads/main.zip) and **extract it**.
2. Open **`index.html`** in a modern browser. Keep the `src` folder next to it.
3. Drag the red tail toward the fish. The **dark shadow** should fit the dashed outline. Let go when the outline lights up. Or choose **Watch a move** for a rehearsal.

No install, server, sign-in or network needed to play. The first two plates only ask for placement. Later ones add 45° turns. Finish the last piece and the print starts moving.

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

## Build and verification

Playing needs no build. To make a **single portable HTML** or run the engine tests, use Node.js 20 or later:

```sh
node tools/pack.cjs
node --test tests/loom.test.cjs
```

Open `dist/Umbra-Loom.html` or copy just that file to a different machine.

[The optional browser suite](tests/browser.cjs) runs without a web server. Install its test tools once, then run:

```sh
npm install --no-save --package-lock=false playwright
npx playwright install chromium
node tools/pack.cjs
node tests/browser.cjs
```

You can set `CHROME_PATH` to a compatible Chromium binary instead of downloading one. The suite opens the normal and standalone files with networking disabled. It replays every plate, checks desktop drags and emulated touch, exercises keyboard and undo, and tests PNG export, JSON round-trips and storage denial. Touch emulation is not a physical-device test.
