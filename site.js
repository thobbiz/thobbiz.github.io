/* Shared behaviour for every page. (Theme is set inline in <head> to avoid a flash.) */
(function () {
  var root = document.documentElement;

  // ---- Theme toggle (sun / moon) ----
  var toggle = document.querySelector('.theme-toggle');
  if (toggle) toggle.addEventListener('click', function () {
    var next = root.dataset.theme === 'dark' ? 'light' : 'dark';
    root.dataset.theme = next;
    try { localStorage.setItem('theme', next); } catch (e) {}
  });

  // ---- Navbar: slides away on the way down, comes back on the way up ----
  // Only after a decent stretch in one direction, so small scrolls don't flick it.
  var bar = document.querySelector('.bar');
  if (bar) {
    var HIDE_AFTER = 160, SHOW_AFTER = 120, TOP = 80;   // px
    var lastY = window.scrollY, turnedAt = lastY, goingDown = false;
    window.addEventListener('scroll', function () {
      // ignore the rubber-band bounce past either end of the page
      var y = Math.max(0, Math.min(window.scrollY, root.scrollHeight - window.innerHeight));
      if (y === lastY) return;
      if ((y > lastY) !== goingDown) { goingDown = y > lastY; turnedAt = lastY; }
      lastY = y;
      if (y < TOP) bar.classList.remove('is-away');
      else if (goingDown && y - turnedAt > HIDE_AFTER) bar.classList.add('is-away');
      else if (!goingDown && turnedAt - y > SHOW_AFTER) bar.classList.remove('is-away');
    }, { passive: true });
  }

  // ---- Reveal project rows as they scroll into view ----
  var rows = document.querySelectorAll('.project');
  if (rows.length) {
    if (!('IntersectionObserver' in window)) {
      rows.forEach(function (r) { r.classList.add('is-in'); });
    } else {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
        });
      }, { rootMargin: '0px 0px -8% 0px' });
      rows.forEach(function (r) { io.observe(r); });
    }
  }

  // ---- The silhouette goes deadpan once you scroll down to the projects ----
  // On (re)load the pose is set silently; it only animates when you scroll yourself.
  var section = document.querySelector('.projects');
  if (section) {
    var seen = null, interacted = false, loadedAt = performance.now();
    ['wheel', 'touchmove', 'keydown', 'pointerdown'].forEach(function (t) {
      window.addEventListener(t, function () { interacted = true; }, { passive: true });
    });
    var isUser = function () { return interacted || performance.now() - loadedAt > 1200; };
    var check = function () {
      var r = section.getBoundingClientRect();
      var now = window.scrollY > 40 && r.top < window.innerHeight * 0.4;
      if (now === seen) return;
      var first = seen === null;
      seen = now;
      if (first || !isUser()) {
        root.classList.add('notice-quiet');
        root.classList.toggle('noticed', now);
        requestAnimationFrame(function () {
          requestAnimationFrame(function () { root.classList.remove('notice-quiet'); });
        });
        return;
      }
      root.classList.toggle('noticed', now);
    };
    window.addEventListener('scroll', check, { passive: true });
    window.addEventListener('resize', check);
    check();
  }

  // ---- repos page: filter by language ----
  var filter = document.querySelector('.ls-filter');
  if (filter) {
    var lines = document.querySelectorAll('.ls tbody tr');
    var total = document.querySelector('.ls-total');
    filter.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      filter.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      var lang = b.dataset.lang, shown = 0;
      lines.forEach(function (tr) {
        var show = lang === '*' || tr.dataset.lang === lang;
        tr.hidden = !show;
        if (show) shown++;
      });
      if (total) total.textContent = shown + (shown === 1 ? ' repo' : ' repos');
    });
  }
})();
