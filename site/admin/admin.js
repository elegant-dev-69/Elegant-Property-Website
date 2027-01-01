// The admin page. It has no server of its own: the access key is a GitHub key, and GitHub checks
// it on every request. Publishing saves the building's details and photos to the repository,
// and the deploy workflow then rebuilds the website (see tools/build.js).
import { buildingPage, esc, floorsText, largest, nextLink, photoUrl, problems, readEmbed, sizeText, slugOf } from './render.js';

const OWNER = 'elegant-dev-69', REPO = 'Elegant-Property-Website', BRANCH = 'main';
const API = `https://api.github.com/repos/${OWNER}/${REPO}`, KEY = 'elegant-admin-key';
const COMMON = ['Central air conditioning', 'Full generator backup', 'Building management system', '24-hour security and CCTV', 'High-speed lifts', 'Car parking', 'Reception lobby', 'Prayer room', 'RAJUK-approved'];
const $ = (id) => document.getElementById(id);
const wait = (ms) => new Promise((done) => setTimeout(done, ms));

let key = '', builtIn = [], added = [], current = null, photos = [], dirty = false, busy = false;
let live = null; // which version of each added building the website has now, or null if that is unknown

// ---- Drawn buildings: one line for each storey, and paler lines for the basements

const PHOTOS = { 'elegant-square': 'es-corner', 'aj-heights': 'aj-aerial', 'elegant-heights': 'eh-aerial', 'elegant-tower': 'et-front', 'anj-heights': 'anj-tall' };
const storeysOf = (up, down = 0) => Array.from({ length: up + down }, (_, i) => `<i${i < up ? ` style="--k:${up - i - 1}"` : ` class="low" style="--k:${i - up}"`}></i>`).join('');
// The five buildings at their real heights, for the sign-in page
$('skyline').innerHTML = [[6, 50], [15, 100], [15, 47], [8, 50], [13, 24]].map(([up, w], n) => `<div style="--w:${w};--n:${n}">${storeysOf(up)}</div>`).join('');
// Only the storeys that were added are new elements, so only they move
const drawModel = (el, up, down, width) => {
  let base = el.querySelector('.up');
  if (!base) { el.innerHTML = '<div class="up"></div><div class="down"></div>'; base = el.firstElementChild; }
  el.style.setProperty('--w', `${width}%`);
  el.style.setProperty('--cell', `${Math.min(14, 240 / Math.max(up, 1)) / 16}rem`);
  [[base, up], [el.lastElementChild, down]].forEach(([box, n]) => {
    while (box.children.length > n) box.lastElementChild.remove();
    while (box.children.length < n) box.append(document.createElement('i'));
  });
};
const REQUIRED = ['name', 'area', 'address', 'line', 'floors', 'sizeMin', 'heading', 'about', 'photos'];
const drawSide = () => {
  const b = read(), whole = (n, max) => Number.isInteger(n) && n >= 0 ? Math.min(n, max) : 0;
  const up = b.floors === undefined ? 0 : whole(b.floors, 40) + 1, size = b.sizeMin > 0 ? largest(b) : 0;
  drawModel($('model'), up, whole(b.basements, 6), size ? Math.max(24, Math.min(100, Math.round(size / 90))) : 50);
  $('model').classList.toggle('empty', !up);
  $('side-name').textContent = b.name || 'New building';
  $('side-size').textContent = [up ? floorsText(b) : 'Enter the floors to see it rise', size ? sizeText(b).toLowerCase() : ''].filter(Boolean).join(', ');
  const wrong = new Set(problems(b).map(([field]) => field)), done = REQUIRED.filter((f) => !wrong.has(f)).length;
  $('filled').textContent = done === REQUIRED.length ? 'Every required answer is filled in.' : `${done} of ${REQUIRED.length} required answers filled in`;
  $('filled-bar').style.transform = `scaleX(${done / REQUIRED.length})`;
};

// ---- GitHub

