// Elegant Property: small progressive enhancements. The page works without this file.
(function () {
  // Mobile menu
  var nav = document.querySelector('.site-nav');
  var toggle = document.querySelector('.nav-toggle');
  if (nav && toggle) {
    toggle.addEventListener('click', function () {
      var open = nav.classList.toggle('open');
      toggle.setAttribute('aria-expanded', String(open));
      toggle.textContent = open ? 'Close' : 'Menu';
    });
    nav.addEventListener('click', function (e) {
      if (e.target.closest('a')) {
        nav.classList.remove('open');
        toggle.setAttribute('aria-expanded', 'false');
        toggle.textContent = 'Menu';
      }
    });
  }

  // Gallery lightbox
  var box = document.querySelector('.lightbox');
  if (box && typeof box.showModal === 'function') {
    var boxImg = box.querySelector('img');
    var lastTrigger = null;
    document.querySelectorAll('[data-gallery] .g-item').forEach(function (btn) {
      var img = btn.querySelector('img');
      btn.setAttribute('aria-label', 'View larger: ' + img.alt);
      btn.addEventListener('click', function () {
        lastTrigger = btn;
        boxImg.src = img.dataset.full || img.src;
        boxImg.alt = img.alt;
        box.showModal();
      });
    });
    box.querySelector('.lightbox-close').addEventListener('click', function () { box.close(); });
    box.addEventListener('click', function (e) { if (e.target === box) box.close(); });
    box.addEventListener('close', function () { if (lastTrigger) lastTrigger.focus(); });
  }

  var root = document.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

  // Header depth once the page has scrolled
  var header = document.querySelector('.site-header');
  if (header) {
    var onScroll = function () { header.classList.toggle('is-scrolled', window.scrollY > 8); };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
  }

  // Building photos rise, night band lights up, as each is reached.
  // Elements start visible; they are only held back when motion is on and the observer exists.
  if (root.classList.contains('motion') && 'IntersectionObserver' in window) {
    var targets = document.querySelectorAll('.building-main, .night');
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.remove('reveal-wait');
        io.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -12% 0px', threshold: 0.12 });
    targets.forEach(function (el) {
      var r = el.getBoundingClientRect();
      if (r.top < window.innerHeight && r.bottom > 0) return; // already on screen: leave it be
      el.classList.add('reveal', 'reveal-wait');
      io.observe(el);
    });
  }

  // Arrival: after an in-page jump to a building, sweep a rule under its name
  function markArrival(id) {
    var name = document.querySelector('#' + CSS.escape(id) + ' .building-name');
    if (!name) return;
    name.classList.remove('is-arrived');
    void name.offsetWidth; // restart the animation on repeat visits
    name.classList.add('is-arrived');
    name.addEventListener('animationend', function done() {
      name.classList.remove('is-arrived');
      name.removeEventListener('animationend', done);
    });
  }
  document.addEventListener('click', function (e) {
    var link = e.target.closest('a[href^="#"]');
    if (!link) return;
    var id = link.getAttribute('href').slice(1);
    var target = id && document.getElementById(id);
    if (!target || !target.classList.contains('building')) return;
    var fired = false;
    var go = function () { if (fired) return; fired = true; markArrival(id); };
    if ('onscrollend' in window && !reduce.matches) {
      window.addEventListener('scrollend', go, { once: true });
      setTimeout(go, 1600); // fallback if no scroll was needed
    } else {
      setTimeout(go, 60);
    }
  });

  // Hero showcase: an automatic tour cycles the buildings; a row of lines
  // shows which one is presenting, and each line can be picked directly.
  var stage = document.querySelector('[data-stage]');
  if (stage) {
    var imgs = Array.prototype.slice.call(stage.querySelectorAll('.stage-img'));
    var byKey = {};
    imgs.forEach(function (img) { byKey[img.dataset.key] = img; });
    var nameEl = stage.querySelector('.stage-name');
    var areaEl = stage.querySelector('.stage-area');
    var pauseBtn = document.querySelector('.stage-pause');
    var linesBox = document.querySelector('.stage-lines');
    var rows = {};
    var keys = [];
    document.querySelectorAll('.stage-line').forEach(function (btn) {
      var key = btn.dataset.key;
      if (byKey[key]) { rows[key] = btn; keys.push(key); }
    });

    var DWELL = 5200;
    var motionOn = root.classList.contains('motion');
    var autoplay = motionOn; // no automatic tour for reduced motion
    var current = imgs[0].dataset.key;
    var userPaused = false, overLines = false, visible = true, timer = null, started = false;
    if (linesBox) linesBox.style.setProperty('--dwell', DWELL + 'ms');

    var restart = function (el, cls) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); };

    var markRow = function (key, timing) {
      var at = keys.indexOf(key);
      keys.forEach(function (k, i) {
        rows[k].classList.toggle('is-current', k === key);
        rows[k].classList.toggle('is-done', i < at);
        rows[k].classList.remove('is-timing');
        if (k === key) rows[k].setAttribute('aria-current', 'true');
        else rows[k].removeAttribute('aria-current');
      });
      if (timing && rows[key]) restart(rows[key], 'is-timing');
    };

    var show = function (key) {
      if (key === current || !byKey[key]) return;
      var next = byKey[key];
      var prev = byKey[current];
      imgs.forEach(function (img) {
        if (img !== next && img !== prev) img.classList.remove('is-active', 'is-leaving', 'is-entering', 'is-first');
        img.setAttribute('aria-hidden', 'true');
      });
      prev.classList.remove('is-active', 'is-entering', 'is-first');
      prev.classList.add('is-leaving');
      next.classList.remove('is-leaving', 'is-first');
      next.classList.add('is-active');
      next.removeAttribute('aria-hidden');

      if (motionOn) {
        restart(next, 'is-entering');
        next.addEventListener('animationend', function done(e) {
          if (e.animationName !== 'ep-facade') return;
          prev.classList.remove('is-leaving');
          next.removeEventListener('animationend', done);
        });
      } else {
        setTimeout(function () { prev.classList.remove('is-leaving'); }, 460);
      }

      current = key;
      nameEl.textContent = next.dataset.name;
      areaEl.textContent = next.dataset.area;
      restart(nameEl, 'is-swapping');
      restart(areaEl, 'is-swapping');
    };

    var canRun = function () { return started && autoplay && !userPaused && !overLines && visible && !document.hidden; };
    var schedule = function () {
      clearTimeout(timer);
      if (!canRun()) { markRow(current, false); return; }
      markRow(current, true);
      timer = setTimeout(function () {
        show(keys[(keys.indexOf(current) + 1) % keys.length]);
        schedule();
      }, DWELL);
    };

    markRow(current, false);

    // Each line shows its building when picked; hovering the row of lines holds the tour
    keys.forEach(function (key) {
      rows[key].addEventListener('click', function () { show(key); schedule(); });
    });
    if (linesBox) {
      linesBox.addEventListener('mouseenter', function () { overLines = true; schedule(); });
      linesBox.addEventListener('mouseleave', function () { overLines = false; schedule(); });
      linesBox.addEventListener('focusin', function () { overLines = true; schedule(); });
      linesBox.addEventListener('focusout', function (e) {
        if (!linesBox.contains(e.relatedTarget)) { overLines = false; schedule(); }
      });
    }

    // The glint follows a mouse pointer anywhere over the hero
    var hero = stage.closest('.hero') || stage;
    var raf = 0;
    hero.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') hero.classList.add('is-pointer'); });
    hero.addEventListener('pointerleave', function () { hero.classList.remove('is-pointer'); });
    hero.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse' || raf) return;
      raf = requestAnimationFrame(function () {
        raf = 0;
        var r = hero.getBoundingClientRect();
        stage.style.setProperty('--gx', ((e.clientX - r.left) / r.width * 100).toFixed(1) + '%');
        stage.style.setProperty('--gy', ((e.clientY - r.top) / r.height * 100).toFixed(1) + '%');
      });
    });

    // Pause / play control (WCAG 2.2.2), only when the tour can run
    if (autoplay && pauseBtn) {
      pauseBtn.hidden = false;
      pauseBtn.addEventListener('click', function () {
        userPaused = !userPaused;
        pauseBtn.setAttribute('aria-pressed', String(userPaused));
        pauseBtn.textContent = userPaused ? 'Play tour' : 'Pause tour';
        schedule();
      });
    }

    // Stop the tour when the hero is off screen or the tab is hidden
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        visible = entries[0].isIntersecting;
        schedule();
      }, { threshold: 0.25 }).observe(stage);
    }
    document.addEventListener('visibilitychange', schedule);

    // Begin once the opening sequence has played
    setTimeout(function () { started = true; schedule(); }, motionOn ? 1900 : 0);
  }

  // Keep the copyright year current
  var year = document.querySelector('[data-year]');
  if (year) year.textContent = new Date().getFullYear();
})();
