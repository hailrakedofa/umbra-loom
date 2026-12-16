(() => {
  'use strict';
  const { W, H, plates, copy, point, nearest, unproject, move, dock, solved, degrees } = Loom;
  const $ = (id) => document.getElementById(id);
  const screen = $('screen'),
    storeKey = 'umbra-loom-v1';
  const two = (n) => String(n).padStart(2, '0');
  const icon = (name) => '<svg aria-hidden="true"><use href="#i-' + name + '"/></svg>';
  const press = (button, value) => button.setAttribute('aria-pressed', String(value));
  const toggleIcon = (button, name) => button.querySelector('use').setAttribute('href', '#i-' + name);
  const text = (id, value) => {
    if ($(id).textContent !== value) $(id).textContent = value;
  };
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let saved = {};
  try {
    saved = JSON.parse(localStorage.getItem(storeKey)) || {};
  } catch {
    $('storage').hidden = false;
  }
  const runs = plates.map((_, i) => Loom.readPuzzle(saved.runs?.[i], i));
  const past = plates.map(() => Loom.history()),
    studioPast = Loom.history();
  let scene = Loom.readStudio(saved.scene) || Loom.studio(),
    actor = scene.actors.length - 1;
  let page = Number.isInteger(saved.page) && plates[saved.page] ? saved.page : 0;
  let studio = saved.studio === true,
    selected = firstFree(),
    hint = false,
    aim = -1;
  let sound = saved.sound === true,
    motion = !reducedMotion.matches && saved.motion !== false;
  let drag = null,
    lesson = null,
    flash = null,
    range = null,
    audio = null,
    noteTimer;
  let dirty = true,
    time = 0,
    last = 0;
  const puzzle = () => runs[page];
  const state = () => (studio ? scene : puzzle());
  const history = () => (studio ? studioPast : past[page]);
  const skyNames = plates.map((p) => p.sky);
  const messages = [
    'Match the three shadows to give the koi its fins and tail.',
    'Set the sails, raise the pennant and float the ship.',
    'Turn the pieces to fit the hare beneath the moon.',
    'Turn the long feathers and send the crane into the wind.',
    'Match the four wings and the curve of the antennae.',
    'Find the right turns for a whale sailing among the stars.',
  ];
  const after = [
    'A flick of the tail. A new current in the evening light.',
    'The tide is in. The little paper fleet is under sail.',
    'A hare keeps watch over the last flowers of twilight.',
    'A quiet pair of wings rides the bright edge of the cloud.',
    'At dusk, the lanterns open and the moth unfolds its wings.',
    'The sky becomes an ocean. Its last traveler is awake.',
  ];
  function save() {
    try {
      localStorage.setItem(storeKey, JSON.stringify({ runs, scene, page, studio, motion, sound }));
      $('storage').hidden = true;
    } catch {
      $('storage').hidden = false;
    }
  }
  function firstFree() {
    return runs[page].pieces.findIndex((a) => !a.fixed);
  }
  function announce(message) {
    text('live', message);
  }
  function notice(message, duration = 2100) {
    clearTimeout(noteTimer);
    $('note').hidden = !message;
    text('note', message);
    if (message) {
      announce(message);
      if (duration)
        noteTimer = setTimeout(() => {
          $('note').hidden = true;
        }, duration);
    }
  }

  // No sound at boot. Synthesize a short bell only after an explicit gesture.
  function chime(step = 0, finish = false) {
    if (!sound) return;
    try {
      audio ||= new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state === 'suspended') audio.resume().catch(() => {});
      const notes = finish ? [0, 4, 7, 12, 16] : [[0, 3, 5, 7, 10, 12][step % 6]];
      notes.forEach((note, i) => {
        const at = audio.currentTime + i * 0.087,
          freq = 293.665 * 2 ** (note / 12);
        for (const factor of [1, 2.007]) {
          const osc = audio.createOscillator(),
            gain = audio.createGain();
          osc.frequency.value = freq * factor;
          gain.gain.setValueAtTime(0.00001, at);
          gain.gain.exponentialRampToValueAtTime(factor === 1 ? 0.09 : 0.022, at + 0.012);
          gain.gain.exponentialRampToValueAtTime(0.00001, at + 1.1);
          osc.connect(gain);
          gain.connect(audio.destination);
          osc.start(at);
          osc.stop(at + 1.14);
        }
      });
    } catch {
      sound = false;
      notice('Audio is unavailable. The theatre still works.');
    }
  }
  function button(parent, label, markup, action) {
    const b = document.createElement('button');
    b.title = label;
    b.setAttribute('aria-label', label);
    if (markup) b.innerHTML = markup;
    b.addEventListener('click', action);
    parent.appendChild(b);
    return b;
  }
  const gallery = plates.map((plate, i) => {
    const b = button(
      $('gallery'),
      plate.title,
      '<span class="thumb"><canvas width="432" height="270"></canvas><span></span></span>' +
        '<span class="caption"><i>' +
        two(i + 1) +
        '</i> ' +
        plate.title +
        '</span>',
      () => (studio ? add(i) : switchPlate(i))
    );
    Theatre.miniature(b.querySelector('canvas'), i);
    return b;
  });
  const skies = plates.map((plate, i) => {
    const b = button($('skies'), plate.sky, null, () =>
      change(() => {
        scene.sky = i;
      })
    );
    b.style.background =
      'linear-gradient(160deg,' + plate.colors[0] + ',' + plate.colors[1] + ' 60%,' + plate.colors[2] + ')';
    return b;
  });
  const inks = Theatre.inks.map((colors, i) => {
    const b = button($('inks'), ['Indigo', 'Madder', 'Ochre', 'Jade'][i], null, () =>
      change(() => {
        scene.actors[actor].ink = i;
      })
    );
    b.style.background = 'linear-gradient(160deg,' + colors[0] + ',' + colors[1] + ')';
    return b;
  });
  function updateGallery() {
    const total = runs.filter(solved).length;
    text('collection', studio ? 'Add a figure' : 'The collection');
    text(
      'collection-count',
      studio
        ? scene.actors.length + ' / ' + Loom.LIMIT + ' layers'
        : total + ' of ' + plates.length + ' complete'
    );
    gallery.forEach((b, i) => {
      const done = solved(runs[i]);
      b.querySelector('.thumb span').innerHTML = studio ? icon('add') : done ? icon('check') : '';
      b.disabled = studio && scene.actors.length >= Loom.LIMIT;
      if (studio) b.removeAttribute('aria-pressed');
      else press(b, i === page);
      const label =
        (studio ? 'Add ' : '') + two(i + 1) + ' ' + plates[i].title + (!studio && done ? ' · complete' : '');
      b.title = label;
      b.setAttribute('aria-label', label);
    });
  }
  function updatePieces() {
    const p = puzzle(),
      pieces = plates[page].pieces,
      row = $('pieces');
    if (row.dataset.plate !== String(page)) {
      row.dataset.plate = page;
      row.replaceChildren();
      pieces.forEach((piece, i) =>
        button(row, piece.name, '<canvas width="184" height="133"></canvas>' + icon('check'), () => choose(i))
      );
    }
    pieces.forEach((piece, i) => {
      const b = row.children[i],
        fixed = p.pieces[i].fixed;
      if (b.dataset.fixed !== String(fixed)) {
        b.dataset.fixed = String(fixed);
        b.disabled = fixed;
        b.querySelector('svg').style.display = fixed ? 'block' : 'none';
        Theatre.miniature(b.querySelector('canvas'), page, piece, fixed);
      }
      press(b, selected === i);
      const label = i + 1 + '. ' + piece.name + (fixed ? ' · placed' : '');
      b.setAttribute('aria-label', label);
      b.title = label;
    });
    text('count', p.pieces.filter((a) => a.fixed).length + ' / ' + p.pieces.length);
    if (selected < 0) return;
    text('selected', pieces[selected].name);
    text('rotation', p.pieces[selected].turn * 45 + '°');
    press($('hint'), hint);
    $('hint').querySelector('span').textContent = hint ? 'Hide hint' : 'Hint';
    $('demo').hidden = hint;
    $('assist').hidden = !hint;
    $('demo').innerHTML = lesson ? icon('close') + 'Stop preview' : icon('play') + 'Watch a move';
  }
  function updateStudio() {
    const a = scene.actors[actor];
    text('layers', scene.actors.length + ' / ' + Loom.LIMIT);
    $('layer').replaceChildren(new Option('Lamp · drag the sun', -1));
    scene.actors.forEach((part, i) => {
      $('layer').add(new Option(two(i + 1) + ' · ' + plates[part.id].title, i));
    });
    $('layer').value = actor;
    text('sky-name', skyNames[scene.sky]);
    skies.forEach((b, i) => press(b, scene.sky === i));
    $('actor-controls').hidden = !a;
    $('lamp-controls').hidden = !!a;
    if (!a) return;
    for (const key of ['scale', 'depth']) {
      $(key).value = Math.round(a[key] * 100);
      $(key).nextElementSibling.value = $(key).value + '%';
    }
    inks.forEach((b, i) => press(b, a.ink === i));
    press($('flip'), a.flip);
    $('front').disabled = actor === scene.actors.length - 1;
  }
  function status() {
    let msg,
      name = 'hand';
    if (studio) {
      msg =
        actor === -1
          ? 'Drag the sun to move every shadow.'
          : 'Drag a figure or the sun handle. Add figures below.';
      if (!scene.actors.length) msg = 'Choose a figure below to start your print.';
    } else if (solved(puzzle())) {
      name = 'check';
      msg = 'Plate complete. Save a print or remix it in the studio.';
    } else if (lesson) {
      name = 'play';
      msg = 'A rehearsal only. Your puzzle stays as you left it.';
    } else {
      const q = nearest(puzzle(), selected);
      if (q.ready) {
        name = 'check';
        msg = 'Release to set the shadow.';
      } else if (hint || q.near) {
        name = 'light';
        msg = q.correction
          ? 'Turn ' + Math.abs(q.correction * 45) + '° ' + (q.correction > 0 ? 'right.' : 'left.')
          : 'Move the glass onto its glowing copy.';
      } else if (aim === selected) msg = 'Tap this piece’s dotted shape, or drag the glass.';
      else msg = 'Drag the glass. Fit its dark shadow to the dotted shape.';
    }
    toggleIcon(document.querySelector('.status'), name);
    text('message', msg);
  }
  function refresh() {
    dirty = true;
    press($('theatre'), !studio);
    press($('studio'), studio);
    $('puzzle').hidden = studio;
    $('editing').hidden = !studio;
    const p = puzzle(),
      done = solved(p);
    screen.classList.toggle('complete', !studio && done);
    screen.setAttribute(
      'aria-label',
      studio
        ? 'Print studio, ' + scene.actors.length + ' figures'
        : plates[page].title +
            (done ? ', complete' : ', ' + plates[page].pieces[selected]?.name + ' selected')
    );
    toggleIcon($('sound'), sound ? 'sound' : 'mute');
    press($('sound'), sound);
    $('sound').title = sound ? 'Mute sound' : 'Enable sound';
    toggleIcon($('motion'), motion ? 'pause' : 'play');
    $('motion').title = motion ? 'Pause animation' : 'Play animation';
    $('motion').setAttribute('aria-label', $('motion').title);
    $('reset').title = studio ? 'Reset studio (can undo)' : 'Restart plate (can undo)';
    $('reset').setAttribute('aria-label', studio ? 'Reset studio' : 'Restart plate');
    $('undo').disabled = !history().back;
    $('redo').disabled = !history().forward;
    if (!studio) {
      text('number', 'Plate ' + two(page + 1) + ' / ' + two(plates.length));
      text('name', plates[page].title);
      text('objective', done ? after[page] : messages[page]);
      $('solving').hidden = done;
      $('solved').hidden = !done;
      if (done) {
        text('done-label', p.pieces.some((a) => a.guided) ? 'Complete with a guide' : 'Plate complete');
        $('advance').querySelector('span').textContent = runs.every(solved)
          ? 'Compose a print'
          : 'Next plate';
      } else updatePieces();
    } else updateStudio();
    updateGallery();
    status();
  }
  function stopPreview() {
    if (lesson) {
      lesson = null;
      dirty = true;
      notice('');
    }
  }
  function restore(value) {
    if (studio) {
      scene = value;
      actor = Math.min(actor, scene.actors.length - 1);
    } else {
      runs[page] = value;
      selected = firstFree();
    }
    hint = false;
    aim = -1;
    flash = null;
  }
  function cancelDrag() {
    if (!drag) return;
    const old = drag;
    drag = null;
    if (screen.hasPointerCapture(old.pointer)) screen.releasePointerCapture(old.pointer);
    screen.classList.remove('moving');
    restore(old.before);
    if (studio) actor = old.which;
    else selected = old.which;
    refresh();
  }
  function clearEffects() {
    cancelDrag();
    stopPreview();
    hint = false;
    flash = null;
    notice('');
    if (range) finishRange();
  }
  function record(before) {
    history().push(before, state());
    save();
    refresh();
  }
  function change(fn) {
    clearEffects();
    const before = copy(state());
    fn();
    record(before);
  }
  function step(back) {
    clearEffects();
    const h = history();
    restore(back ? h.undo(state()) : h.redo(state()));
    save();
    refresh();
  }
  function setMode(editing) {
    clearEffects();
    aim = -1;
    studio = editing;
    if (!studio && puzzle().pieces[selected]?.fixed) selected = firstFree();
    save();
    refresh();
  }
  function revealScreen() {
    const box = screen.getBoundingClientRect();
    if (box.top < 0 || box.bottom > innerHeight)
      screen.scrollIntoView({ block: 'center', behavior: 'instant' });
  }
  function switchPlate(index) {
    clearEffects();
    aim = -1;
    page = (index + plates.length) % plates.length;
    selected = firstFree();
    save();
    refresh();
    revealScreen();
    announce(plates[page].title + ' · ' + (selected < 0 ? 'complete' : messages[page]));
  }
  function choose(index) {
    if (studio || !puzzle().pieces[index] || puzzle().pieces[index].fixed) return;
    clearEffects();
    selected = index;
    aim = index;
    refresh();
    announce(plates[page].pieces[index].name + ', ' + puzzle().pieces[index].turn * 45 + ' degrees');
  }
  function add(id) {
    change(() => {
      if (Loom.add(scene, id)) actor = scene.actors.length - 1;
    });
    revealScreen();
    chime(id);
    announce('Added ' + plates[id].title);
  }
  function place(guide = false) {
    const p = puzzle(),
      i = selected;
    if (!dock(p, i, guide)) {
      if (nearest(p, i).near) notice('Right place. Rotate the glass.');
      return;
    }
    const last = solved(p),
      piece = plates[page].pieces[i];
    const [x, y] = last ? [480, 260] : piece.at;
    flash = motion ? { x, y, seed: 21 + i, last, start: performance.now() } : null;
    selected = firstFree();
    hint = false;
    aim = -1;
    chime(i + page, last);
    announce(
      last
        ? plates[page].title + ' complete.'
        : piece.name + ' placed. ' + plates[page].pieces[selected].name + ' selected.'
    );
  }
  function rotate(delta = 1) {
    if (drag || (!studio && selected === -1)) return;
    const hinted = hint;
    change(() => {
      if (studio) {
        const a = scene.actors[actor];
        if (a) a.turn = degrees(a.turn + delta);
      } else {
        hint = hinted;
        const a = puzzle().pieces[selected];
        move(puzzle(), selected, ...a.xy, delta);
        place();
        if (!a.fixed) announce('Angle ' + a.turn * 45 + ' degrees.');
      }
    });
  }
  function toggleHint() {
    if (studio || selected < 0 || drag) return;
    stopPreview();
    hint = !hint;
    refresh();
    announce($('message').textContent);
  }
  function preview() {
    if (lesson) {
      stopPreview();
      refresh();
      return;
    }
    clearEffects();
    if (selected < 0) return;
    const a = puzzle().pieces[selected],
      target = unproject(plates[page].pieces[selected].at, plates[page].light);
    lesson = { start: performance.now(), original: copy(a), target };
    revealScreen();
    notice('Preview · ' + plates[page].pieces[selected].name, 0);
    refresh();
  }
  function showLesson(now) {
    const p = copy(puzzle()),
      a = p.pieces[selected],
      elapsed = (now - lesson.start) / 1000;
    const u = Loom.clamp((elapsed - 0.3) / 1.6, 0, 1),
      ease = u * u * (3 - 2 * u);
    let turn = lesson.original.turn;
    if (turn > 4) turn -= 8;
    a.turn = turn * (1 - ease);
    a.xy = lesson.original.xy.map((n, i) => n + (lesson.target[i] - n) * ease);
    if (elapsed >= 2.1) dock(p, selected, true);
    if (elapsed >= 3.12) {
      stopPreview();
      refresh();
      return puzzle();
    }
    return p;
  }
  function render(now) {
    const elapsed = now - last;
    if (!document.hidden && (dirty || ((motion || lesson || flash) && elapsed > 31))) {
      if (motion) time += Math.min(64, elapsed) / 1000;
      last = now;
      if (flash) {
        flash.age = (now - flash.start) / 970;
        if (flash.age >= 1) flash = null;
      }
      const p = lesson ? showLesson(now) : puzzle();
      Theatre.render(screen, {
        p,
        s: studio ? scene : null,
        selected: studio ? actor : selected,
        t: time,
        dragging: !!drag,
        hint,
        flash,
      });
      dirty = false;
    }
    requestAnimationFrame(render);
  }
  function resize() {
    const box = screen.getBoundingClientRect();
    const width = Math.max(640, Math.min(1920, Math.round(box.width * Math.max(1.5, devicePixelRatio))));
    if (screen.width !== width) {
      screen.width = width;
      screen.height = Math.round((width * H) / W);
      dirty = true;
    }
  }
  function xy(e) {
    const r = screen.getBoundingClientRect();
    return [((e.clientX - r.left) * W) / r.width, ((e.clientY - r.top) * H) / r.height];
  }
  const currentXY = () =>
    studio ? (actor === -1 ? scene.light : scene.actors[actor].xy) : puzzle().pieces[selected].xy;
  function reposition(x, y) {
    if (studio) {
      if (actor === -1) scene.light = point(x, y, 28);
      else scene.actors[actor].xy = point(x, y);
    } else move(puzzle(), selected, x, y);
    dirty = true;
    status();
  }
  // A fast drag is artwork input, not a page fling that consumes the next toolbar tap.
  screen.addEventListener(
    'touchmove',
    (e) => {
      if (drag && e.cancelable) e.preventDefault();
    },
    { passive: false }
  );
  screen.addEventListener('pointerdown', (e) => {
    if (drag || e.button !== 0 || !e.isPrimary || (!studio && solved(puzzle()))) return;
    e.preventDefault();
    stopPreview();
    notice('');
    screen.focus({ preventScroll: true });
    const pos = xy(e),
      pad = Math.min(35, (13 * W) / screen.clientWidth);
    const hit = studio ? Theatre.pickActor(scene, pos, pad) : Theatre.pickPiece(puzzle(), pos, selected, pad);
    const empty = studio ? hit === -2 : hit === -1;
    // A selected target can lie underneath another piece on a narrow screen.
    // A tap honors the explicit selection; a drag always moves what was grabbed.
    const wanted =
      !studio &&
      (aim === selected || hit === selected || hint) &&
      Theatre.onTarget(puzzle(), selected, pos, 4)
        ? selected
        : -1;
    if (!empty) {
      if (studio) actor = hit;
      else if (selected !== hit) {
        selected = hit;
        hint = false;
      }
    }
    const start = currentXY();
    drag = {
      pointer: e.pointerId,
      before: copy(state()),
      at: pos,
      grab: start.map((a, i) => a - pos[i]),
      moved: false,
      empty,
      which: studio ? actor : selected,
      pad,
      wanted,
    };
    screen.setPointerCapture(e.pointerId);
    screen.classList.add('moving');
    refresh();
  });
  function dragTo(e) {
    if (!drag || drag.pointer !== e.pointerId) return;
    const pos = xy(e);
    if (Math.hypot(pos[0] - drag.at[0], pos[1] - drag.at[1]) > 5) drag.moved = true;
    if (drag.moved && !drag.empty) reposition(pos[0] + drag.grab[0], pos[1] + drag.grab[1]);
  }
  screen.addEventListener('pointermove', dragTo);
  screen.addEventListener('pointerup', (e) => {
    if (!drag || drag.pointer !== e.pointerId) return;
    dragTo(e);
    const d = drag;
    drag = null;
    screen.classList.remove('moving');
    if (screen.hasPointerCapture(e.pointerId)) screen.releasePointerCapture(e.pointerId);
    aim = -1;
    if (!d.moved && d.wanted >= 0) {
      selected = d.wanted;
      reposition(...unproject(plates[page].pieces[selected].at, plates[page].light));
    } else if (d.empty && !d.moved) {
      const pos = xy(e);
      if (studio) reposition(...pos);
      else if (Theatre.onTarget(puzzle(), selected, pos, d.pad)) {
        reposition(...unproject(plates[page].pieces[selected].at, plates[page].light));
      } else notice('Choose a piece, then tap its dotted shape.');
    }
    if (!studio) place();
    record(d.before);
  });
  for (const event of ['pointercancel', 'lostpointercapture'])
    screen.addEventListener(event, (e) => {
      if (drag?.pointer === e.pointerId) cancelDrag();
    });
  window.addEventListener('blur', cancelDrag);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) cancelDrag();
    else dirty = true;
  });

  function finishRange() {
    if (!range) return;
    const before = range;
    range = null;
    record(before);
  }
  for (const key of ['scale', 'depth']) {
    $(key).addEventListener('input', (e) => {
      if (actor < 0) return;
      range ||= copy(scene);
      scene.actors[actor][key] = Number(e.target.value) / 100;
      e.target.nextElementSibling.value = e.target.value + '%';
      dirty = true;
    });
    $(key).addEventListener('change', finishRange);
    $(key).addEventListener('blur', finishRange);
  }
  function download(blob, name) {
    const url = URL.createObjectURL(blob),
      link = document.createElement('a');
    link.download = name;
    link.href = url;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
  function print() {
    const result = document.createElement('canvas');
    result.width = 2880;
    result.height = 1800;
    Theatre.render(result, { p: puzzle(), s: studio ? scene : null, t: time, clean: true });
    const name = studio ? 'studio' : plates[page].title.toLowerCase().replaceAll(' ', '-');
    result.toBlob((blob) => {
      if (blob) download(blob, 'umbra-loom-' + name + '.png');
      else notice('PNG export is unavailable.');
    }, 'image/png');
  }
  $('file').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      if (file.size > 32768) throw new Error();
      const next = Loom.readStudio(JSON.parse(await file.text()));
      if (!next) throw new Error();
      if (!studio) return;
      change(() => {
        scene = next;
        actor = next.actors.length - 1;
      });
      notice('Scene opened. Undo restores the last print.');
    } catch {
      notice('Choose an Umbra Loom scene (JSON).', 3300);
    }
  });
  $('theatre').onclick = () => setMode(false);
  $('studio').onclick = () => setMode(true);
  $('next').onclick = () => switchPlate(page + 1);
  $('prev').onclick = () => switchPlate(page - 1);
  $('turnleft').onclick = () => rotate(-1);
  $('rotate').onclick = () => rotate();
  $('spin').onclick = () => rotate();
  $('hint').onclick = toggleHint;
  $('assist').onclick = () => change(() => place(true));
  $('demo').onclick = preview;
  $('undo').onclick = () => step(true);
  $('redo').onclick = () => step(false);
  $('reset').onclick = () =>
    change(() => {
      aim = -1;
      if (studio) {
        scene = Loom.studio(scene.sky);
        actor = 0;
      } else {
        runs[page] = Loom.puzzle(page);
        selected = 0;
      }
    });
  $('advance').onclick = () => {
    if (runs.every(solved)) {
      setMode(true);
      return;
    }
    for (let i = 1; i < plates.length; i++)
      if (!solved(runs[(page + i) % plates.length])) {
        switchPlate(page + i);
        break;
      }
  };
  $('remix').onclick = () => {
    setMode(true);
    change(() => {
      scene = Loom.studio(page);
      actor = 0;
    });
    notice('Remix ready. Undo restores your last print.');
  };
  $('print').onclick = print;
  $('export').onclick = print;
  $('save').onclick = () =>
    download(new Blob([JSON.stringify(scene, null, 2)], { type: 'application/json' }), 'umbra-loom.json');
  $('open').onclick = () => $('file').click();
  $('layer').onchange = (e) => {
    actor = Number(e.target.value);
    refresh();
  };
  $('flip').onclick = () =>
    change(() => {
      scene.actors[actor].flip = !scene.actors[actor].flip;
    });
  $('front').onclick = () =>
    change(() => {
      scene.actors.push(scene.actors.splice(actor, 1)[0]);
      actor = scene.actors.length - 1;
    });
  $('delete').onclick = () =>
    change(() => {
      scene.actors.splice(actor, 1);
      actor = Math.min(actor, scene.actors.length - 1);
    });
  $('sound').onclick = () => {
    sound = !sound;
    if (sound) chime(2);
    save();
    refresh();
  };
  $('motion').onclick = () => {
    motion = !motion;
    if (!motion) {
      flash = null;
      stopPreview();
    }
    save();
    refresh();
  };
  reducedMotion.addEventListener?.('change', (e) => {
    if (e.matches) {
      motion = false;
      flash = null;
      refresh();
    }
  });
  $('help').onclick = () => {
    cancelDrag();
    stopPreview();
    refresh();
    $('manual').showModal();
  };
  $('close').onclick = () => $('manual').close();
  $('manual').addEventListener('click', (e) => {
    const b = $('manual').getBoundingClientRect();
    if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom)
      $('manual').close();
  });
  const moves = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] };
  document.addEventListener('keydown', (e) => {
    if ($('manual').open || e.altKey || e.defaultPrevented) return;
    const key = e.key.toLowerCase();
    if (key === 'escape') {
      clearEffects();
      refresh();
      return;
    }
    if (drag) return;
    if (e.ctrlKey || e.metaKey) {
      if (key === 'z') {
        e.preventDefault();
        step(!e.shiftKey);
      }
      return;
    }
    if (e.target.matches('select,input')) return;
    if (key === '?') {
      e.preventDefault();
      $('help').click();
      return;
    }
    if (key === 'h') {
      e.preventDefault();
      toggleHint();
      return;
    }
    if (key === 'r') {
      e.preventDefault();
      rotate(e.shiftKey ? -1 : 1);
      return;
    }
    if (!studio && /^[1-5]$/.test(key)) {
      choose(Number(key) - 1);
      return;
    }
    if (studio && actor >= 0 && (key === 'delete' || key === 'backspace')) {
      e.preventDefault();
      $('delete').click();
      return;
    }
    const dir = moves[e.key];
    if (!dir || (!studio && selected < 0) || (e.repeat && !studio && e.code !== heldKey)) return;
    if (!e.repeat) heldKey = e.code;
    e.preventDefault();
    stopPreview();
    notice('');
    const stepSize = e.shiftKey ? 28 : 7,
      before = copy(state()),
      pos = currentXY();
    reposition(pos[0] + dir[0] * stepSize, pos[1] + dir[1] * stepSize);
    if (!studio) {
      const old = selected;
      place();
      if (old !== selected) heldKey = '';
    }
    record(before);
  });
  let heldKey = '';
  document.addEventListener('keyup', (e) => {
    if (e.code === heldKey) heldKey = '';
  });
  new ResizeObserver(resize).observe(screen);
  resize();
  refresh();
  requestAnimationFrame(render);
})();