class Refused extends Error {}
const api = async (path, options = {}) => {
  let res;
  try {
    res = await fetch(API + path, {
      method: options.method || 'GET', cache: 'no-store', body: options.body && JSON.stringify(options.body),
      headers: { Accept: options.raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json', Authorization: `Bearer ${key}`, 'X-GitHub-Api-Version': '2022-11-28' },
    });
  } catch { throw new Error('GitHub could not be reached. Check your internet connection and try again.'); }
  if (res.status === 401) throw new Refused('GitHub did not accept this key. It may be mistyped, deleted or expired.');
  if (res.status === 404 && options.missing !== undefined) return options.missing;
  if (!res.ok) {
    const error = new Error(res.status === 403 || res.status === 404
      ? 'This key cannot change the website. Make a new one with access to Elegant-Property-Website and the Contents permission set to “Read and write”.'
      : `GitHub answered with an error (${res.status}). Try again in a minute.`);
    error.status = res.status;
    throw error;
  }
  return res.json();
};

const published = async () => {
  const res = await fetch(`published.json?${Date.now()}`, { cache: 'no-store' });
  if (!res.ok) throw new Error('unknown');
  return res.json();
};
const load = async () => {
  const [dirs, files] = await Promise.all([
    api(`/contents/site/buildings?ref=${BRANCH}`), api(`/contents/data/buildings?ref=${BRANCH}`, { missing: [] })]);
  builtIn = dirs.filter((d) => d.type === 'dir').map((d) => d.name);
  added = await Promise.all(files.filter((f) => f.name.endsWith('.json')).map((f) => api(`/contents/data/buildings/${f.name}?ref=${BRANCH}`, { raw: true })));
  live = await published().catch(() => null);
  added.sort((a, b) => String(a.created).localeCompare(String(b.created)));
};

// One commit with every change, on top of whatever is on the website now
const commit = async (message, changes) => {
  for (let attempt = 1; ; attempt += 1) {
    const head = (await api(`/git/ref/heads/${BRANCH}`)).object.sha;
    const base = (await api(`/git/commits/${head}`)).tree.sha;
    const tree = await api('/git/trees', { method: 'POST', body: { base_tree: base, tree: changes } });
    const made = await api('/git/commits', { method: 'POST', body: { message, tree: tree.sha, parents: [head] } });
    try { return await api(`/git/refs/heads/${BRANCH}`, { method: 'PATCH', body: { sha: made.sha, force: false } }); }
    catch (e) { if (e.status !== 422 || attempt === 3) throw e; }
  }
};
const entry = (path, sha) => ({ path, mode: '100644', type: 'blob', sha });
const photoFiles = (b) => b.photos.flatMap((p) => p.widths.map((w) => `site/assets/img/buildings/${b.slug}/${p.file}-${w}.${p.ext}`));

// ---- Views

const view = (name) => {
  ['signin', 'list', 'form', 'progress'].forEach((v) => { $('view-' + v).hidden = v !== name; });
  $('sign-out').hidden = name === 'signin';
  scrollTo(0, 0);
};
const say = (el, message) => { el.textContent = message || ''; el.hidden = !message; };

const signOut = (message) => {
  key = ''; dirty = false;
  sessionStorage.removeItem(KEY); localStorage.removeItem(KEY);
  $('key').value = '';
  say($('signin-error'), message);
  view('signin');
};

const showList = (notice) => {
  current = null; dirty = false;
  say($('list-notice'), notice);
  const title = (slug) => slug.split('-').map((w) => w === 'aj' || w === 'anj' ? w.toUpperCase() : w[0].toUpperCase() + w.slice(1)).join(' ');
  const LIVE = '<span class="tag live">Live</span>';
  const row = (slug, photo, name, tag, line, edit, n) => `<li style="--k:${n}"><div class="thumb">${photo ? `<img src="${esc(photo)}" alt="">` : ''}${tag}</div><div><b>${esc(name)}</b><span>${line}</span></div><div class="row-links">${edit}<a href="/buildings/${esc(slug)}/" target="_blank" rel="noopener">See page</a></div></li>`;
  $('rows').innerHTML = added.map((b, i) => row(b.slug, photoUrl(b, b.photos[0]), b.name, b.draft ? '<span class="tag">Draft</span>' : !live || live[b.slug] === b.updated ? LIVE : '<span class="tag">Updating</span>',
    `${esc(b.area)}. ${floorsText(b)}, ${sizeText(b).toLowerCase()}.`, `<button type="button" class="button button-dark" data-edit="${i}">Edit</button>`, i)).join('') +
    builtIn.map((s, i) => row(s, PHOTOS[s] && `/assets/img/${PHOTOS[s]}-1280.webp`, title(s), LIVE, 'Part of the original site, so it cannot be edited here.', '', added.length + i)).join('');
  const drafts = added.filter((b) => b.draft).length;
  $('count').textContent = `${builtIn.length + added.length - drafts} on the website${drafts ? `, ${drafts} ${drafts === 1 ? 'draft' : 'drafts'}` : ''}`;
  view('list');
};

const open = async () => {
  await load();
  showList();
};

$('signin').addEventListener('submit', async (e) => {
  e.preventDefault();
  const button = e.submitter || e.target.querySelector('button');
  key = $('key').value.trim();
  if (!key) return say($('signin-error'), 'Paste your access key.');
  if (!/^[\x21-\x7e]+$/.test(key)) return say($('signin-error'), 'This does not look like an access key. Copy it from GitHub again.');
  button.disabled = true; button.textContent = 'Checking…';
  say($('signin-error'));
  try {
    // Saving an empty file that nothing points to proves that the key can write
    await api('/git/blobs', { method: 'POST', body: { content: '', encoding: 'utf-8' } });
    await open();
    ($('remember').checked ? localStorage : sessionStorage).setItem(KEY, key);
    $('key').value = '';
  } catch (error) { key = ''; say($('signin-error'), error.message); }
  button.disabled = false; button.textContent = 'Sign in';
});
$('sign-out').addEventListener('click', () => { if (!busy) signOut(); });
$('make-key').href = 'https://github.com/settings/personal-access-tokens/new?' + new URLSearchParams({
  name: 'Elegant Property website admin', description: 'Signs in to elegantproperty.org/admin', target_name: OWNER, expires_in: '365', contents: 'write' });

// ---- Form

const TEXT = ['name', 'area', 'address', 'line', 'heading', 'about', 'landmark', 'mapLink', 'mapEmbed'];
const NUMBERS = ['floors', 'basements', 'lifts', 'sizeMin', 'sizeMax'];

$('common').innerHTML = COMMON.map((f) => `<label class="check"><input type="checkbox" value="${f}"> ${f}</label>`).join('');

const showUrl = () => {
  const slug = current?.slug || slugOf($('name').value);
  $('url').textContent = slug ? `elegantproperty.org/buildings/${slug}/` : '';
};

const showForm = (b) => {
  current = b; dirty = false;
  $('building').reset();
  $('form-title').textContent = b ? `Edit ${b.name}` : 'Add a building';
  $('draft').textContent = b && !b.draft ? 'Change to a draft' : 'Save as draft';
  $('publish').textContent = b && !b.draft ? 'Publish the changes' : 'Publish to the website';
  $('remove').hidden = !b;
  [...TEXT, ...NUMBERS].forEach((id) => { $(id).value = b?.[id] ?? ''; });
  const features = b?.features || [];
  $('common').querySelectorAll('input').forEach((c) => { c.checked = features.includes(c.value); });
  $('more').value = features.filter((f) => !COMMON.includes(f)).join('\n');
  $('hero').checked = b?.hero !== false;
  photos.forEach((p) => p.blobs && URL.revokeObjectURL(p.preview));
  photos = (b?.photos || []).map((p) => ({ ...p }));
  clearErrors(); say($('form-error')); say($('wording')); $('photo-status').textContent = '';
  showUrl(); drawPhotos(); $('model').textContent = ''; drawSide(); view('form');
};

const read = () => {
  const b = { slug: current?.slug || slugOf($('name').value) };
  TEXT.forEach((id) => { b[id] = $(id).value.trim(); });
  b.mapEmbed = readEmbed(b.mapEmbed);
  NUMBERS.forEach((id) => {
    const field = $(id);
    b[id] = field.value.trim() === '' ? (field.validity.badInput ? NaN : undefined) : Number(field.value);
  });
  if (b.basements === undefined && !$('basements').validity.badInput) b.basements = 0;
  b.features = [...new Set([...[...$('common').querySelectorAll(':checked')].map((c) => c.value), ...$('more').value.split('\n').map((f) => f.trim()).filter(Boolean)])];
  b.hero = $('hero').checked;
  b.photos = photos;
  return b;
};

const clearErrors = () => {
  document.querySelectorAll('#building [data-field] > .error').forEach((e) => e.remove());
  document.querySelectorAll('#building [aria-invalid]').forEach((e) => { e.removeAttribute('aria-invalid'); e.removeAttribute('aria-describedby'); });
};
const check = (b) => {
  const wrong = problems(b);
  if (!current && [...builtIn, ...added.map((a) => a.slug)].includes(b.slug)) wrong.unshift(['name', 'A building with this name is already on the website.']);
  clearErrors();
  const seen = new Set();
  wrong.forEach(([field, message]) => {
    if (seen.has(field)) return;
    seen.add(field);
    const box = document.querySelector(`[data-field="${field}"]`), note = document.createElement('p');
    note.className = 'error'; note.id = `${field}-error`; note.textContent = message;
    box.append(note);
    const input = $(field === 'photos' ? 'files' : field === 'features' ? 'more' : field);
    input.setAttribute('aria-invalid', 'true'); input.setAttribute('aria-describedby', note.id);
  });
  say($('form-error'), seen.size ? `${seen.size === 1 ? 'One answer needs' : `${seen.size} answers need`} your attention.` : '');
  if (seen.size) { const first = document.querySelector('#building [aria-invalid]'); first.focus({ preventScroll: true }); first.closest('[data-field]').scrollIntoView({ block: 'center' }); }
  return !seen.size;
};

const form = $('building');
form.addEventListener('input', (e) => {
  dirty = true; showUrl(); drawSide();
  if (e.target.hasAttribute('aria-invalid')) { $(e.target.getAttribute('aria-describedby'))?.remove(); e.target.removeAttribute('aria-invalid'); e.target.removeAttribute('aria-describedby'); }
  if (!document.querySelector('#building [aria-invalid]')) say($('form-error'));
  const b = read(), words = [b.line, b.heading, b.about, b.landmark, ...b.features].join(' ');
  const found = /\b(for rent|to let|to-let|for sale|rent|price|bdt|taka)\b|৳/i.exec(words);
  say($('wording'), found && `You wrote “${found[0]}”. The rest of the website never mentions prices, rent or sale, so you may want to leave it out.`);
});
addEventListener('beforeunload', (e) => { if (dirty || busy) e.preventDefault(); });
$('add').addEventListener('click', () => showForm(null));
$('back').addEventListener('click', () => showList());
$('rows').addEventListener('click', (e) => { const b = e.target.closest('[data-edit]'); if (b) showForm(added[b.dataset.edit]); });

// ---- Photos

const drawPhotos = () => {
  $('shots').innerHTML = photos.map((p, i) => `<li data-i="${i}"><img src="${esc(photoUrl({ slug: current?.slug }, p, 640))}" alt="">
    <div><label for="alt-${i}">${i === 0 ? 'Main photo' : `Photo ${i + 1}`}: what does it show? <span>optional</span></label>
    <input id="alt-${i}" maxlength="200" value="${esc(p.alt)}" placeholder="The front of the building at night">
    <label for="credit-${i}">Photo credit <span>optional</span></label><input id="credit-${i}" data-key="credit" maxlength="300" value="${esc(p.credit)}" placeholder="Only if someone else took it: name, licence and web address">
    <div class="tools"><button type="button" class="link" data-do="first"${i ? '' : ' disabled'}>Make main</button><button type="button" class="link" data-do="up"${i ? '' : ' disabled'}>Move up</button><button type="button" class="link" data-do="down"${i < photos.length - 1 ? '' : ' disabled'}>Move down</button><button type="button" class="link danger" data-do="cut">Remove</button></div></div></li>`).join('');
};
$('shots').addEventListener('input', (e) => { photos[e.target.closest('li').dataset.i][e.target.dataset.key || 'alt'] = e.target.value; });
$('shots').addEventListener('click', (e) => {
  const action = e.target.closest('[data-do]')?.dataset.do;
  if (!action) return;
  const i = Number(e.target.closest('li').dataset.i), [p] = photos.splice(i, 1);
  if (action === 'first') photos.unshift(p);
  if (action === 'up') photos.splice(i - 1, 0, p);
  if (action === 'down') photos.splice(i + 1, 0, p);
  if (action === 'cut' && p.blobs) URL.revokeObjectURL(p.preview);
  dirty = true; drawPhotos(); drawSide();
});

// Makes up to three sizes of a photo. Drawing it again also drops the place and time a phone stores in it.
const shrink = async (file) => {
  const source = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const sizes = [640, 1280, 1920].filter((w) => w < source.width);
  if (sizes.length < 3) sizes.push(source.width);
  const photo = { file: [...crypto.getRandomValues(new Uint8Array(5))].map((n) => n.toString(16).padStart(2, '0')).join(''), ext: 'webp', widths: sizes, blobs: {}, alt: '' };
  for (const width of sizes) {
    const canvas = document.createElement('canvas');
    canvas.width = width; canvas.height = Math.max(1, Math.round(source.height * width / source.width));
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
    const save = (type) => new Promise((done) => canvas.toBlob(done, type, .82));
    let blob = photo.ext === 'webp' ? await save('image/webp') : null;
    if (blob?.type !== 'image/webp') { photo.ext = 'jpg'; blob = await save('image/jpeg'); } // Safari cannot write WebP
    photo.blobs[width] = blob; photo.width = width; photo.height = canvas.height;
  }
  source.close();
  photo.preview = URL.createObjectURL(photo.blobs[photo.width]);
  return photo;
};
const addFiles = async (files) => {
  const failed = [], target = current;
  $('publish').disabled = $('draft').disabled = true;
  for (const [i, file] of files.entries()) {
    if (photos.length >= 12) { failed.push('Only 12 photos fit, so the rest were left out.'); break; }
    $('photo-status').textContent = `Preparing photo ${i + 1} of ${files.length}…`;
    try {
      const photo = await shrink(file);
      if (target !== current || $('view-form').hidden) break;
      photos.push(photo); dirty = true; drawPhotos(); drawSide();
      $('photos-error')?.remove(); $('files').removeAttribute('aria-invalid');
      if (!document.querySelector('#building [aria-invalid]')) say($('form-error'));
    } catch { failed.push(`“${file.name}” could not be opened. Save it as a JPG and try again.`); }
  }
  $('photo-status').textContent = failed.join(' ');
  $('publish').disabled = $('draft').disabled = false;
};
$('files').addEventListener('change', (e) => { const files = [...e.target.files]; e.target.value = ''; addFiles(files); });
// Photos can be dropped anywhere on the form, and a near miss must not open the file in the browser
addEventListener('dragover', (e) => { e.preventDefault(); $('drop').classList.toggle('over', !$('view-form').hidden); });
addEventListener('dragleave', (e) => { if (!e.relatedTarget) $('drop').classList.remove('over'); });
addEventListener('drop', (e) => {
  if (!e.dataTransfer.files.length) return;
  e.preventDefault(); $('drop').classList.remove('over');
  if (!$('view-form').hidden && !$('publish').disabled) addFiles([...e.dataTransfer.files]);
});

// ---- Preview

$('preview').addEventListener('click', async () => {
  const b = read();
  if (!check(b)) return;
  try {
    const shell = await (await fetch('/buildings/anj-heights/')).text();
    $('preview-box').querySelector('iframe').srcdoc = buildingPage(shell, b, nextLink({ slug: 'elegant-square', name: 'Elegant Square', area: 'Gulshan Avenue' }));
    $('preview-box').showModal();
  } catch { say($('form-error'), 'The preview could not be made. Check your internet connection and try again.'); }
});
$('preview-close').addEventListener('click', () => $('preview-box').close());

// ---- Publish

const progress = (title, message, part) => {
  if (title) $('progress-title').textContent = title;
  $('progress-text').textContent = message;
  $('meter').firstElementChild.style.width = `${part}%`;
  // The same building goes up while the work is done
  const all = 15, [up] = $('rising').children;
  [...up.children].forEach((floor, i) => floor.classList.toggle('built', (i + 1) / all <= part / 100));
};
const base64 = (blob) => new Promise((done, fail) => {
  const reader = new FileReader();
  reader.onload = () => done(reader.result.split(',')[1]); reader.onerror = () => fail(new Error('A photo could not be read. Remove it and add it again.'));
  reader.readAsDataURL(blob);
});

const startWork = (title, message) => {
  busy = true; $('see').hidden = $('done').hidden = true; $('meter').hidden = false;
  $('rising').textContent = ''; drawModel($('rising'), 15, 2, 60);
  view('progress'); progress(title, message, 4); $('progress-title').focus();
};
// The website rebuilds after the save. published.json says which version of each building is live.
const untilLive = async (slug, updated) => {
  for (let i = 0; i < 60; i += 1) {
    await wait(5000);
    progress('', 'Saved. The website is updating, which usually takes one or two minutes. You can close this page.', Math.min(96, 60 + i * 1.5));
    try {
      live = await published();
      if (live[slug] === updated) return true;
    } catch { /* ask again */ }
  }
  return false;
};
const finish = (title, message, slug) => {
  progress(title, message, 100);
  $('meter').hidden = true; $('done').hidden = false;
  if (slug) { $('see').href = `/buildings/${slug}/?${Date.now()}`; $('see').hidden = false; }
  $('progress-title').focus();
};
const failed = (error) => {
  busy = false;
  if (error instanceof Refused) return signOut(error.message);
  view('form'); say($('form-error'), `${error.message} Nothing was published, and your answers are still here.`);
  $('form-error').scrollIntoView({ block: 'center' });
};
const SLOW = 'Your changes are saved, but the website is taking longer than usual to update. Look again in ten minutes. If nothing has changed, ask Claude to check the last deployment.';

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (busy || $('publish').disabled) return;
  const b = read();
  b.draft = e.submitter?.value === 'draft';
  if (!check(b)) return;
  const now = new Date().toISOString(), old = current;
  startWork(b.draft ? `Saving ${b.name} as a draft` : `Publishing ${b.name}`, 'Saving the photos…');
  try {
    const uploads = photos.filter((p) => p.blobs).flatMap((p) => p.widths.map((w) => [p, w]));
    const changes = [];
    for (const [i, [p, w]] of uploads.entries()) {
      progress('', `Saving the photos, ${i + 1} of ${uploads.length}…`, 5 + 45 * i / uploads.length);
      const blob = await api('/git/blobs', { method: 'POST', body: { content: await base64(p.blobs[w]), encoding: 'base64' } });
      changes.push(entry(`site/assets/img/buildings/${b.slug}/${p.file}-${w}.${p.ext}`, blob.sha));
    }
    const saved = { ...b, photos: photos.map(({ file, ext, widths, width, height, alt, credit }) => ({ file, ext, widths, width, height, alt: (alt || '').trim(), credit: (credit || '').trim() })), created: old?.created || now, updated: now };
    if (old) { const kept = new Set(photoFiles(saved)); photoFiles(old).filter((f) => !kept.has(f)).forEach((f) => changes.push(entry(f, null))); }
    changes.push({ path: `data/buildings/${b.slug}.json`, mode: '100644', type: 'blob', content: JSON.stringify(saved, null, 2) + '\n' });
    progress('', 'Saving the details…', 54);
    await commit(`${old ? 'Update' : 'Add'} ${b.name}${b.draft ? ' as a draft' : ''} from the admin page`, changes);
    dirty = false; busy = false;
    added = old ? added.map((a) => a.slug === b.slug ? saved : a) : [...added, saved];
    if (await untilLive(b.slug, now)) finish(...(b.draft ? [`${b.name} is saved as a draft`, 'Its page is ready, and nothing else on the website mentions it.', b.slug] : [`${b.name} is live`, 'It is on its own page, the homepage, the buildings page, the gallery and the contact form.', b.slug]));
    else finish(`${b.name} is saved`, SLOW);
  } catch (error) { failed(error); }
});

