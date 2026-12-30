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

  // Floor comparison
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
  towers.forEach((t) => t.addEventListener('click', () => select(t)));
  area.addEventListener('change', filter);
  size.addEventListener('change', filter);
  $('clear').addEventListener('click', () => { area.value = size.value = ''; filter(); });

  // Enquiry: writes an email for the visitor to send, as the site has no form service
  const form = $('enquiry'), name = $('q-name'), phone = $('q-phone'), building = $('q-building');
  document.querySelectorAll('[data-visit]').forEach((a) =>
    a.addEventListener('click', () => { building.value = a.dataset.visit; $('q-ready').hidden = true; }));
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
})();
