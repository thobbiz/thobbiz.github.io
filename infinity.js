/*
 * Infinity — tiny balls fly at a target but never reach it.
 * Their speed shrinks the closer they get to an invisible shell,
 * so they approach forever and stop just short (like Gojo's Infinity).
 *
 * - At the top of the page they attack the silhouette.
 * - While the cursor is inside the projects section, they hunt the cursor instead.
 */
(function () {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  var me = document.querySelector('.me');
  var canvas = document.querySelector('.infinity');
  var projects = document.querySelector('.projects');
  if (!me || !canvas || !canvas.getContext) return;
  var ctx = canvas.getContext('2d');

  // ---- Silhouette mask (96x96, 1 bit per cell), precomputed from img/me-base ----
  var N = 96;
  var raw = atob('AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAfgAAAAAAAAAAAAAD/8AAAAAAAAAAAAAf//AAAAAAAAAAAAA///gAAAAAAAAAAAD///wAAAAAAAAAAAH///wAAAAAAAAAAAP///4AAAAAAAAAAAf///8AAAAAAAAAAAf///8AAAAAAAAAAAf///+AAAAAAAAAAA////+AAAAAAAAAAA////+AAAAAAAAAAA////+AAAAAAAAAAB////+AAAAAAAAAAB////+AAAAAAAAAAB////+AAAAAAAAAAB////+AAAAAAAAAAB/////AAAAAAAAAAB/////AAAAAAAAAAA/////gAAAAAAAAAA/////wAAAAAAAAAA/////4AAAAAAAAAA/////4AAAAAAAAAA/////4AAAAAAAAAB/////4AAAAAAAAAH/////4AAAAAAAAAH/////4AAAAAAAAAP/////4AAAAAAAAAP/////wAAAAAAAAAP/////AAAAAAAAAAH////+AAAAAAAAAAH////+AAAAAAAAAAD////8AAAAAAAAAAB////8AAAAAAAAAAAZ///4AAAAAAAAAAAA///wAAAAAAAAAAAAf//gAAAAAAAAAAAAH//gAAAAAAAAAAAAD/+AAAAAAAAAAAAAB/+AAAAAAAAAAAAAB/+AAAAAAAAAAAAAB//AAAAAAAAAAAAAD//wAAAAAAAAAAAAP//8AAAAAAAAAAAAf//8AAAAAAAAAAAA///+AAAAAAAAAAAB///+AAAAAAAAAAAD////AAAAAAAAAAAD////gAAAAAAAAAAH////gAAAAAAAAAAH////gAAAAAAAAAAP////gAAAAAAAAAAP////wAAAAAAAAAAP////4AAAAAAAAAAH////8AAAAAAAAAAP////+AAAAAAAAAAf/////AAAAAAAAAA//////gAAAAAAAAA//////wAAAAAAAAB//////4AAAAAAAAD//////8AAAAAAAAH//////+AAAAAAAAP//////+AAAAAAAAP///////AAAAAAAAf///////gAAAAAAA////////wAAAAAAA////////4AAAAAAB////////4AAAAAAB////////8AAAAAAD////////+AAAAAAD////////+AAAAAAH/////////AAAAAAH/////////AAAAAAP/////////AAAAAAP/////////gAAAAAf/////////gAAAAAf/////////wAAAAAf/////////wAA');
  var inside = new Uint8Array(N * N);
  for (var i = 0; i < N * N; i++) inside[i] = (raw.charCodeAt(i >> 3) >> (7 - (i & 7))) & 1;

  // Distance (in cells) from every cell to the nearest silhouette cell: two-pass chamfer
  var dist = new Float32Array(N * N);
  for (i = 0; i < N * N; i++) dist[i] = inside[i] ? 0 : 1e6;
  function relax(x, y, nx, ny, w) {
    if (nx < 0 || ny < 0 || nx >= N || ny >= N) return;
    var a = y * N + x, b = ny * N + nx;
    if (dist[b] + w < dist[a]) dist[a] = dist[b] + w;
  }
  var x, y, R2 = Math.SQRT2;
  for (y = 0; y < N; y++) for (x = 0; x < N; x++) {
    relax(x, y, x - 1, y, 1); relax(x, y, x, y - 1, 1);
    relax(x, y, x - 1, y - 1, R2); relax(x, y, x + 1, y - 1, R2);
  }
  for (y = N - 1; y >= 0; y--) for (x = N - 1; x >= 0; x--) {
    relax(x, y, x + 1, y, 1); relax(x, y, x, y + 1, 1);
    relax(x, y, x + 1, y + 1, R2); relax(x, y, x - 1, y + 1, R2);
  }
  var insideCells = [];
  for (i = 0; i < N * N; i++) if (inside[i]) insideCells.push(i);

  // ---- Layout ----
  var W, H, dpr, box;
  function layout() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    box = me.getBoundingClientRect();
  }

  // Screen-space distance (px) from a point to the silhouette's edge
  function distanceToFigure(px, py) {
    var cell = box.width / N;
    var gx = (px - box.left) / cell, gy = (py - box.top) / cell;
    var cx = Math.max(0, Math.min(N - 1, gx)), cy = Math.max(0, Math.min(N - 1, gy));
    var extra = Math.hypot(gx - cx, gy - cy);
    var ix = Math.floor(cx), iy = Math.floor(cy), fx = cx - ix, fy = cy - iy;
    var x1 = Math.min(ix + 1, N - 1), y1 = Math.min(iy + 1, N - 1);
    var d = dist[iy * N + ix] * (1 - fx) * (1 - fy) + dist[iy * N + x1] * fx * (1 - fy) +
            dist[y1 * N + ix] * (1 - fx) * fy + dist[y1 * N + x1] * fx * fy;
    return (d + extra) * cell;
  }

  // ---- Cursor ----
  var mouse = { x: 0, y: 0, known: false };
  window.addEventListener('pointermove', function (e) {
    if (e.pointerType !== 'mouse') return;
    mouse.x = e.clientX; mouse.y = e.clientY; mouse.known = true;
  });
  document.addEventListener('mouseleave', function () { mouse.known = false; });

  function cursorMode() {
    if (!mouse.known || !projects) return false;
    // Only while the pointer is actually inside the projects section
    var r = projects.getBoundingClientRect();
    return mouse.x >= r.left && mouse.x <= r.right && mouse.y >= r.top && mouse.y <= r.bottom;
  }

  // ---- Balls ----
  var FIGURE = { shell: 26, range: 220 };
  var CURSOR = { shell: 38, range: 200 };
  var balls = [], ripples = [];
  var color;

  function pickFigureTarget(b) {
    var c = insideCells[(Math.random() * insideCells.length) | 0];
    b.cx = (c % N) + Math.random();          // target stored in mask cells, so it follows resizes
    b.cy = ((c / N) | 0) + Math.random();
  }

  function spawn(b, delay) {
    // Enter from a random point anywhere on the screen's edge (all four sides, evenly)
    var p = Math.random() * 2 * (W + H);
    if (p < W)              { b.x = p;           b.y = -10; }
    else if (p < W + H)     { b.x = W + 10;      b.y = p - W; }
    else if (p < 2 * W + H) { b.x = p - W - H;   b.y = H + 10; }
    else                    { b.x = -10;         b.y = p - 2 * W - H; }
    pickFigureTarget(b);
    b.speed = 5 + Math.random() * 4;         // px per frame at full speed
    b.r = 1.8 + Math.random() * 1.8;
    b.state = 'wait'; b.t = -(delay || 0);
    b.alpha = 0; b.held = 0; b.hold = 90 + Math.random() * 120;
    b.vx = 0; b.vy = 0;
  }

  function ripple(x, y, r, a, grow) { ripples.push({ x: x, y: y, r: r, a: a, grow: grow || 0.35 }); }

  function step() {
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = color; ctx.strokeStyle = color;
    var hunting = cursorMode();

    for (var k = 0; k < balls.length; k++) {
      var b = balls[k];
      b.t++;
      if (b.state === 'wait') { if (b.t >= 0) b.state = 'fly'; else continue; }

      // Where is it heading, and how far is it from the barrier?
      var tx, ty, d, zone;
      if (hunting) {
        tx = mouse.x; ty = mouse.y; zone = CURSOR;
        d = Math.hypot(tx - b.x, ty - b.y);
      } else {
        var cell = box.width / N;
        tx = box.left + b.cx * cell; ty = box.top + b.cy * cell; zone = FIGURE;
        d = distanceToFigure(b.x, b.y);
      }

      if (b.state === 'fly') {
        b.alpha = Math.min(1, b.alpha + 0.04);
        var len = Math.hypot(tx - b.x, ty - b.y) || 1;
        // Closer to the shell = slower. Linear falloff gives an endless (Zeno) approach.
        var f = Math.max(0, Math.min(1, (d - zone.shell) / zone.range));
        var v = b.speed * f;
        b.x += (tx - b.x) / len * v; b.y += (ty - b.y) / len * v;
        if (v < 0.04) {
          b.state = 'held'; b.held = 0; b.heldHunting = hunting;
          ripple(b.x, b.y, b.r, 0.6);
        }
      } else if (b.state === 'held') {
        // Target moved away, or the mode changed: chase again
        if (b.heldHunting !== hunting || d > zone.shell + 24) { b.state = 'fly'; }
        else {
          b.held++;
          // Around the cursor, give up sooner so fresh balls keep streaming in
          var hold = hunting ? b.hold * 0.35 : b.hold;
          if (b.held > hold) b.alpha -= hunting ? 0.04 : 0.02;
          if (b.alpha <= 0) { spawn(b, hunting ? Math.random() * 25 : 20 + Math.random() * 100); continue; }
        }
      }

      var shake = b.state === 'held' ? 0.6 : 0;
      ctx.globalAlpha = 0.7 * Math.max(0, b.alpha);
      ctx.beginPath();
      ctx.arc(b.x + (Math.random() - 0.5) * shake, b.y + (Math.random() - 0.5) * shake, b.r, 0, Math.PI * 2);
      ctx.fill();
    }

    for (k = ripples.length - 1; k >= 0; k--) {
      var p = ripples[k];
      p.r += p.grow; p.a -= 0.012;
      if (p.a <= 0) { ripples.splice(k, 1); continue; }
      ctx.globalAlpha = p.a * 0.5;
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    if (pongTable) updatePong();
    requestAnimationFrame(step);
  }

  // ---- Table tennis (about page): one background ball drops onto the little
  //      table, rallies between the paddles a few times, then gets smashed off
  //      in a random direction. Another ball flies in to take its place. ----
  var pongTable = document.querySelector('.pong');
  var pong = null;
  if (pongTable) document.documentElement.classList.add('pong-live');   // hides the CSS-only ball

  function newPongBall() {
    var p = Math.random() * 2 * (W + H), b = { state: 'enter', wait: 20 + Math.random() * 50, r: 3, alpha: 0 };
    if (p < W)              { b.x = p;         b.y = -10; }
    else if (p < W + H)     { b.x = W + 10;    b.y = p - W; }
    else if (p < 2 * W + H) { b.x = p - W - H; b.y = H + 10; }
    else                    { b.x = -10;       b.y = p - 2 * W - H; }
    return b;
  }

  function updatePong() {
    if (!pong) pong = newPongBall();
    var b = pong;
    var r = pongTable.getBoundingClientRect();
    var left = r.left + 6, right = r.right - 6, cy = r.top + r.height / 2;

    if (b.state === 'enter') {
      if (b.wait > 0) { b.wait--; return; }
      b.alpha = Math.min(1, b.alpha + 0.06);
      // home in on the left paddle (the table moves when you scroll)
      var dx = left - b.x, dy = cy - b.y, d = Math.hypot(dx, dy);
      var v = Math.min(d, 4 + d * 0.06);
      if (d < 2) {
        b.state = 'rally'; b.side = 0; b.p = 0; b.hits = 0;
        b.maxHits = 4 + ((Math.random() * 6) | 0);
        b.speed = 0.028 + Math.random() * 0.012;          // crossings per frame
      } else { b.x += dx / d * v; b.y += dy / d * v; }
    } else if (b.state === 'rally') {
      b.p += b.speed;
      if (b.p >= 1) {
        b.p = 0; b.side = 1 - b.side; b.hits++;
        b.speed *= 1.06;                                   // the rally heats up
        if (b.hits >= b.maxHits) {
          // smashed: off it goes, in a random direction
          var a = Math.random() * Math.PI * 2, sp = 9 + Math.random() * 6;
          b.vx = Math.cos(a) * sp; b.vy = Math.sin(a) * sp;
          b.state = 'exit';
          ripple(b.x, b.y, b.r, 0.7);
        }
      }
      if (b.state === 'rally') {
        var t = b.side === 0 ? b.p : 1 - b.p;
        b.x = left + (right - left) * t;
        b.y = cy + 2 - Math.sin(Math.PI * b.p) * 6;      // a little arc over the net
      }
    } else {
      b.x += b.vx; b.y += b.vy;
      if (b.x < -30 || b.y < -30 || b.x > W + 30 || b.y > H + 30) { pong = newPongBall(); return; }
    }

    ctx.fillStyle = color;
    ctx.globalAlpha = 0.9 * b.alpha;
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  }

  // ---- Start ----
  function readColor() {
    color = getComputedStyle(document.documentElement).getPropertyValue('--secondary').trim() || '#587990';
  }
  readColor();
  new MutationObserver(readColor).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  layout();
  var count = W < 600 ? 8 : 22;
  for (var n = 0; n < count; n++) { var b = {}; spawn(b, n * 10); balls.push(b); }
  window.addEventListener('resize', layout);
  requestAnimationFrame(step);
})();
