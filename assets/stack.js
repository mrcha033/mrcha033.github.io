/* Fig. 1 — four layers of LLM inference, taken apart as the page scrolls.

   The picture is a function of one number, the film's time T, which is the scroll position measured in
   screens: the same position always draws the same picture, scrolling back runs it backward, and when
   the reader stops, it stops. Nothing here runs on a clock.

     0      the stack, closed            1      opened, with its layers named
     2–5    one layer at a time          6      closed again

   Around each whole number the camera stands still and the layer works; between them the camera and the
   lift move. The drawing keeps to the theme's rules for diagrams: hairlines and flat faces, one side of
   every solid filled with ink as its only shade, and one piece in --mark, the request being followed.

   It is a drawing of ideas, not of a machine: the figure's caption says so. */
(() => {
  'use strict';

  /* ---------------------------------------------------------------- small maths */
  const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
  const mix = (a, b, t) => a + (b - a) * t;
  const span = (x, a, b) => clamp((x - a) / (b - a));
  // Something heavy: slow to start, slow to stop.
  const haul = t => (t = clamp(t), t < .5 ? 4 * t * t * t : 1 - 4 * (1 - t) ** 3);
  const arrive = t => 1 - (1 - clamp(t)) ** 3;
  // A fixed shuffle, so every visit draws the same stack.
  const noise = (i, j = 0) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };

  /* ---------------------------------------------------------------- the film */
  const LAYERS = 4;
  const END = LAYERS + 2;
  const HOLD = .27;               // how long, either side of a whole number, the camera stands still
  const SIDE = .5, THICK = .07;   // a plate is one unit wide
  const SHUT = .088, OPEN = .52;   // the distance between plates, closed and open
  const GATE = SIDE + .075;       // the lift runs in front of the left face, at this y

  const opening = T => haul(span(T, .12, 1 - HOLD * .5)) * (1 - haul(span(T, END - 1 + HOLD * .8, END - .12)));
  const moved = (T, k) => haul(span(T, k + HOLD, k + 1 - HOLD)); // the move from time k to time k + 1
  const working = (T, k) => span(T, k + 2 - HOLD, k + 2 + HOLD);  // layer k's turn
  const level = (k, gap) => (1.5 - k) * gap;                      // the top of plate k
  // Once a plate has been read it is lifted out of the way of the next, and they all come back to close.
  const lifted = (T, k) => 1.2 * moved(T, k + 2) * (1 - haul(span(T, END - 1 + HOLD * .6, END - .2)));

  /* The camera looks along the plates' diagonal from above. A shot says where it looks (at), how wide a
     plate appears (size, corner to corner, in screens' widths or heights), and where on the screen. Opened, the
     stack stands as far right as its labels allow, clear of the text that is still leaving on the left. */
  const shots = (narrow, w) => {
    const wide = narrow
      ? [{ k: null, size: .92, x: .5, y: .3, pitch: 27 }, { k: null, size: .49, x: .5, y: .5, pitch: 25 }, { k: 0, size: 1.06 }, { k: 1, size: 1.06 }, { k: 2, size: 1.06 }, { k: 3, size: 1.06 }, { k: null, size: .92, x: .5, y: .5, pitch: 27 }]
      : [{ k: null, size: .55, x: .82, y: .635, pitch: 26 }, { k: null, size: .32, x: Math.min(.68, .84 - 172 / w), y: .5, pitch: 25 }, { k: 0, size: .68 }, { k: 1, size: .68 }, { k: 2, size: .68 }, { k: 3, size: .68 }, { k: null, size: .5, x: .7, y: .52, pitch: 27 }];
    return wide.map(s => s.k === null ? s : { x: narrow ? .5 : .765, y: .5, pitch: narrow ? 42 : 38, ...s });
  };

  /* ---------------------------------------------------------------- the painter */
  // Draws polygons and lines given in the world's units on anything with the canvas's path methods.
  class Painter {
    constructor(ctx, view, color) { this.c = ctx; this.v = view; this.color = color; }
    at(x, y, z) {
      const v = this.v, r = (x - y) * Math.SQRT1_2, away = -(x + y) * Math.SQRT1_2;
      const up = away * v.sin + (z - v.z) * v.cos, depth = v.far + away * v.cos - (z - v.z) * v.sin;
      const k = v.far * v.scale / depth;
      return [v.x + r * k, v.y - up * k];
    }
    path(points, shut = true) {
      const c = this.c; c.beginPath();
      points.forEach((p, i) => { const [x, y] = this.at(...p); i ? c.lineTo(x, y) : c.moveTo(x, y); });
      if (shut) c.closePath();
    }
    face(points, fill, line = this.color.ink, width = 1) {
      this.path(points);
      if (fill) { this.c.fillStyle = fill; this.c.fill(); }
      if (line) { this.c.strokeStyle = line; this.c.lineWidth = width; this.c.stroke(); }
    }
    line(points, width = 1, color = this.color.ink) { this.path(points, false); this.c.strokeStyle = color; this.c.lineWidth = width; this.c.stroke(); }
    // A solid: its top, its left face, and its right face, which carries the shade.
    box(x0, y0, x1, y1, z0, z1, { top = this.color.ground, left = this.color.ground, right = this.color.ink, line = this.color.ink, width = 1 } = {}) {
      this.face([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], left, line, width);
      this.face([[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]], right, line, width);
      this.face([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], top, line, width);
    }
    // The same solid filled with one color; its edges are drawn in the ground so it keeps its form.
    solid(x0, y0, x1, y1, z0, z1, fill = this.color.ink, width = 1) { this.box(x0, y0, x1, y1, z0, z1, { top: fill, left: fill, right: fill, line: this.color.ground, width }); }
  }

  /* ---------------------------------------------------------------- the four layers
     Each draws what stands on its plate, far things first, for its own time u from 0 to 1. */

  // The request being followed, standing at (x, y): the one piece in color.
  const parcel = (p, x, y, z) => p.solid(x - .045, y - .045, x + .045, y + .045, z, z + .05, p.color.mark);

  // Requests & SLOs: five queues run toward a deadline. The one that goes next is not the first in line.
  const QUEUES = [-.36, -.18, 0, .18, .36];
  const requests = (p, z, u, T) => {
    const step = .1 * haul(span(u, .05, .55));
    const pick = span(u, .42, .86), gone = T > 2 + HOLD;
    const items = [];
    QUEUES.forEach((x, q) => {
      let y = .3 - .02 * noise(q, 3);
      for (let i = 0; i < 6; i++) {
        const long = .05 + .11 * noise(q + 1, i + 2);
        items.push({ q, i, x, y1: y, long, hot: noise(q * 7 + 2, i * 3 + 1) > .68 });
        y -= long + .03 + .05 * noise(q + 4, i + 9);
        if (y < -.42) break;
      }
    });
    const chosen = items.find(r => r.q === 1 && r.i === 0);
    // The queue the chosen one leaves closes up behind it.
    const closing = (chosen.long + .05) * haul(span(u, .78, 1));
    // The deadline, across every queue.
    const before = items.filter(r => r !== chosen).sort((a, b) => a.x + a.y1 - b.x - b.y1);
    QUEUES.forEach(x => { for (const s of [-.065, .065]) p.line([[x + s, -.46, z], [x + s, .345, z]], .5, p.color.soft); });
    p.line([[-.46, .36, z], [.46, .36, z]], 3);
    for (const r of before) {
      const y1 = r.y1 - .1 + step + (r.q === 1 ? closing : 0);
      const y0 = Math.max(-.47, y1 - r.long);
      if (y1 <= -.45) continue;
      const draw = r.hot ? 'solid' : 'box';
      p[draw](r.x - .045, y0, r.x + .045, y1, z, z + .05);
    }
    if (!gone) {
      const y1 = chosen.y1 - .1 + step;
      const out = haul(span(pick, 0, .55)), across = haul(span(pick, .5, 1));
      parcel(p, mix(chosen.x, 0, across), mix(y1 - .045, .45, out) + (GATE - .45) * haul(span(u, .86, 1)), z);
    }
  };

  // Serving runtime: pages of GPU memory, shared between serving (solid) and background work (struck
  // through). The line between them moves as the request's pages come in.
  const PAGE = .094, COLS = 9;
  const OPENED = ['6,5', '7,5', '6,4', '7,4', '6,6', '7,6']; // the request's own pages, in the order they open
  const pages = (p, z, u, T) => {
    const more = Math.round(3 * haul(span(u, .3, .62)) - 2 * haul(span(u, .68, .84)));
    const divide = 4 + more; // columns that serve; the rest are background work's
    const home = [1.5 * PAGE, .5 * PAGE - .015]; // where the request settles
    for (let s = 0; s < 2 * COLS - 1; s++) for (let i = Math.max(0, s - COLS + 1); i <= Math.min(s, COLS - 1); i++) {
      const j = s - i; // i runs along x, j along y; far pages first
      const x0 = (i - COLS / 2) * PAGE + .008, y0 = (j - COLS / 2) * PAGE + .008 - .015, w = PAGE - .016;
      const serve = i >= COLS - divide;
      const free = noise(i * 3 + 1, j * 5 + 2) < (serve ? .16 : .3);
      const mine = serve && u > .2 && (k => k >= 0 && k <= Math.floor(5.99 * span(u, .2, .7)))(OPENED.indexOf(i + ',' + j));
      if (free && !mine) { p.face([[x0, y0, z], [x0 + w, y0, z], [x0 + w, y0 + w, z], [x0, y0 + w, z]], null, p.color.soft, 1); continue; }
      if (mine) p.solid(x0, y0, x0 + w, y0 + w, z, z + .055, p.color.mark);
      else if (serve) p.solid(x0, y0, x0 + w, y0 + w, z, z + .03);
      else {
        p.box(x0, y0, x0 + w, y0 + w, z, z + .03);
        p.line([[x0, y0 + w, z + .03], [x0 + w, y0, z + .03]]);
      }
    }
    const edge = (COLS - divide - COLS / 2) * PAGE;
    p.line([[edge, -.475, z + .001], [edge, .475, z + .001]], 3);
    const going = u > .5, t = going ? haul(span(u, .8, 1)) : 1 - haul(span(u, 0, .2));
    if (T > 3 - HOLD && T <= 3 + HOLD && t > 0) parcel(p, mix(home[0], 0, t), mix(home[1], GATE, t), z + (t < .95 ? .05 * span(.95 - t, 0, .2) : 0));
  };

  // GPU execution: work in lanes, in three rounds. The next round waits for the longest piece, so
  // shortening any other changes nothing, and shortening that one brings the end of the line forward.
  const LANES = 9;
  const ROUNDS = [[.17, .2, .13, .21, .16, .19, .12, .18, .2], [.16, .12, .22, .14, .33, .17, .24, .11, .19], [.15, .18, .12, .17, .13, .2, .16, .19, .14]];
  const lanes = (p, z, u, T) => {
    const other = haul(span(u, .42, .56)), this_ = haul(span(u, .64, .94));
    const head = mix(-.47, .5, span(u, .1, .38)); // the sweep that runs the work the first time
    let y = -.455;
    const ends = [];
    ROUNDS.forEach((round, r) => {
      const long = round.map((l, k) => r === 1 && k === 4 ? l - .15 * this_ : r === 1 && k === 6 ? l - .1 * other : l);
      const end = Math.max(...long);
      long.forEach((l, k) => {
        const x = (k - (LANES - 1) / 2) * .098, hot = r === 1 && k === 4;
        const run = clamp((head - y) / l);
        if (run < 1) p.box(x - .034, y, x + .034, y + l, z, z + .022);
        if (hot && run <= 0 && T > 4 - HOLD) parcel(p, 0, mix(GATE, y + .045, haul(span(u, 0, .16))), z + .022 * Math.min(1, 20 * span(u, .01, .06)));
        if (run > 0) {
          if (hot) p.solid(x - .034, y, x + .034, y + l * run, z, z + .05, p.color.mark);
          else p[r === 1 && k === 6 && other > 0 ? 'box' : 'solid'](x - .034, y, x + .034, y + l * run, z, z + .03);
        }
      });
      y += end + .028;
      ends.push(y - .012);
    });
    ends.slice(0, -1).forEach(e => p.line([[-.45, e, z], [.45, e, z]]));
    p.line([[-.46, ends[2], z], [.46, ends[2], z]], 3);
  };

  // Memory & storage: a field of blocks. Three are read, lifted out, and sent up.
  const CELL = .118, WIDE = 8;
  const TAKEN = [[5, 5], [3, 6], [6, 3]];
  const blocks = (p, z, u, T) => {
    const moving = [];
    for (let s = 0; s < 2 * WIDE - 1; s++) for (let i = Math.max(0, s - WIDE + 1); i <= Math.min(s, WIDE - 1); i++) {
      const j = s - i, x0 = (i - WIDE / 2) * CELL + .01, y0 = (j - WIDE / 2) * CELL + .01 - .01, w = CELL - .02;
      const t = TAKEN.findIndex(([a, b]) => a === i && b === j);
      const high = .045 + .05 * Math.round(noise(i + 11, j + 5) * 2) / 2;
      if (t < 0) { p.box(x0, y0, x0 + w, y0 + w, z, z + high); continue; }
      const from = .06 + t * .2, lift = haul(span(u, from, from + .2));
      p.face([[x0, y0, z], [x0 + w, y0, z], [x0 + w, y0 + w, z], [x0, y0 + w, z]], null, p.color.ink, 1);
      if (u <= from) p.solid(x0, y0, x0 + w, y0 + w, z, z + .085);
      else if (T <= 5 + HOLD) moving.push([x0 + w / 2, y0 + w / 2, lift, haul(span(u, from + .2, from + .4)), haul(span(u, from + .36, from + .6)), w / 2]);
    }
    for (const [x, y, lift, over, rise, r] of moving) {
      const cx = mix(x, 0, over), cy = mix(y, GATE, over), at = z + .16 * lift + 1.9 * rise;
      p.solid(cx - r, cy - r, cx + r, cy + r, at, at + .085);
    }
  };

  const WORK = [requests, pages, lanes, blocks];

  /* ---------------------------------------------------------------- one picture */
  function view(T, w, h, narrow, free) {
    const all = shots(narrow, w), k = clamp(Math.floor(T), 0, END - 1), t = moved(T, k);
    const gap = mix(SHUT, OPEN, opening(T));
    const a = all[k], b = all[k + 1];
    const z = s => s.k === null ? 0 : level(s.k, gap) - .02;
    const size = mix(a.size, b.size, t) * (narrow ? w : Math.min(w, h * 1.9));
    const pitch = mix(a.pitch, b.pitch, t) * Math.PI / 180;
    const scale = size / (2 * SIDE * Math.SQRT2);
    // A long lens: the camera stands twice the screen's height away.
    return { gap, z: mix(z(a), z(b), t), x: mix(a.x, b.x, t) * w, y: free[0] + mix(a.y, b.y, t) * (free[1] - free[0]), scale, far: Math.max(2.3, 2 * h / scale), sin: Math.sin(pitch), cos: Math.cos(pitch) };
  }

  function draw(ctx, T, w, h, { narrow = false, free = [0, h], color }) {
    const v = view(T, w, h, narrow, free), p = new Painter(ctx, v, color);
    ctx.lineJoin = 'round';
    const z = k => level(k, v.gap) + (k < LAYERS - 1 ? lifted(T, k) : 0);
    // The lift's rail stands behind the cars and in front of the plates.
    const rail = opening(T) > .5;
    const room = (v.far - SIDE * Math.SQRT2 * v.cos - .5) / v.sin; // a plate higher than this above the camera's mark has passed the lens
    for (let k = LAYERS - 1; k >= 0; k--) {
      if (z(k) - v.z > room) continue;
      p.box(-SIDE, -SIDE, SIDE, SIDE, z(k) - THICK, z(k), { width: 1.25 });
      // Closed, a plate shows only its edges, and nothing stands between it and the one above.
      if (k === 0 || v.gap > SHUT + .06) WORK[k](p, z(k), working(T, k), T);
    }
    if (rail) {
      p.line([[0, GATE, Math.min(z(0) + .1, v.z + room)], [0, GATE, z(3) - THICK]], 1, color.ink);
      for (let k = 0; k < LAYERS; k++) if (z(k) - v.z <= room) p.line([[0, SIDE, z(k)], [0, GATE, z(k)]], 1, color.ink);
      // The request rides down to the runtime, then to the GPU.
      const down = T < 2.5 ? [0, moved(T, 2)] : [1, moved(T, 3)];
      const t = down[1];
      if (T > 2 + HOLD && T < 3 - HOLD || T > 3 + HOLD && T < 4 - HOLD) {
        const at = mix(level(down[0], v.gap), level(down[0] + 1, v.gap), t);
        parcel(p, 0, GATE, at);
      }
    }
    return { view: v, at: (x, y, zz) => p.at(x, y, zz), z };
  }

  // A leader runs from a plate's corner to its name, bent once.
  const corner = (d, k, side) => d.at(side * SIDE, -side * SIDE, d.z(k) - THICK / 2);

  if (typeof module === 'object') { module.exports = { draw, END }; return; } // scripts/still.cjs draws the still with this code

  /* ---------------------------------------------------------------- on the page */
  const root = document.documentElement;
  const story = document.querySelector('.story');
  const canvas = story?.querySelector('.stack-canvas'), ctx = canvas?.getContext('2d');
  if (!ctx) return;
  const film = story.querySelector('.story-film'), pin = story.querySelector('.story-pin');
  const captions = [...pin.querySelectorAll('.story-step')], names = pin.querySelector('.stack-names');
  const note = pin.querySelector('figcaption'), copy = story.querySelector('.hero-actions');
  const layers = [...names.querySelectorAll('.stack-name')], links = [...names.querySelectorAll('.stack-link')];
  const narrow = matchMedia('(max-width: 52rem)'), room = matchMedia('(min-height: 32rem)'), reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const chrome = document.querySelectorAll('meta[name="theme-color"]');

  let w = 0, h = 0, dpr = 1, from = 0, low = 0, color = {}, printing = false;
  const lead = () => narrow.matches ? .5 : 0; // on a narrow screen the film is half a screen in when it takes hold

  // One ground at a time: Carbon while the film is on, then the page's own, over the whole screen at once.
  const theme = () => {
    const carbon = film.getBoundingClientRect().bottom > innerHeight * .5;
    if (carbon) root.dataset.theme = 'carbon'; else delete root.dataset.theme;
    const css = getComputedStyle(root), get = n => css.getPropertyValue(n).trim();
    color = { ground: get('--ground'), ink: get('--ink'), soft: get('--line-soft'), mark: get('--mark') };
    chrome.forEach(m => { m.content = color.ground; });
  };

  // The name is torn off to the right, letter by letter, as the page is pulled away. Nearest the edge first.
  const torn = [...story.querySelectorAll('.hero-name path')].map((path, i) => {
    const box = path.getBBox(), line = path.parentNode.getAttribute('transform').match(/scale\(([\d.]+)/);
    const x = +path.getAttribute('transform').match(/translate\(([-\d.]+)/)[1], scale = +line[1];
    return { path, i, x, scale, cx: box.x + box.width / 2, cy: box.y + box.height / 2, near: clamp((x + box.x + box.width / 2) * scale / 1000) };
  });
  const mend = () => { for (const l of torn) l.path.setAttribute('transform', `translate(${l.x} 0)`); }; // whole again, for a page that does not run the film
  const tear = () => {
    const t = reduced.matches ? 0 : .6 * span(scrollY / h, .03, .8), up = narrow.matches;
    const px = story.querySelector('.hero-name svg').getBoundingClientRect().width / 1000;
    for (const l of torn) {
      const u = t - ((1 - l.near) * .17 + l.i * 37 % 11 * .0016);
      if (u <= 0) { l.path.setAttribute('transform', `translate(${l.x} 0)`); continue; }
      const far = 7500 * (.82 + l.i * 53 % 17 / 40) * u * u * Math.max(.5, w / 1440), sway = Math.sin(u * 40) * 16 * Math.exp(-u * 5);
      const k = l.scale * px, dx = (up ? sway : far) / k, dy = (up ? -far : sway - far * .1) / k;
      l.path.setAttribute('transform', `translate(${l.x + dx} ${-dy}) rotate(${-(l.i * 29 % 13 - 6) * 104 * u * .5} ${l.cx} ${l.cy})`);
    }
  };

  // Each layer's name stands off its left corner and the work on it off its right, on a leader bent once.
  const label = picture => {
    const reach = narrow.matches ? 5 : 30, rise = narrow.matches ? 8 : 16, off = narrow.matches ? 5 : 8;
    const lines = [];
    const put = (el, x, y, left) => { el.style.transform = `translate(${x}px, ${y}px) translate(${left ? '-100%' : '0'}, -50%)`; };
    layers.forEach((el, k) => {
      const [x, y] = picture.at(-SIDE, SIDE, picture.z(k));
      lines.push([[x, y], [x - rise, y - rise], [x - rise - reach, y - rise]]);
      put(el, x - rise - reach - off, y - rise, true);
    });
    links.forEach(el => {
      const ends = el.dataset.layers.split(' ').map(k => picture.at(SIDE, -SIDE, picture.z(+k)));
      const x = Math.max(...ends.map(e => e[0])) + rise, y = ends.length > 1 ? (ends[0][1] + ends[1][1]) / 2 : ends[0][1] - rise;
      for (const e of ends) lines.push([e, [x, y], [x + reach, y]]);
      put(el, x + reach + off, y, false);
    });
    ctx.strokeStyle = color.mark; ctx.lineWidth = 1.25;
    for (const l of lines) { ctx.beginPath(); l.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke(); }
    ctx.strokeStyle = color.ink; ctx.lineWidth = 1;
    for (const [[x, y]] of lines) { ctx.beginPath(); ctx.moveTo(x - 4, y); ctx.lineTo(x + 4, y); ctx.moveTo(x, y - 4); ctx.lineTo(x, y + 4); ctx.stroke(); }
  };

  const frame = () => {
    if (printing) return;
    theme();
    if (!story.classList.contains('filmed')) return mend();
    let T = clamp((scrollY - from) / h + lead(), 0, END);
    if (reduced.matches) T = T < .9 ? 0 : Math.round(T); // a fixed picture for each part, in a cut
    const now = Math.round(T), still = Math.abs(T - now) <= HOLD + .05;
    captions.forEach((el, i) => el.classList.toggle('shown', still && now === i + 2));
    note.classList.toggle('shown', T < 1 + HOLD); // it stands where the plates are lifted past later on
    tear();
    if (scrollY > from + (END + 1) * h) return; // the film is off the screen
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    // On a narrow screen the drawing keeps to what the description leaves free.
    const free = narrow.matches ? [mix(56, 0, moved(T, 1)), mix(h, low, moved(T, 1) * (1 - moved(T, 5)))] : [0, h];
    const picture = draw(ctx, T, w, h, { narrow: narrow.matches, free, color });
    // The names take their places once the text above has gone.
    const named = still && now === 1 && copy.getBoundingClientRect().bottom < pin.getBoundingClientRect().top + picture.at(-SIDE, SIDE, picture.z(0))[1] - 32;
    names.classList.toggle('shown', named);
    if (named) label(picture);
  };

  const measure = () => {
    story.classList.toggle('filmed', room.matches);
    if (room.matches) {
      w = pin.clientWidth; h = pin.clientHeight; dpr = Math.min(devicePixelRatio || 1, 2);
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      from = film.getBoundingClientRect().top + scrollY - parseFloat(getComputedStyle(pin).top);
      low = h - (narrow.matches ? Math.max(...captions.map(c => c.offsetHeight)) : 0);
    }
    frame();
  };

  let queued = false;
  addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; frame(); }); } }, { passive: true });
  new ResizeObserver(measure).observe(story);
  for (const q of [narrow, room, reduced, matchMedia('(prefers-color-scheme: dark)')]) q.addEventListener('change', measure);
  document.fonts?.ready.then(measure);
  addEventListener('beforeprint', () => { printing = true; mend(); });
  addEventListener('afterprint', () => { printing = false; measure(); });
  // A link reached with the keyboard brings its part of the film with it.
  pin.addEventListener('focusin', e => {
    if (!story.classList.contains('filmed')) return;
    const i = captions.findIndex(c => c.contains(e.target));
    const to = from + ((i < 0 ? 1 : i + 2) - lead()) * h;
    if (Math.abs(scrollY - to) > HOLD * h) scrollTo(0, to);
  });
  measure();
})();
