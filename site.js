/* Shared behaviour for every page. (Theme is set inline in <head> to avoid a flash.) */
(function () {
  var root = document.documentElement;

  // ---- Theme toggle (the eye) ----
  var toggle = document.querySelector('.theme-toggle');
  if (toggle) toggle.addEventListener('click', function () {
    var next = root.dataset.theme === 'dark' ? 'light' : 'dark';
    root.dataset.theme = next;
    try { localStorage.setItem('theme', next); } catch (e) {}
  });

  // ---- Status bar clock: local time in Lagos ----
  var clock = document.querySelector('.clock');
  if (clock) {
    var fmt;
    try {
      fmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Lagos', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
    } catch (e) { fmt = null; }
    var tick = function () {
      if (!fmt) return;
      clock.innerHTML = 'lagos <b>' + fmt.format(new Date()) + '</b> wat';
    };
    tick();
    setInterval(tick, 1000);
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
