(() => {
  const $ = (id) => document.getElementById(id);
  document.documentElement.classList.add('js');

  // Menu on small screens
  const nav = $('nav'), toggle = document.querySelector('.nav-toggle');
  const setMenu = (open) => {
    nav.classList.toggle('open', open);
    toggle.setAttribute('aria-expanded', open);
    toggle.textContent = open ? 'Close' : 'Menu';
  };
  toggle.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
  nav.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });

  // Hero photos: one every seven seconds
  if ($('hero')) {
  const hero = $('hero'), slides = [...hero.querySelectorAll('.slides img')];
  const pause = hero.querySelector('.pause');
  let current = 0, wanted = 0, playing = false, away = false, timer;
  const load = (img) => { if (img.dataset.srcset) { img.srcset = img.dataset.srcset; delete img.dataset.srcset; } };
  const wait = () => { clearTimeout(timer); if (playing && !away) timer = setTimeout(() => show(current + 1), 7000); };
  const show = async (n) => {
    wanted = n = (n + slides.length) % slides.length;
    load(slides[n]);
    try { await slides[n].decode(); } catch { /* show it anyway */ }
    if (wanted !== n || current === n) return;
    slides[current].classList.remove('on');
    slides[n].classList.add('on');
    current = n;
    load(slides[(n + 1) % slides.length]);
    wait();
  };
  const play = (on) => { playing = on; pause.textContent = on ? 'Pause the photos' : 'Play the photos'; wait(); };
  pause.addEventListener('click', () => play(!playing));
  // Hold while the visitor has scrolled past
  new IntersectionObserver(([e]) => { away = !e.isIntersecting; wait(); }).observe(hero);
  let startX = 0, startY = 0;
  hero.addEventListener('touchstart', (e) => { ({ clientX: startX, clientY: startY } = e.touches[0]); }, { passive: true });
  hero.addEventListener('touchend', (e) => {
    const x = e.changedTouches[0].clientX - startX, y = e.changedTouches[0].clientY - startY;
    if (Math.abs(x) > 45 && Math.abs(x) > 1.5 * Math.abs(y)) { play(false); show(current + (x < 0 ? 1 : -1)); }
  }, { passive: true });
  const start = () => { load(slides[1]); play(!matchMedia('(prefers-reduced-motion: reduce)').matches); };
  if (document.readyState === 'complete') start(); else addEventListener('load', start);
  }

  // Draw each building floor by floor, so a floor can answer the cursor with its level
  const nth = (n) => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
  document.querySelectorAll('.bars').forEach((bars) => {
    const below = bars.parentElement.classList.contains('below');
    const count = Number(getComputedStyle(bars).getPropertyValue(below ? '--down' : '--up'));
    for (let k = 0; k < count; k += 1) {
      const floor = document.createElement('i'), level = below ? k + 1 : count - 1 - k;
      floor.dataset.level = below ? `Basement ${level}` : level ? `${nth(level)} floor` : 'Ground';
      floor.style.setProperty('--k', level);
      floor.append(document.createElement('b'));
      bars.append(floor);
    }
    bars.classList.add('floors');
  });

  // The chart rises once, the first time it comes into view
  const chart = document.querySelector('.towers');
  if (chart && document.documentElement.classList.contains('motion') && chart.getBoundingClientRect().top > innerHeight) {
    chart.classList.add('wait');
    new IntersectionObserver(([e], io) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      chart.classList.replace('wait', 'rise');
    }, { threshold: .3 }).observe(chart);
  }

  // Homepage buildings: the slice under the cursor, or with keyboard focus, opens and stays open
  const cards = [...document.querySelectorAll('.card')];
  cards.forEach((c) => ['pointerenter', 'focusin'].forEach((type) => c.addEventListener(type, () => {
    cards.forEach((o) => o.classList.toggle('on', o === c));
  })));

  // Floor comparison
  if ($('f-area')) {
  const towers = [...document.querySelectorAll('.tower')];
  const area = $('f-area'), size = $('f-size');
  const select = (tower) => towers.forEach((t) => {
    t.setAttribute('aria-pressed', t === tower);
    $('panel-' + t.dataset.id).hidden = t !== tower;
  });
  const filter = () => {
    const hits = towers.filter((t) =>
      (!area.value || t.dataset.area === area.value) &&
      (!size.value || t.dataset.sizes.split(' ').includes(size.value)));
    towers.forEach((t) => t.classList.toggle('miss', !hits.includes(t)));
    $('no-match').hidden = hits.length > 0;
    $('show').textContent = !hits.length ? 'Compare all buildings'
      : hits.length === 1 ? 'Show 1 building' : `Show ${hits.length} buildings`;
    if (hits.length && !hits.some((t) => t.getAttribute('aria-pressed') === 'true')) select(hits[0]);
  };
  // The building under the cursor is selected. A click holds it, so the cursor can cross other buildings to reach its details.
  let held = false, wait;
  towers.forEach((t) => {
    t.addEventListener('click', () => { clearTimeout(wait); held = true; select(t); });
    t.addEventListener('pointerenter', (e) => {
      if (e.pointerType !== 'mouse' || held) return;
      wait = setTimeout(() => select(t), 70);
    });
    t.addEventListener('pointerleave', () => clearTimeout(wait));
  });
  document.querySelector('.towers').addEventListener('pointerleave', () => { held = false; });
  area.addEventListener('change', filter);
  size.addEventListener('change', filter);
  $('clear').addEventListener('click', () => { area.value = size.value = ''; filter(); });
  }

  // Enquiry: writes an email for the visitor to send, as the site has no form service
  if ($('enquiry')) {
  const form = $('enquiry'), name = $('q-name'), phone = $('q-phone'), building = $('q-building');
  document.querySelectorAll('[data-visit]').forEach((a) =>
    a.addEventListener('click', () => { building.value = a.dataset.visit; $('q-ready').hidden = true; }));
  const asked = new URLSearchParams(location.search).get('building');
  if ([...building.options].some((o) => o.value === asked)) building.value = asked;
  form.addEventListener('input', () => { $('q-ready').hidden = true; });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const missing = [name, phone].filter((f) => !f.value.trim());
    [name, phone].forEach((f) => f.setAttribute('aria-invalid', missing.includes(f)));
    $('q-error').hidden = !missing.length;
    $('q-ready').hidden = !!missing.length;
    if (missing.length) return missing[0].focus();
    const body = `Name: ${name.value.trim()}\nPhone: ${phone.value.trim()}\nBuilding: ${building.value}\n\n${$('q-note').value.trim()}`;
    $('q-mail').href = 'mailto:info@elegant.com.bd?subject=' + encodeURIComponent('Building visit: ' + building.value) +
      '&body=' + encodeURIComponent(body);
  });
  }

  // Photos open large: the gallery's links, and the photos on a building page
  const filters = [...document.querySelectorAll('.filters button')], items = [...document.querySelectorAll('.photos li')];
  filters.forEach((f) => f.addEventListener('click', () => {
    filters.forEach((o) => o.setAttribute('aria-pressed', o === f));
    items.forEach((i) => { i.hidden = !!f.dataset.f && i.dataset.b !== f.dataset.f; });
  }));
  document.querySelectorAll('.story img, .photo-row img').forEach((img) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'zoom';
    button.dataset.name = 'View larger';
    button.setAttribute('aria-label', `View larger: ${img.alt}`);
    img.replaceWith(button);
    button.append(img);
  });
  const openers = [...document.querySelectorAll('.photos a, .zoom')];
  if (openers.length) {
    let viewer = document.querySelector('.viewer');
    if (!viewer) {
      viewer = document.createElement('dialog');
      viewer.className = 'viewer';
      viewer.setAttribute('aria-label', 'Photo');
      viewer.innerHTML = '<img alt=""><div class="viewer-bar"><p></p><button type="button" data-go="-1">Previous</button><button type="button" data-go="1">Next</button><button type="button" data-close>Close</button></div>';
      document.body.append(viewer);
    }
    const big = viewer.querySelector('img'), text = viewer.querySelector('p');
    let at = 0;
    const visible = () => openers.filter((o) => !o.closest('[hidden]'));
    // The largest file listed for a photo
    const largest = (img) => (img.srcset || img.src).split(',').pop().trim().split(' ')[0];
    const view = (n) => {
      const list = visible();
      at = (n + list.length) % list.length;
      const img = list[at].querySelector('img');
      big.src = list[at].href || largest(img);
      big.alt = img.alt;
      text.textContent = `${img.alt} (${at + 1} of ${list.length})`;
    };
    openers.forEach((o) => o.addEventListener('click', (e) => {
      if (e.ctrlKey || e.metaKey || e.shiftKey) return;
      e.preventDefault();
      view(visible().indexOf(o));
      viewer.showModal();
    }));
    viewer.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => view(at + Number(b.dataset.go))));
    viewer.querySelector('[data-close]').addEventListener('click', () => viewer.close());
    viewer.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') view(at + 1);
      if (e.key === 'ArrowLeft') view(at - 1);
    });
  }

  // A soft red light behind the page, a little behind the cursor (the admin page has the same one)
  if (matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)').matches) {
    const glow = document.createElement('div');
    glow.className = 'glow';
    glow.setAttribute('aria-hidden', 'true');
    document.body.append(glow);
    let x = innerWidth / 2, y = innerHeight / 3, toX = x, toY = y, frame = 0;
    const follow = () => {
      x += (toX - x) * .11; y += (toY - y) * .11;
      glow.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      frame = Math.abs(toX - x) + Math.abs(toY - y) > .5 ? requestAnimationFrame(follow) : 0;
    };
    addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      toX = e.clientX; toY = e.clientY;
      if (!glow.classList.contains('on')) { x = toX; y = toY; glow.classList.add('on'); }
      if (!frame) frame = requestAnimationFrame(follow);
    });
    document.documentElement.addEventListener('pointerleave', () => glow.classList.remove('on'));
  }
})();
