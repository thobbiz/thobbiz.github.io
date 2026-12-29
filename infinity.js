/*
 * Infinity — tiny balls fly at a target but never reach it.
 * They keep most of their speed until they are nearly at an invisible shell,
 * then brake hard and stop just short of it (like Gojo's Infinity).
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
  // shell: where they stop, px from the target. range: how far out braking starts.
  var FIGURE = { shell: 26, range: 110 };
  var CURSOR = { shell: 38, range: 100 };

  // Share of its speed a ball keeps at distance d. The square root holds the
  // speed up for longer, so it arrives with some force instead of creeping in.
  var EASE = 0.2;   // extra slowing that builds up on the way in: 0.2 = 20% by the barrier
  function braking(d, zone) {
    var far = Math.max(0, Math.min(1, (d - zone.shell) / zone.range));   // 1 far out, 0 at the barrier
    return Math.sqrt(far) * (1 - EASE * (1 - far));
  }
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
    b.vx = 0; b.vy = 0; b.hit = null;
  }

  function ripple(x, y, r, a, grow) { ripples.push({ x: x, y: y, r: r, a: a, grow: grow || 0.35 }); }

  // ---- Contact: the barrier shudders where a ball meets it, like a plucked
  //      string, and the ball rattles against it. Both die away quickly. ----
  var BUZZ = {
    at: 2,          // px from the barrier that counts as contact
    reach: 19,      // how far the shudder spreads either way along the barrier, px
    size: 4,        // how far the barrier flexes, px
    rattle: 2.2,    // how far the ball shakes, px
    speed: 0.55,    // radians per frame: lower = slower wobble
    fade: 20        // frames for it to lose about two thirds of its strength
  };
  var buzzes = [];

  // Unit vector pointing away from the silhouette
  function awayFromFigure(x, y) {
    var nx = distanceToFigure(x + 3, y) - distanceToFigure(x - 3, y);
    var ny = distanceToFigure(x, y + 3) - distanceToFigure(x, y - 3);
    var l = Math.hypot(nx, ny);
    return l < 0.01 ? { x: 0, y: -1 } : { x: nx / l, y: ny / l };
  }

  function hitBarrier(b, power) {
    var n = awayFromFigure(b.x, b.y), pts = [], q, j;
    for (q = -1; q <= 1.001; q += 0.125) {
      // walk along the barrier, noting how far its curve falls away from a straight line
      var px = b.x - n.y * q * BUZZ.reach, py = b.y + n.x * q * BUZZ.reach;
      var off = distanceToFigure(px, py) - (FIGURE.shell - b.r);
      pts.push({ x: px, y: py, q: q, off: Math.max(-14, Math.min(14, off)) });
    }
    // The silhouette mask is coarse, so iron the steps out of the curve
    for (var pass = 0; pass < 6; pass++) {
      var was = pts.map(function (p) { return p.off; });
      for (j = 1; j < pts.length - 1; j++) pts[j].off = (was[j - 1] + 2 * was[j] + was[j + 1]) / 4;
    }
    pts.forEach(function (p) { p.x -= n.x * p.off; p.y -= n.y * p.off; });
    b.hit = { t: 0, n: n, power: power };
    buzzes.push({ t: 0, pts: pts, n: n, power: power });
  }

  // How far the ball is shaken this frame, along the line of impact
  function rattle(b) {
    if (!b.hit) return { x: 0, y: 0 };
    var o = BUZZ.rattle * b.hit.power * Math.exp(-b.hit.t / BUZZ.fade) * Math.sin(b.hit.t * BUZZ.speed);
    b.hit.t++;
    return { x: b.hit.n.x * o, y: b.hit.n.y * o };
  }

  function drawBuzzes() {
    var clear = /^#[0-9a-f]{6}$/i.test(color) ? color + '00' : 'transparent';
    ctx.lineWidth = 1.2;
    for (var i = buzzes.length - 1; i >= 0; i--) {
      var z = buzzes[i], left = Math.exp(-z.t / BUZZ.fade);
      if (left < 0.03) { buzzes.splice(i, 1); continue; }
      var swing = -BUZZ.size * z.power * left * Math.cos(z.t * BUZZ.speed);   // pushed in first
      var line = z.pts.map(function (p) {
        var w = swing * Math.cos(p.q * Math.PI * 1.5) * (1 - p.q * p.q);
        return { x: p.x + z.n.x * w, y: p.y + z.n.y * w };
      });
      var end = line[line.length - 1];
      // brightest at the point of contact, gone at the ends
      var ink = ctx.createLinearGradient(line[0].x, line[0].y, end.x, end.y);
      ink.addColorStop(0, clear); ink.addColorStop(0.5, color); ink.addColorStop(1, clear);
      ctx.strokeStyle = ink;
      ctx.globalAlpha = 0.8 * left;
      ctx.beginPath(); ctx.moveTo(line[0].x, line[0].y);
      for (var j = 1; j < line.length - 1; j++) {
        ctx.quadraticCurveTo(line[j].x, line[j].y, (line[j].x + line[j + 1].x) / 2, (line[j].y + line[j + 1].y) / 2);
      }
      ctx.lineTo(end.x, end.y); ctx.stroke();
      z.t++;
    }
    ctx.strokeStyle = color;
  }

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

      if (hunting || d > zone.shell + 24) b.hit = null;    // it left: the next contact counts afresh
      else if (!b.hit && d < zone.shell + BUZZ.at) hitBarrier(b, 1);

      if (b.state === 'fly') {
        b.alpha = Math.min(1, b.alpha + 0.04);
        var len = Math.hypot(tx - b.x, ty - b.y) || 1;
        var v = b.speed * braking(d, zone);
        b.x += (tx - b.x) / len * v; b.y += (ty - b.y) / len * v;
        if (v < 0.04) {
          b.state = 'held'; b.held = 0; b.heldHunting = hunting;
          if (hunting) ripple(b.x, b.y, b.r, 0.6);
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

      var shake = b.state === 'held' ? 0.6 : 0, jolt = rattle(b);
      ctx.globalAlpha = 0.7 * Math.max(0, b.alpha);
      ctx.beginPath();
      ctx.arc(b.x + jolt.x + (Math.random() - 0.5) * shake, b.y + jolt.y + (Math.random() - 0.5) * shake, b.r, 0, Math.PI * 2);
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
    drawBuzzes();
    ctx.globalAlpha = 1;
    if (pongTable) updatePong();
    requestAnimationFrame(step);
  }

  // ---- Table tennis (about page): one background ball drops onto the little
  //      table, rallies between the paddles a few times, then gets smashed off
  //      in a random direction. It runs out of steam just inside the edge of the
  //      screen and hangs there; then the silhouette drags it back, slowly and
  //      then fast, stopping it just short like the rest. Another ball flies in to take its place. ----
  var PULL = {
    lag: 16,        // frames it hangs near the edge before the silhouette starts tugging
    ramp: 55,       // frames for the tug to build to full strength
    force: 0.9,     // acceleration at full strength, px per frame^2
    drag: 0.95,     // velocity kept each frame
    margin: 28,     // how close to the edge of the screen it may fly, px
    trail: 7        // length of the streak behind it, in frames
  };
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

  function onScreen(x, y) {
    return x >= PULL.margin && y >= PULL.margin && x <= W - PULL.margin && y <= H - PULL.margin;
  }

  // Pick a random direction and the spot near the screen's edge where the ball
  // will stall. Skips spots right beside the silhouette, or barely any flight
  // away: from there the pull would hardly show.
  function aimSmash(b) {
    for (var tries = 0; tries < 40; tries++) {
      var a = Math.random() * Math.PI * 2, dx = Math.cos(a) * 4, dy = Math.sin(a) * 4, x = b.x, y = b.y;
      while (onScreen(x + dx, y + dy)) { x += dx; y += dy; }
      if (Math.hypot(x - b.x, y - b.y) > 100 &&
          distanceToFigure(x, y) > Math.min(220, W * 0.35)) break;
    }
    b.ex = Math.max(PULL.margin, Math.min(W - PULL.margin, x));
    b.ey = Math.max(PULL.margin, Math.min(H - PULL.margin, y));
    // Pull it towards a part of the silhouette that is on screen too
    var cell = box.width / N;
    for (tries = 0; tries < 40; tries++) {
      pickFigureTarget(b);
      if (onScreen(box.left + b.cx * cell, box.top + b.cy * cell)) break;
    }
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
          aimSmash(b);
          b.smash = 11 + Math.random() * 5;
          b.state = 'exit';
          ripple(b.x, b.y, b.r, 0.7);
        }
      }
      if (b.state === 'rally') {
        var t = b.side === 0 ? b.p : 1 - b.p;
        b.x = left + (right - left) * t;
        b.y = cy + 2 - Math.sin(Math.PI * b.p) * 6;      // a little arc over the net
      }
    } else if (b.state === 'exit') {
      // full speed, then braking to a stall just inside the edge
      var ex = b.ex - b.x, ey = b.ey - b.y, togo = Math.hypot(ex, ey);
      if (togo < 3) {
        b.state = 'pulled'; b.t = 0; b.trail = [];
        b.vx = 0; b.vy = 0;
      } else {
        var go = Math.min(b.smash, togo * 0.08);
        b.x += ex / togo * go; b.y += ey / togo * go;
      }
    } else if (b.state === 'pulled') {
      b.t++;
      var pull = Math.max(0, Math.min(1, (b.t - PULL.lag) / PULL.ramp));
      pull *= pull;                                        // barely there at first, then it yanks
      var cell = box.width / N;
      var gx = box.left + b.cx * cell - b.x, gy = box.top + b.cy * cell - b.y, g = Math.hypot(gx, gy) || 1;
      b.vx = b.vx * PULL.drag + gx / g * PULL.force * pull;
      b.vy = b.vy * PULL.drag + gy / g * PULL.force * pull;
      // Getting closer is slowed by the same barrier the other balls hit
      var gap = distanceToFigure(b.x, b.y), f = 1;
      if (distanceToFigure(b.x + b.vx, b.y + b.vy) < gap) {
        f = braking(gap, FIGURE);
      }
      b.trail.push({ x: b.x, y: b.y });
      if (b.trail.length > PULL.trail) b.trail.shift();
      b.x += b.vx * f; b.y += b.vy * f;
      if (pull === 1 && !b.hit && gap < FIGURE.shell + BUZZ.at) hitBarrier(b, 1.5);
      if (pull === 1 && gap < FIGURE.shell + 1) { b.state = 'held'; b.held = 0; }
    } else {                                               // held at the barrier, then fades
      b.trail.shift();
      if (++b.held > 60) b.alpha -= 0.03;
      if (b.alpha <= 0) { pong = newPongBall(); return; }
    }

    if (b.trail && b.trail.length) {
      ctx.strokeStyle = color; ctx.lineCap = 'round';
      for (var i = 0; i < b.trail.length; i++) {
        var from = b.trail[i], to = b.trail[i + 1] || b, q = (i + 1) / b.trail.length;
        ctx.globalAlpha = 0.22 * q * b.alpha;
        ctx.lineWidth = b.r * 2 * q;
        ctx.beginPath(); ctx.moveTo(from.x, from.y); ctx.lineTo(to.x, to.y); ctx.stroke();
      }
    }

    ctx.fillStyle = color;
    ctx.globalAlpha = 0.9 * b.alpha;
    var jolt = rattle(b);
    ctx.beginPath(); ctx.arc(b.x + jolt.x, b.y + jolt.y, b.r, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  }

  // ---- Start ----
  function readColor() {
    color = getComputedStyle(document.documentElement).getPropertyValue('--secondary').trim() || '#587990';
  }
  readColor();
  new MutationObserver(readColor).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  layout();
  var count = W < 600 ? 6 : 18;
  for (var n = 0; n < count; n++) { var b = {}; spawn(b, n * 10); balls.push(b); }
  window.addEventListener('resize', layout);
  requestAnimationFrame(step);
})();
