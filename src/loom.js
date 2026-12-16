/* Browser and Node share the same deterministic rules. No DOM or clock here. */
(function (root, make) {
  if (typeof module === 'object') module.exports = make(require('./plates.js'));
  else root.Loom = make(root.Plates);
})(globalThis, plates => {
  'use strict';
  const W = 960, H = 600, DEPTH = .16, LIMIT = 12;
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
  const degrees = n => ((n % 8) + 8) % 8;
  const angle = turns => turns * Math.PI / 4;
  const point = (x, y, margin = 20) => [clamp(x, margin, W - margin), clamp(y, margin, H - margin)];
  const copy = value => JSON.parse(JSON.stringify(value));
  const inRange = (n, a, b) => Number.isFinite(n) && n >= a && n <= b;
  const integer = (n, a, b) => Number.isInteger(n) && inRange(n, a, b);
  const pair = p => Array.isArray(p) && p.length === 2 && inRange(p[0], 0, W) && inRange(p[1], 0, H);
  const plateIndex = index => integer(index, 0, plates.length - 1);

  // Lamp at z=1, screen at z=0. A point on the glass lies d units above the screen.
  function project([x, y], [lx, ly], d = DEPTH) {
    if (!inRange(d, 0, .75)) throw new RangeError('Glass must stay below the lamp.');
    return [lx + (x - lx) / (1 - d), ly + (y - ly) / (1 - d)];
  }
  function unproject([x, y], [lx, ly], d = DEPTH) {
    return [x + d * (lx - x), y + d * (ly - y)];
  }
  function constrain(piece, x, y, turn) {
    // Keep handles inside the frame, even when the user rotates along the edge.
    const c = Math.abs(Math.cos(angle(turn))), s = Math.abs(Math.sin(angle(turn)));
    const [w, h] = piece.size, k = (1 - DEPTH) * .46;
    const mx = (c * w + s * h) * k + 8, my = (s * w + c * h) * k + 8;
    return [clamp(x, mx, W - mx), clamp(y, my, H - my)];
  }
  function puzzle(id) {
    return { id, pieces: plates[id].pieces.map(piece => {
      const [x, y, raw] = piece.from, turn = degrees(raw);
      return { xy: constrain(piece, x, y, turn), turn, fixed: false, guided: false };
    }) };
  }
  function readPuzzle(obj, id) {
    const clean = puzzle(id), plate = plates[id];
    if (!obj || obj.id !== id || !Array.isArray(obj.pieces) ||
        clean.pieces.length !== obj.pieces.length) return clean;
    for (const [i, raw] of obj.pieces.entries()) {
      const piece = plate.pieces[i];
      if (!raw || !pair(raw.xy) || !integer(raw.turn, 0, 7) || typeof raw.fixed !== 'boolean' ||
          typeof raw.guided !== 'boolean') return puzzle(id);
      clean.pieces[i] = raw.fixed ?
        { xy: unproject(piece.at, plate.light), turn: 0, fixed: true, guided: raw.guided } :
        { xy: constrain(piece, ...raw.xy, raw.turn), turn: raw.turn, fixed: false, guided: false };
    }
    return clean;
  }
  const solved = p => p.pieces.every(a => a.fixed);
  function nearest(p, i) {
    const { light, pieces } = plates[p.id], piece = pieces[i], state = p.pieces[i];
    const cast = project(state.xy, light), at = piece.at;
    const gap = Math.hypot(cast[0] - at[0], cast[1] - at[1]);
    const near = gap <= clamp(Math.min(...piece.size) * .31, 30, 48);
    const step = piece.name === 'Comet' ? 2 : 8;
    const rem = state.turn % step;
    const correction = rem > step / 2 ? step - rem : -rem;
    return { cast, gap, near, correction, ready: near && correction === 0 };
  }
  function move(p, i, x, y, delta = 0) {
    const a = p.pieces[i];
    if (!a || a.fixed || !Number.isFinite(x) || !Number.isFinite(y) || !Number.isInteger(delta)) return;
    a.turn = degrees(a.turn + delta);
    a.xy = constrain(plates[p.id].pieces[i], x, y, a.turn);
  }
  function dock(p, i, guide = false) {
    const a = p.pieces[i], plate = plates[p.id];
    if (!a || a.fixed || (!guide && !nearest(p, i).ready)) return false;
    a.xy = unproject(plate.pieces[i].at, plate.light);
    a.turn = 0; a.fixed = true; a.guided = guide;
    return true;
  }

  // Studio recipes are inert values, never serialized paths, HTML or executable state.
  const figure = (id, xy = [480, 270], scale = .8) =>
    ({ id, xy, scale, turn: 0, ink: 0, flip: false, depth: .09 });
  function studio(id = 0) {
    return { schema: 'umbra-loom/1', sky: id, light: [...plates[id].light],
      actors: [figure(id, [480, 263], 1)] };
  }
  function add(scene, id) {
    if (!plateIndex(id) || scene.actors.length >= LIMIT) return false;
    const n = scene.actors.length;
    const xy = [[480, 270], [680, 169], [254, 343], [351, 138], [697, 391]][n % 5];
    scene.actors.push(figure(id, [...xy], n === 0 ? .9 : .5));
    return true;
  }
  function readStudio(obj) {
    if (!obj || obj.schema !== 'umbra-loom/1' || !plateIndex(obj.sky) || !pair(obj.light) ||
        !Array.isArray(obj.actors) || obj.actors.length > LIMIT) return null;
    const actors = [];
    for (const a of obj.actors) {
      if (!a || !plateIndex(a.id) || !pair(a.xy) || !inRange(a.scale, .2, 1.8) ||
          !integer(a.turn, 0, 7) || !integer(a.ink, 0, 3) || typeof a.flip !== 'boolean' ||
          !inRange(a.depth, 0, .32)) return null;
      actors.push({ id:a.id, xy:[...a.xy], scale:a.scale, turn:a.turn, ink:a.ink, flip:a.flip, depth:a.depth });
    }
    return { schema: 'umbra-loom/1', sky: obj.sky, light: [...obj.light], actors };
  }
  function history(limit = 60) {
    const previous = []; let next = [];
    const step = (from, to, state) => {
      if (from.length === 0) return state;
      to.push(copy(state));
      return from.pop();
    };
    return {
      push(before, after) {
        if (JSON.stringify(before) === JSON.stringify(after)) return;
        previous.push(copy(before));
        if (previous.length > limit) previous.shift();
        next = [];
      },
      undo(state) { return step(previous, next, state); },
      redo(state) { return step(next, previous, state); },
      get back() { return previous.length > 0; },
      get forward() { return next.length > 0; }
    };
  }
  return { W, H, DEPTH, LIMIT, plates, point, clamp, copy, degrees, angle, project, unproject,
    constrain, puzzle, readPuzzle, solved, nearest, move, dock, figure, studio, add, readStudio, history };
});
