// Turns the details of one building into HTML. Used by tools/build.js to make the
// website, and by the admin page to check the form and show a preview.

export const ORIGIN = 'https://elegantproperty.org';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const slugOf = (name) => String(name ?? '').normalize('NFKD').toLowerCase()
  .replace(/[\u0300-\u036f'’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

const num = (n) => Number(n).toLocaleString('en-US');
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const paragraphs = (s) => String(s).split(/\n+/).map((p) => p.trim()).filter(Boolean);
const clip = (s, max) => s.length <= max ? s : s.slice(0, max - 1).replace(/\s+\S*$/, '') + '…';

export const largest = (b) => Math.max(b.sizeMin, b.sizeMax || 0);
export const storeys = (b) => b.floors + 1;
export const sizeShort = (b) => b.sizeMax > b.sizeMin ? `${num(b.sizeMin)} to ${num(b.sizeMax)} sft` : `${num(b.sizeMin)} sft`;
export const sizeText = (b) => `About ${sizeShort(b)}`;
export const floorsText = (b) => b.floors ? `Ground and ${plural(b.floors, 'upper floor', 'upper floors')}` : 'Ground floor only';
export const liftsText = (b) => b.lifts ? plural(b.lifts, 'lift', 'lifts') : '';
export const basementsText = (b) => b.basements ? plural(b.basements, 'basement level', 'basement levels') : '';

// The three groups in the homepage's floor size menu
const group = (sft) => sft < 3000 ? 0 : sft <= 6000 ? 1 : 2;
export const sizeGroups = (b) => ['s', 'm', 'l'].slice(group(b.sizeMin), group(largest(b)) + 1).join(' ');

export const mapLink = (b) => b.mapLink ||
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${b.name} ${b.address}`)}`;
export const mapEmbed = (b) => b.mapEmbed ||
  `https://www.google.com/maps?q=${encodeURIComponent(`${b.name}, ${b.address}`)}&z=16&output=embed`;

// Accepts the whole <iframe> code from Google Maps, or only its address
export const readEmbed = (text) => {
  const src = (/src\s*=\s*["']([^"']+)["']/i.exec(text) || [, String(text ?? '').trim()])[1].replace(/&amp;/g, '&');
  return src;
};

const isInt = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;
const text = (s, max) => typeof s === 'string' && s.trim().length > 0 && s.length <= max;
const optional = (s, max) => s === undefined || s === '' || (typeof s === 'string' && s.length <= max);

// Returns [field, message] for everything that has to be put right
export const problems = (b) => {
  const out = [], need = (ok, field, message) => { if (!ok) out.push([field, message]); };
  need(text(b.name, 60) && slugOf(b.name), 'name', 'Enter the building name, in English letters, up to 60 characters.');
  need(text(b.area, 40), 'area', 'Enter the area, such as Banani.');
  need(text(b.address, 160), 'address', 'Enter the full address.');
  need(text(b.line, 120), 'line', 'Write one short sentence, up to 120 characters.');
  need(isInt(b.floors, 0, 40), 'floors', 'Enter the number of floors above the ground floor, from 0 to 40.');
  need(isInt(b.basements, 0, 6), 'basements', 'Enter the number of basement levels, from 0 to 6.');
  need(b.lifts === undefined || isInt(b.lifts, 0, 30), 'lifts', 'Enter the number of lifts, or leave this empty.');
  need(isInt(b.sizeMin, 100, 200000), 'sizeMin', 'Enter the floor size in sft, as a number.');
  need(b.sizeMax === undefined || (isInt(b.sizeMax, 100, 200000) && b.sizeMax >= b.sizeMin), 'sizeMax', 'This must be a number no smaller than the smallest floor.');
  need(text(b.heading, 90), 'heading', 'Write a heading, up to 90 characters.');
  need(text(b.about, 2500), 'about', 'Write a few sentences about the building.');
  need(Array.isArray(b.features) && b.features.length <= 14 && b.features.every((f) => text(f, 90)), 'features', 'Use up to 14 features, each under 90 characters.');
  need(optional(b.landmark, 200), 'landmark', 'Keep the directions under 200 characters.');
  need(!b.mapLink || (/^https:\/\/(maps\.app\.goo\.gl|www\.google\.com\/maps|maps\.google\.com|goo\.gl\/maps)\//.test(b.mapLink) && b.mapLink.length < 1500), 'mapLink', 'Paste a Google Maps link that starts with https://, or leave this empty.');
  const embed = b.mapEmbed || '';
  need(!embed || (/^https:\/\/www\.google\.com\/maps\/embed\?pb=[^\s"'<>]+$/.test(embed) && embed.length < 2500), 'mapEmbed', 'Paste the code from Google Maps: Share, then “Embed a map”, then “Copy HTML”. Or leave this empty.');
  const zoom = Number((/!1d([\d.]+)/.exec(embed) || [])[1]);
  need(!(zoom > 40000), 'mapEmbed', 'This map is zoomed out too far to show the building. Zoom in to street level in Google Maps and copy the code again, or leave this empty.');
  need(b.draft === undefined || typeof b.draft === 'boolean', 'name', 'The draft setting could not be read.');
  need(Array.isArray(b.photos) && b.photos.length > 0 && b.photos.length <= 12, 'photos', 'Add between 1 and 12 photos.');
  (b.photos || []).forEach((p) => need(
    /^[a-z0-9-]+$/.test(p.file) && /^(webp|jpg)$/.test(p.ext) && Array.isArray(p.widths) && p.widths.length > 0 &&
    p.widths.every((w) => isInt(w, 1, 1920)) && isInt(p.width, 1, 1920) && isInt(p.height, 1, 8000) && optional(p.alt, 200) && optional(p.credit, 300),
    'photos', 'One of the photos could not be read. Remove it and add it again.'));
  return out;
};

export const photoPath = (b, p, w) => `/assets/img/buildings/${b.slug}/${p.file}-${w}.${p.ext}`;
export const photoUrl = (b, p, max = 1280) => p.preview || photoPath(b, p, Math.max(...p.widths.filter((w) => w <= max), p.widths[0]));
const photoAlt = (b, p) => p.alt?.trim() || `${b.name} in ${b.area}`;
const srcset = (b, p) => p.preview ? '' : p.widths.map((w) => `${photoPath(b, p, w)} ${w}w`).join(', ');

export const img = (b, p, sizes, extra = 'loading="lazy"', alt = photoAlt(b, p)) =>
  `<img src="${esc(photoUrl(b, p))}"${p.preview ? '' : ` srcset="${esc(srcset(b, p))}"`} sizes="${sizes}" width="${p.width}" height="${p.height}" alt="${esc(alt)}" ${extra} decoding="async">`;

export const slide = (b) => {
  const p = b.photos[0];
  return `<img data-srcset="${esc(srcset(b, p))}" sizes="(min-width: 861px) 100vw, 130vw" width="${p.width}" height="${p.height}" alt="${esc(photoAlt(b, p))}" decoding="async">`;
};
export const stop = (b) =>
  `<button type="button" class="stop" aria-label="Show ${esc(b.name)}, ${esc(b.area)}"><i></i><b>${esc(b.name)}</b><span>${esc(b.area)}</span></button>`;

export const tower = (b, scale) => `<button class="tower" type="button" data-id="${b.slug}" data-area="${esc(b.area)}" data-sizes="${sizeGroups(b)}" aria-pressed="false" aria-controls="panel-${b.slug}" style="--w:${(100 * largest(b) / scale).toFixed(1)}%;--up:${storeys(b)};--down:${b.basements}">
            <span class="above"><span class="bars"></span></span><span class="below"><span class="bars"></span></span>
            <span class="tower-name">${esc(b.name)}</span><span class="tower-size">${sizeShort(b)}</span>
          </button>`;

const list = (rows) => rows.filter(([, v]) => v).map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('');

export const panel = (b) => `<div class="panel" id="panel-${b.slug}" hidden>
            <h3>${esc(b.name)}</h3>
            <p>${esc(b.address)}</p>
            <dl>${list([['Floors', floorsText(b)], ['Floor size', sizeText(b)], ['Lifts', liftsText(b)], ['Below', basementsText(b)]])}</dl>
            <a class="button" href="#enquire" data-visit="${esc(b.name)}">Arrange a visit</a> <a class="more" href="/buildings/${b.slug}/">See ${esc(b.name)}</a>
          </div>`;

export const card = (b, size) => `<article class="card ${size}" id="${b.slug}">
            ${img(b, b.photos[0], size === 'full' ? '(min-width: 861px) 92vw, 130vw' : '(min-width: 861px) 60vw, 130vw')}
            <h3><a href="/buildings/${b.slug}/">${esc(b.name)}</a></h3>
            <p>${esc(b.line)}</p>
          </article>`;

const mapsAnchor = (b, cls = '') =>
  `<a${cls} href="${esc(mapLink(b))}" target="_blank" rel="noopener" aria-label="Open ${esc(b.name)} in Google Maps">Open in Maps</a>`;

export const address = (b) => `<li><h3>${esc(b.name)}</h3><address>${esc(b.address)}</address>${mapsAnchor(b)}</li>`;
export const place = (b, withMap) =>
  `<li><a href="/buildings/${b.slug}/">${esc(b.name)}</a><span>${esc(b.address)}</span>${withMap ? mapsAnchor(b, ' class="map"') : ''}${img(b, b.photos[0], '30vw', 'class="peek" loading="lazy"', '')}</li>`;
export const option = (b) => `<option>${esc(b.name)}</option>`;
export const footLink = (b) => `<a href="/buildings/${b.slug}/">${esc(b.name)}</a>`;

export const entry = (b) => `<li><a href="/buildings/${b.slug}/"><span class="shots">${img(b, b.photos[0], '(min-width: 861px) 60vw, 130vw')}${b.photos[1] ? img(b, b.photos[1], '(min-width: 861px) 60vw, 1px', 'class="later" loading="lazy"', '') : ''}</span><span class="entry"><b>${esc(b.name)}</b><span>${esc(b.area)}</span><span class="line">${esc(b.line)}</span><span class="size">${sizeText(b)}</span></span></a></li>`;
export const row = (b) => `<tr><th scope="row"><a href="/buildings/${b.slug}/">${esc(b.name)}</a></th><td>${esc(b.area)}</td><td>${sizeText(b)}</td><td>${floorsText(b)}</td><td>${liftsText(b) || 'Ask us'}</td><td>${basementsText(b) || 'None listed'}</td></tr>`;

export const galleryFilter = (b) => `<button type="button" aria-pressed="false" data-f="${b.slug}">${esc(b.name)}</button>`;
export const galleryItems = (b) => b.photos.map((p) =>
  `<li data-b="${b.slug}" style="--r:${(p.width / p.height).toFixed(3)}"><a href="${photoPath(b, p, Math.max(...p.widths))}" data-name="${esc(b.name)}">${img(b, p, '(min-width: 861px) 45vw, 100vw')}</a></li>`).join('\n        ');

export const nextLink = (b) => `<a class="next" href="/buildings/${b.slug}/"><span class="wrap">${b.photos ? img(b, b.photos[0], '(min-width: 861px) 45vw, 100vw') : ''}<span>Next building</span><b>${esc(b.name)}</b><span>${esc(b.area)}</span></span></a>`;

export const summary = (b) => clip(`${b.name} is a ${storeys(b)}-storey commercial building in ${b.area}, with floors of about ${sizeShort(b)}. ${b.line}`, 200);

export const placeSchema = (b) => ({
  '@type': 'Place', '@id': `${ORIGIN}/#${b.slug}`, name: b.name, url: `${ORIGIN}/buildings/${b.slug}/`, description: summary(b),
  image: ORIGIN + photoPath(b, b.photos[0], Math.max(...b.photos[0].widths)), hasMap: mapLink(b),
  address: { '@type': 'PostalAddress', streetAddress: b.address, addressLocality: 'Dhaka', addressCountry: 'BD' },
});
// "<" is escaped so that no text can close the script element
export const json = (data) => JSON.stringify(data, null, 1).replace(/</g, '\\u003c');

// A credit may hold one web address, which becomes its link
const credit = (text) => {
  const url = /https:\/\/[^\s"<>]+/.exec(text)?.[0], words = text.replace(url || '', '').trim();
  return url ? `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(words || url)}</a>` : esc(words);
};
const credits = (b) => {
  const list = [...new Set(b.photos.map((p) => p.credit?.trim()).filter(Boolean))];
  return list.length ? `<p class="wrap credits">${list.map(credit).join('. ')}</p>` : '';
};

const figure = (b, p) => `<figure style="--r:${(p.width / p.height).toFixed(3)}">${img(b, p, '(min-width: 861px) 60vw, 100vw')}</figure>`;

// One building page. `shell` is an existing building page, which supplies the header and footer.
export const buildingPage = (shell, b, next) => {
  const title = `${b.name}, ${b.area} | Elegant Property`, about = summary(b), url = `${ORIGIN}/buildings/${b.slug}/`;
  const share = ORIGIN + photoPath(b, b.photos[0], Math.max(...b.photos[0].widths.filter((w) => w <= 1280), b.photos[0].widths[0]));
  const visit = `/contact/?building=${encodeURIComponent(b.name)}#enquire`;
  const [lead, second, ...rest] = b.photos;
  const rows = [];
  for (let i = 0; i < rest.length; i += 3) rows.push(rest.slice(i, i + 3));
  const schema = { '@context': 'https://schema.org', '@graph': [placeSchema(b), { '@type': 'BreadcrumbList', itemListElement:
    [['Home', `${ORIGIN}/`], ['Buildings', `${ORIGIN}/buildings/`], [b.name, url]].map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item })) }] };
  const main = `<main id="main">${b.draft ? '\n    <p class="draft-note">Draft. This page is not listed on the website, and only people with its link can find it.</p>' : ''}
    <section class="page-hero">
      ${img(b, lead, '(min-width: 861px) 100vw, 130vw', 'fetchpriority="high" style="object-position: 50% 20%"')}
      <div class="wrap">
        <a class="back" href="/buildings/">All buildings</a>
        <h1>${esc(b.name)}</h1>
        <p>${esc(b.line)}</p>
        <address>${esc(b.address)}</address>
        <div class="hero-actions"><a class="button" href="${esc(visit)}">Arrange a visit</a><a href="${esc(mapLink(b))}" target="_blank" rel="noopener">Open in Maps</a></div>
      </div>
    </section>

    <section class="facts">
      <div class="wrap">
        <div class="stack" style="--w:${Math.max(24, Math.min(100, Math.round(largest(b) / 90)))}%;--up:${storeys(b)};--down:${b.basements}" aria-hidden="true"><span class="above"><span class="bars"></span></span><span class="below"><span class="bars"></span></span></div>
        <dl>${list([['Floor size', sizeText(b)], ['Floors', floorsText(b)], ['Lifts', liftsText(b)], ['Below ground', basementsText(b)]])}</dl>
      </div>
    </section>

    <section class="wrap section story${second ? '' : ' alone'}">
      <div>
        <h2>${esc(b.heading)}</h2>
        ${paragraphs(b.about).map((p) => `<p>${esc(p)}</p>`).join('')}
        ${b.features.length ? `<ul class="ticks">${b.features.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>` : ''}
      </div>
      ${second ? `<figure>${img(b, second, '(min-width: 861px) 45vw, 100vw')}${second.alt?.trim() ? `<figcaption>${esc(second.alt)}</figcaption>` : ''}</figure>` : ''}
    </section>
    ${rows.map((r) => `<section class="wrap photo-row" aria-label="Photos">${r.map((p) => figure(b, p)).join('')}</section>`).join('\n    ')}
    ${credits(b)}

    <section class="map-block" aria-labelledby="map-title">
      <div class="wrap section">
        <div><h2 id="map-title">Find ${esc(b.name)}</h2><address>${esc(b.address)}</address>${b.landmark?.trim() ? `<p>${esc(b.landmark)}</p>` : ''}<a href="${esc(mapLink(b))}" target="_blank" rel="noopener">Open in Maps</a></div>
        <iframe src="${esc(mapEmbed(b))}" title="Map showing ${esc(b.name)}" loading="lazy" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>
      </div>
    </section>

    <section class="visit">
      <div class="wrap"><h2>See a floor at ${esc(b.name)}</h2><div class="hero-actions"><a class="button" href="${esc(visit)}">Arrange a visit</a><a href="tel:+8801730728921">Call 01730-728921</a></div></div>
    </section>

    ${next}
  </main>`;
  const swap = (html, from, to) => {
    if (!from.test(html)) throw new Error(`The building page template has no match for ${from}`);
    return html.replace(from, () => to);
  };
  const edits = [
    [/<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`],
    [/<meta name="description" content="[^"]*">/, `<meta name="description" content="${esc(about)}">`],
    [/<link rel="canonical" href="[^"]*">/, `<link rel="canonical" href="${url}">`],
    [/<meta property="og:title" content="[^"]*">/, `<meta property="og:title" content="${esc(title)}">`],
    [/<meta property="og:description" content="[^"]*">/, `<meta property="og:description" content="${esc(about)}">`],
    [/<meta property="og:url" content="[^"]*">/, `<meta property="og:url" content="${url}">`],
    [/<meta property="og:image" content="[^"]*">/, `<meta property="og:image" content="${share}">`],
    [/<script type="application\/ld\+json">[\s\S]*?<\/script>/, b.draft ? '' : `<script type="application/ld+json">\n${json(schema)}\n  </script>`],
    ...(b.draft ? [[/<meta name="robots" content="[^"]*">/, '<meta name="robots" content="noindex, nofollow">']] : []),
    [/<main id="main">[\s\S]*<\/main>/, main],
  ];
  return edits.reduce((html, [from, to]) => swap(html, from, to), shell);
};
