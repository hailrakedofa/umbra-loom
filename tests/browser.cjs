// Optional real-browser regression run. No application test hooks or app server.
const assert = require('node:assert/strict');
const { copyFile, mkdtemp, readFile, rmdir, unlink } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const { resolve } = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');
const L = require('../src/loom.js');
const src = pathToFileURL(resolve(__dirname, '../index.html')).href;
const artifact = resolve(__dirname, '../dist/Umbra-Loom.html');
let packed;
let checks = 0;
function yes(value, label) {
  assert.ok(value, label);
  checks++;
}
function equal(a, b, label) {
  assert.deepEqual(a, b, label);
  checks++;
}

async function fresh(browser, width, height, entry = src, storage = true) {
  const page = await browser.newPage({
    viewport: { width, height },
    isMobile: width < 600,
    hasTouch: width < 600,
    reducedMotion: 'reduce',
    acceptDownloads: true,
    offline: true,
  });
  const errors = [],
    external = [];
  page.setDefaultTimeout(5000);
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('request', (r) => {
    if (/^https?:/.test(r.url()) || (entry === packed && r.url().startsWith('file:') && r.url() !== entry))
      external.push(r.url());
  });
  page.on('websocket', (socket) => external.push(socket.url()));
  if (!storage)
    await page.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', {
        get() {
          throw new Error('Storage blocked');
        },
      });
    });
  await page.goto(entry);
  await page.waitForSelector('#pieces button');
  equal(await page.locator('#gallery button').count(), 6, 'complete album');
  equal(
    await page.locator('#motion').getAttribute('aria-label'),
    'Play animation',
    'respects reduced motion'
  );
  yes(
    await page.evaluate(() => document.body.scrollWidth <= innerWidth),
    'no horizontal overflow at ' + width
  );
  return {
    page,
    finish: async () => {
      equal(external, [], 'no network requests or standalone sidecar files');
      equal(errors, [], 'no script errors');
      await page.close();
    },
  };
}
async function coordinates(page) {
  const stage = page.locator('#screen');
  await stage.scrollIntoViewIfNeeded();
  const box = await stage.boundingBox();
  return ([x, y]) => [box.x + (x * box.width) / L.W, box.y + (y * box.height) / L.H];
}
async function drag(page, from, to, abort = false) {
  const px = await coordinates(page);
  await page.mouse.move(...px(from));
  await page.mouse.down();
  await page.mouse.move(...px(to), { steps: 5 });
  if (abort) await page.keyboard.press('Escape');
  await page.mouse.up();
}
async function play(browser, width, height, entry) {
  const { page: p, finish } = await fresh(browser, width, height, entry);
  const touch = width < 600;
  if (touch && entry === packed) {
    await p.tap('#help');
    const build = p.locator('#portable-build');
    await build.scrollIntoViewIfNeeded();
    yes(await build.isVisible(), 'build label reachable on a small screen');
    yes(await p.locator('#manual').evaluate((d) => d.scrollWidth <= d.clientWidth), 'Help fits on mobile');
    await p.tap('#close');
    yes(!(await p.isVisible('#manual')), 'return from Help on mobile');
  }
  for (const [id, board] of L.plates.entries()) {
    const thumb = p.locator('#gallery button').nth(id);
    if (touch) await thumb.tap();
    else await thumb.click();
    equal(await p.textContent('#name'), board.title, 'plate selection');
    for (const [i, piece] of board.pieces.entries()) {
      const item = p.locator('#pieces button').nth(i);
      if (touch) await item.tap();
      else await item.click();
      equal(await p.textContent('#selected'), piece.name, 'piece selection');
      const [x, y, turn] = piece.from;
      for (let k = 0; k < Math.abs(turn); k++) {
        const control = turn > 0 ? '#turnleft' : '#rotate';
        if (touch) await p.tap(control);
        else await p.click(control);
      }
      if (touch) {
        const coords = await coordinates(p);
        await p.touchscreen.tap(...coords(piece.at));
      } else await drag(p, [x, y], L.unproject(piece.at, board.light));
      if (i === board.pieces.length - 1) {
        yes(await p.isVisible('#solved'), 'completed ' + board.title);
        equal(await p.textContent('#done-label'), 'Plate complete', 'no hints used');
      } else
        equal(await p.textContent('#count'), i + 1 + ' / ' + board.pieces.length, 'placed ' + piece.name);
    }
  }
  equal(await p.textContent('#collection-count'), '6 of 6 complete', 'full collection');
  await p.reload();
  await p.waitForSelector('#solved');
  equal(await p.textContent('#collection-count'), '6 of 6 complete', 'survives a reload');
  await p.click('#advance');
  yes(await p.isVisible('#editing'), 'all solved opens the studio');
  await finish();
  console.log('Passed all 25 pieces at ' + width + ' px (' + (touch ? 'touch' : 'drag') + ').');
}
async function download(p, selector) {
  const [file] = await Promise.all([p.waitForEvent('download'), p.click(selector)]);
  yes((await file.failure()) === null, 'download completes');
  const data = await readFile(await file.path());
  return { name: file.suggestedFilename(), data };
}
async function png(p, selector) {
  const { name, data } = await download(p, selector);
  yes(name.endsWith('.png'), 'PNG extension');
  equal(data.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', 'PNG signature');
  equal([data.readUInt32BE(16), data.readUInt32BE(20)], [2880, 1800], '3x print');
  yes(data.length > 100000, 'textured export, not a blank image');
}
async function interactions(browser, entry) {
  const { page: p, finish } = await fresh(browser, 1280, 800, entry);
  const key = (s) => p.keyboard.press(s);
  await p.click('#help');
  yes(await p.isVisible('#manual'), 'help opens');
  if (entry === packed) {
    const build = p.locator('#portable-build');
    yes(await build.isVisible(), 'portable build label in Help');
    yes((await build.textContent()).includes('v' + require('../package.json').version), 'package version');
  }
  await key('Escape');
  yes(!(await p.isVisible('#manual')), 'help closes');
  await p.click('#sound');
  equal(await p.getAttribute('#sound', 'aria-pressed'), 'true', 'sound can turn on');
  await p.click('#sound');
  equal(await p.getAttribute('#sound', 'aria-pressed'), 'false', 'sound can turn off');
  await p.click('#motion');
  equal(await p.getAttribute('#motion', 'aria-label'), 'Pause animation', 'motion enabled');
  await p.click('#motion');
  await p.click('#demo');
  await p.waitForFunction(() => document.querySelector('#demo').textContent === 'Watch a move');
  equal(await p.textContent('#count'), '0 / 3', 'preview never changes progress');
  await p.click('#demo');
  await key('Escape');
  equal(await p.textContent('#demo'), 'Watch a move', 'preview can be cancelled');
  await drag(p, [796, 228], [600, 240], true);
  yes(await p.locator('#undo').isDisabled(), 'cancelled drag does not record a gesture');
  await key('2');
  equal(await p.textContent('#selected'), 'Dorsal fin', 'number shortcut');
  await key('r');
  equal(await p.textContent('#rotation'), '45°', 'rotate key');
  await key('Shift+r');
  equal(await p.textContent('#rotation'), '0°', 'reverse rotate key');
  await key('1');
  await key('Shift+ArrowDown');
  for (let i = 0; i < 6; i++) await key('Shift+ArrowLeft');
  equal(await p.textContent('#count'), '1 / 3', 'arrow keys can place a shadow');
  await key('Control+z');
  equal(await p.textContent('#count'), '0 / 3', 'keyboard undo');
  await key('Control+Shift+z');
  equal(await p.textContent('#count'), '1 / 3', 'keyboard redo');
  await key('h');
  await p.click('#assist');
  await p.click('#hint');
  await p.click('#assist');
  equal(await p.textContent('#done-label'), 'Complete with a guide', 'guided completion');
  await png(p, '#print');
  await p.click('#reset');
  equal(await p.textContent('#count'), '0 / 3', 'plate reset');
  await p.click('#undo');
  yes(await p.isVisible('#solved'), 'undo reset');
  await p.click('#remix');
  equal(await p.locator('#layer option').count(), 2, 'lamp and figure');
  await drag(p, [380, 196], [110, 110]);
  equal(await p.inputValue('#layer'), '-1', 'move lamp');
  await p.locator('#gallery button').nth(4).click();
  equal(await p.inputValue('#layer'), '1', 'add figure');
  await p.click('#flip');
  await p.click('#spin');
  await p.locator('#inks button').nth(3).click();
  await p.locator('#skies button').nth(5).click();
  await p.focus('#scale');
  await key('Home');
  await p.focus('#depth');
  await key('End');
  await p.focus('#screen');
  await key('ArrowLeft');
  const recipe = await download(p, '#save'),
    state = JSON.parse(recipe.data);
  yes(L.readStudio(state), 'valid editable scene');
  equal(state.sky, 5, 'palette');
  yes(Math.abs(state.light[0] - 110) < 3 && Math.abs(state.light[1] - 110) < 3, 'moved light persists');
  equal(
    state.actors[1],
    { id: 4, xy: [673, 169], scale: 0.2, turn: 1, ink: 3, flip: true, depth: 0.32 },
    'layer edits'
  );
  await p.selectOption('#layer', '0');
  await p.click('#front');
  equal(await p.locator('#layer option:checked').textContent(), '02 · Lantern Koi', 'bring to front');
  await p.click('#delete');
  await p.click('#delete');
  equal(await p.locator('#layer option').count(), 1, 'empty cast');
  const put = (buffer) =>
    p.setInputFiles('#file', { name: 'scene.json', mimeType: 'application/json', buffer });
  await put(Buffer.from('{"schema":"other"}'));
  await p.waitForFunction(() => document.querySelector('#note').textContent.includes('Choose an Umbra Loom'));
  equal(await p.locator('#layer option').count(), 1, 'invalid scene rejected without changes');
  await put(recipe.data);
  await p.waitForFunction(() => document.querySelector('#layer').options.length === 3);
  equal(JSON.parse((await download(p, '#save')).data), state, 'editable scene round-trip');
  await png(p, '#export');
  await p.reload();
  await p.waitForSelector('#editing');
  equal(JSON.parse((await download(p, '#save')).data), state, 'studio restored after reload');
  for (let i = 2; i < L.LIMIT; i++)
    await p
      .locator('#gallery button')
      .nth(i % 6)
      .click();
  yes(await p.locator('#gallery button').first().isDisabled(), 'layer limit');
  await p.click('#undo');
  yes(await p.locator('#gallery button').first().isEnabled(), 'undo enables adding');
  await p.click('#theatre');
  yes(await p.isVisible('#solved'), 'studio never overwrites the puzzle');
  await finish();
  console.log('Passed keyboard, rehearsal, undo, studio, persistence and file export.');
}
async function touchAndLight(browser) {
  const { page: p, finish } = await fresh(browser, 390, 844, packed);
  const session = await p.context().newCDPSession(p);
  const coords = await coordinates(p);
  async function touch(type, pair) {
    const [x, y] = pair ? coords(pair) : [0, 0];
    await session.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: pair ? [{ x, y, id: 1, radiusX: 3, radiusY: 3 }] : [],
    });
  }
  const initial = await p.locator('#screen').screenshot();
  await touch('touchStart', [796, 228]);
  await touch('touchMove', [612, 246]);
  await touch('touchCancel');
  equal(await p.textContent('#count'), '0 / 3', 'touch cancellation leaves progress alone');
  yes(initial.equals(await p.locator('#screen').screenshot()), 'cancel restores the same frame');
  await touch('touchStart', [796, 228]);
  await touch('touchMove', [690, 232]);
  await touch('touchMove', [607, 246]);
  await touch('touchEnd');
  equal(await p.textContent('#count'), '1 / 3', 'touch drag docks');
  await p.tap('#studio');
  await touch('touchStart', [380, 196]);
  await touch('touchMove', [167, 134]);
  await touch('touchEnd');
  equal(await p.inputValue('#layer'), '-1', 'lamp receives touch');
  const moved = await p.locator('#screen').screenshot();
  await p.tap('#undo');
  yes(!moved.equals(await p.locator('#screen').screenshot()), 'lighting visibly changes');
  await p.tap('#redo');
  yes(moved.equals(await p.locator('#screen').screenshot()), 'light and grain reproduce exactly');
  await p.tap('#motion');
  const frame = await p.locator('#screen').screenshot();
  await p.evaluate(
    () =>
      new Promise((done) =>
        requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(done)))
      )
  );
  yes(!frame.equals(await p.locator('#screen').screenshot()), 'animation advances');
  await session.detach();
  await finish();
  console.log('Passed touch drag, cancellation, re-lighting and animated rendering.');
}
async function blockedStorage(browser) {
  const { page: p, finish } = await fresh(browser, 768, 1024, packed, false);
  await p.click('#hint');
  await p.click('#assist');
  equal(await p.textContent('#count'), '1 / 3', 'play without storage');
  yes(await p.isVisible('#storage'), 'storage warning');
  await finish();
  console.log('Passed isolated storage fallback.');
}
(async () => {
  // Put only the actual download in a clean directory, away from the source tree.
  const input = process.argv[2] ? resolve(process.argv[2]) : artifact;
  const dir = await mkdtemp(resolve(tmpdir(), 'umbra-loom-'));
  const copy = resolve(dir, 'Umbra Loom (offline).html');
  let browser;
  try {
    await copyFile(input, copy);
    yes((await readFile(copy)).equals(await readFile(artifact)), 'download matches tracked HTML');
    packed = pathToFileURL(copy).href;
    browser = await chromium.launch({
      headless: true,
      executablePath: process.env.CHROME_PATH || undefined,
    });
    await play(browser, 1440, 968, src);
    await play(browser, 390, 844, src);
    await play(browser, 1440, 968, packed);
    await play(browser, 320, 620, packed);
    await touchAndLight(browser);
    await interactions(browser, src);
    await interactions(browser, packed);
    await blockedStorage(browser);
    console.log(checks + ' assertions passed in Chromium ' + browser.version());
  } finally {
    await browser?.close();
    await unlink(copy).catch((e) => { if (e.code !== 'ENOENT') throw e; });
    await rmdir(dir);
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