$('remove').addEventListener('click', () => { $('remove-title').textContent = `Remove ${current.name}?`; $('remove-box').showModal(); });
$('remove-no').addEventListener('click', () => $('remove-box').close());
$('remove-yes').addEventListener('click', async () => {
  $('remove-box').close();
  const b = current;
  startWork(`Removing ${b.name}`, 'Saving…');
  try {
    await commit(`Remove ${b.name} from the admin page`, [...photoFiles(b), `data/buildings/${b.slug}.json`].map((f) => entry(f, null)));
    dirty = false; busy = false;
    added = added.filter((a) => a.slug !== b.slug);
    if (await untilLive(b.slug, undefined)) finish(`${b.name} is removed`, 'It is no longer on the website.');
    else finish(`${b.name} is removed`, SLOW);
  } catch (error) { failed(error); }
});
$('done').addEventListener('click', () => showList());

// ---- A soft red light that follows the cursor, a little behind it

if (matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)').matches) {
  const glow = $('glow');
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

// ---- Start

if (window.top !== window.self) document.body.textContent = ''; // never run inside another site's page
else {
  key = sessionStorage.getItem(KEY) || localStorage.getItem(KEY) || '';
  if (key) open().catch((error) => { if (error instanceof Refused) signOut(error.message); else { view('signin'); say($('signin-error'), error.message); } });
  else view('signin');
}
