const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../src/loom.js');

test('central projection grows with height and inverts on the original plane', () => {
  for (const d of [0, .08, .16, .32]) {
    for (const p of [[32, 19], [401, 329], [937, 583]]) {
      const lamp = [322, 174], shadow = L.project(p, lamp, d);
      const restored = L.unproject(shadow, lamp, d);
      assert.ok(Math.hypot(p[0] - restored[0], p[1] - restored[1]) < 1e-9);
      assert.ok(d === 0 || Math.abs(shadow[0] - 322) > Math.abs(p[0] - 322));
    }
  }
  for (const d of [-1, 1, Infinity, NaN]) assert.throws(() => L.project([1, 2], [3, 4], d));
});
test('eight turns loop in both directions', () => {
  assert.deepEqual([-17, -8, -1, 0, 3, 8, 19].map(L.degrees), [7, 0, 7, 0, 3, 0, 3]);
});
for (const [id, plate] of L.plates.entries()) {
  test(plate.title + ' begins loose, accepts every real projection and restores it', () => {
    const p = L.puzzle(id);
    assert.equal(L.solved(p), false);
    for (const [i, piece] of plate.pieces.entries()) {
      const a = p.pieces[i], goal = L.unproject(piece.at, plate.light);
      assert.equal(L.dock(p, i), false);
      L.move(p, i, ...goal, 1 - a.turn);
      assert.equal(L.nearest(p, i).near, true);
      assert.equal(L.dock(p, i), false, 'wrong orientation');
      L.move(p, i, ...goal, -1);
      assert.ok(L.nearest(p, i).gap < 1e-6);
      assert.equal(L.dock(p, i), true);
      L.move(p, i, 7, 2, 5);
      assert.deepEqual(a.xy, goal);
      assert.equal(L.dock(p, i, true), false);
      assert.equal(a.guided, false);
    }
    assert.equal(L.solved(p), true);
    assert.deepEqual(L.readPuzzle(JSON.parse(JSON.stringify(p)), id), p);
  });
  test(plate.title + ' keeps every orientation reachable from the keyboard', () => {
    const p = L.puzzle(id);
    for (const [i, a] of p.pieces.entries()) {
      for (let r = 0; r < 8; r++) {
        L.move(p, i, 1e6, -1e5, 1);
        assert.ok(a.xy[0] < L.W && a.xy[1] > 0);
        assert.equal(L.nearest(p, i).ready, false);
      }
      L.dock(p, i, true);
      assert.equal(a.guided, true);
    }
  });
}
test('puzzle saves cannot carry partial or incompatible records', () => {
  const p = L.puzzle(0);
  L.dock(p, 0, true);
  for (const bad of [null, {}, { ...p, id:1 }, { ...p, pieces:[] }, { ...p, pieces:[{}, {}, {}] }]) {
    assert.deepEqual(L.readPuzzle(bad, 0), L.puzzle(0));
  }
  assert.equal(L.readPuzzle(p, 0).pieces[0].guided, true);
});
test('fourfold symmetry counts quarter-turns on the comet, not the moon', () => {
  const p = L.puzzle(5);
  for (const i of [3, 4]) {
    L.move(p, i, ...L.unproject(L.plates[5].pieces[i].at, L.plates[5].light), 2 - p.pieces[i].turn);
    assert.equal(L.dock(p, i), i === 3);
  }
});
test('inert recipes round-trip with empty and full casts; adding enforces the limit', () => {
  const s = L.studio(2);
  s.actors = [];
  assert.deepEqual(L.readStudio(s), s);
  for (let i = 0; i < L.LIMIT; i++) assert.equal(L.add(s, i % 6), true);
  assert.equal(L.add(s, 0), false);
  assert.deepEqual(L.readStudio(s), s);
  const clone = L.readStudio(s);
  clone.actors[1].xy[0] += 3;
  assert.notEqual(clone.actors[1].xy[0], s.actors[1].xy[0]);
});
test('rejects invalid fields, non-finite values, unknown versions and unbounded casts', () => {
  const s = L.studio(0);
  for (const bad of [null, [], 12, '1', {}, { ...s, light:[0, -1] }, { ...s, sky:6 },
    { ...s, actors:new Array(L.LIMIT + 1).fill(L.figure(1)) }, { ...s, schema:'future' }]) {
    assert.equal(L.readStudio(bad), null);
  }
  for (const [key, value] of Object.entries({ id:-1, xy:[23], turn:1.5, scale:Infinity, flip:1, ink:4, depth:.8 })) {
    assert.equal(L.readStudio({ ...s, actors:[{ ...s.actors[0], [key]:value }] }), null);
  }
  assert.deepEqual(L.readStudio({ ...s, html:'<custom>', actors:[{...s.actors[0], src:'untrusted'}] }), s);
});
test('undo stores immutable snapshots, drops no-ops and discards branched futures', () => {
  const history = L.history(2);
  let current = { a:[1] };
  history.push(current, { a:[1] });
  assert.equal(history.back, false);
  for (let k = 2; k <= 4; k++) {
    const after = { a:[k] }; history.push(current, after); current.a[0] = -1; current = after;
  }
  current = history.undo(current); assert.deepEqual(current, { a:[3] });
  current = history.undo(current); assert.deepEqual(current, { a:[2] });
  assert.equal(history.back, false);
  current = history.redo(current); assert.deepEqual(current, { a:[3] });
  history.push(current, { a:[9] });
  assert.equal(history.forward, false);
});
