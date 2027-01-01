// Copies site/ to dist/ and adds every building saved by the admin page (data/buildings/*.json).
// A page whose text no longer matches what this file looks for stops the build, and the
// website then stays as it was.
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as r from '../site/admin/render.js';

const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const word = (n) => WORDS[n] || String(n);
const Word = (n) => word(n)[0].toUpperCase() + word(n).slice(1);
const BUILT_IN = 5, AREAS = ['Gulshan', 'Badda', 'Shahjadpur', 'Uttara'], LARGEST = 9000, SMALLEST = 1800;

// Fills the 12-column grid: rows of two, and three in the last row when the count is odd
export const cardSizes = (n) => {
  if (n === 1) return ['full'];
  const out = [];
  for (let left = n, flip = true; left > 0; flip = !flip) {
    if (left === 3) { out.push('third', 'third', 'third'); break; }
    out.push(...(flip ? ['mid', 'wide'] : ['wide', 'mid']));
    left -= 2;
  }
  return out;
};

export const readBuildings = (dir, builtIn) => {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => {
    const b = JSON.parse(readFileSync(join(dir, f), 'utf8'));
    const wrong = r.problems(b);
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(b.slug) || b.slug + '.json' !== f) wrong.push(['slug', 'The file name and the building do not match.']);
    if (builtIn.includes(b.slug)) wrong.push(['name', 'A building with this name is already on the site.']);
    if (wrong.length) throw new Error(`${f}: ${wrong.map((w) => w.join(': ')).join(' ')}`);
    return b;
  }).sort((a, b) => String(a.created).localeCompare(String(b.created)) || a.slug.localeCompare(b.slug));
};

export const build = (root, out) => {
  const site = join(root, 'site');
  rmSync(out, { recursive: true, force: true });
  cpSync(site, out, { recursive: true });
  const builtIn = readdirSync(join(site, 'buildings'), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
  const saved = readBuildings(join(root, 'data/buildings'), builtIn);
  const added = saved.filter((b) => !b.draft), drafts = saved.filter((b) => b.draft);
  writeFileSync(join(out, 'admin/published.json'), JSON.stringify(Object.fromEntries(saved.map((b) => [b.slug, b.updated]))));

  const writePage = (shell, b, next) => {
    const dir = join(out, 'buildings', b.slug);
    mkdirSync(dir, { recursive: true });
    for (const p of b.photos) for (const w of p.widths) {
      if (!existsSync(join(out, r.photoPath(b, p, w)))) throw new Error(`${b.slug}: the photo ${r.photoPath(b, p, w)} is missing`);
    }
    writeFileSync(join(dir, 'index.html'), r.buildingPage(shell, b, next));
  };
  const nextPattern = /<a class="next"[\s\S]*?<\/span><\/a>/;
  const last = () => readFileSync(join(out, 'buildings/anj-heights/index.html'), 'utf8');
  const first = nextPattern.exec(last())[0];
  // A draft has a page, and nothing else on the site mentions it
  const writeDrafts = () => drafts.forEach((b) => writePage(last(), b, first));
  if (!added.length) { writeDrafts(); return saved; }

  const edit = (file, edits) => {
    const path = join(out, file);
    let html = readFileSync(path, 'utf8');
    for (const [from, to] of edits) {
      if (html.search(from) < 0) throw new Error(`site/${file}: nothing matches ${from}`);
      html = html.replace(from, to);
    }
    writeFileSync(path, html);
  };
  const all = (f, gap = '') => added.map((b) => f(b)).join(gap);
  // Puts new HTML just before `end`, in the first block that starts with `start`
  const before = (start, end, html) => [new RegExp(`(${start}[\\s\\S]*?)(${end})`), (_, a, z) => a + html + z];

  const total = BUILT_IN + added.length;
  const areas = [...AREAS];
  added.forEach((b) => { if (!areas.some((a) => a.toLowerCase() === b.area.toLowerCase())) areas.push(b.area); });
  const extraAreas = areas.slice(AREAS.length).map(r.esc);
  const areaList = areas.slice(0, -1).map(r.esc).join(', ') + ' and ' + r.esc(areas.at(-1));
  const areaNames = [/Gulshan, Badda, Shahjadpur and Uttara/g, () => areaList];
  const big = added.reduce((a, b) => r.largest(b) > r.largest(a) ? b : a), small = added.reduce((a, b) => b.sizeMin < a.sizeMin ? b : a);
  const scale = Math.max(LARGEST, r.largest(big));
  const from = small.sizeMin < SMALLEST ? small : { sizeMin: SMALLEST, area: 'Uttara' };
  const to = r.largest(big) > LARGEST ? { size: r.largest(big), area: big.area, road: `in ${big.area}` } : { size: LARGEST, area: 'Badda', road: 'on Progati Sarani' };
  const n = (x) => x.toLocaleString('en-US');

  const footer = before('<nav class="foot-nav" aria-label="Buildings">', '</nav>', all(r.footLink));
  const select = before('<select id="q-building">', '</select>', all(r.option));
  const pages = ['index.html', '404.html', 'about/index.html', 'contact/index.html', 'gallery/index.html', 'buildings/index.html', ...builtIn.map((s) => `buildings/${s}/index.html`)];
  pages.forEach((p) => edit(p, [footer]));

  const slides = added.filter((b) => b.hero !== false);
  const rise = Math.max(15, ...added.map(r.storeys)), dig = Math.max(3, ...added.map((b) => b.basements));
  const sizes = cardSizes(added.length);
  edit('index.html', [
    [/in five Dhaka/g, `in ${word(total)} Dhaka`],
    [/Compare five commercial/g, `Compare ${word(total)} commercial`],
    [/The five buildings/, `The ${word(total)} buildings`],
    [/Show 5 buildings/, `Show ${total} buildings`],
    areaNames,
    [/From a compact floor in Uttara to a full 9,000 sft plate on Progati Sarani/, () => `From a compact floor in ${r.esc(from.area)} to a full ${n(to.size)} sft plate ${r.esc(to.road)}`],
    ...(extraAreas.length ? [before('<select id="f-area"', '</select>', extraAreas.map((a) => `<option>${a}</option>`).join(''))] : []),
    ...(slides.length ? [
      before('<div class="slides">', '\\n      </div>', slides.map((b) => '\n        ' + r.slide(b)).join('')),
      [/<div class="stops">/, `<div class="stops" style="--n:${BUILT_IN + slides.length}">`],
      before('<div class="stops"', '\\n        </div>', slides.map((b) => '\n          ' + r.stop(b)).join('')),
    ] : []),
    ...(scale > LARGEST ? [[/(data-id="[^"]+"[^>]*--w:)([\d.]+)%/g, (_, a, w) => `${a}${(w * LARGEST / scale).toFixed(1)}%`]] : []),
    [/<div class="towers">/, `<div class="towers many" style="--n:${total};--rise:${rise};--dig:${dig};--storey:${(Math.min(22, 440 / rise) / 16).toFixed(3)}rem">`],
    before('<div class="towers', '\\n            </div>\\n            <p class="note">', added.map((b) => '\n          ' + r.tower(b, scale)).join('')),
    before('id="panel-elegant-square"', '\\n          </div>\\n        </div>\\n      </div>\\n    </section>', added.map((b) => '\n          ' + r.panel(b)).join('')),
    before('<div class="cards">', '\\n        </div>\\n      </div>\\n    </section>', added.map((b, i) => '\n          ' + r.card(b, sizes[i])).join('')),
    before('id="addresses"', '\\n        </ul>', added.map((b) => '\n          ' + r.address(b)).join('')),
    before('"name": "Elegant Property portfolio"', '\\n        \\]', added.map((b, i) => `,\n          ${r.json({ '@type': 'ListItem', position: BUILT_IN + i + 1, item: r.placeSchema(b) })}`).join('')),
    select,
  ]);
  edit('buildings/index.html', [
    [/five commercial/g, `${word(total)} commercial`],
    [/Five buildings, four parts of Dhaka/, `${Word(total)} buildings, ${word(areas.length)} parts of Dhaka`],
    [/From about 1,800 sft in Uttara to a full 9,000 sft floor in Badda/, () => `From about ${n(from.sizeMin)} sft in ${r.esc(from.area)} to a full ${n(to.size)} sft floor in ${r.esc(to.area)}`],
    before('<ul class="entries">', '\\n    </ul>', added.map((b) => '\n          ' + r.entry(b)).join('')),
    before('<tbody>', '</tbody>', all(r.row)),
  ]);
  edit('about/index.html', [
    [/manages five commercial/g, `manages ${word(total)} commercial`],
    [/all five of our/, `all ${word(total)} of our`],
    areaNames,
    before('<ul class="places">', '</ul>', all((b) => r.place(b, false))),
  ]);
  edit('contact/index.html', [select, before('<ul class="places">', '</ul>', all((b) => r.place(b, true)))]);
  edit('gallery/index.html', [
    [/ANJ Heights in Dhaka/g, () => `ANJ Heights, and ${all((b) => r.esc(b.name), ', ')}, in Dhaka`],
    before('<div class="filters"', '</div>', all(r.galleryFilter)),
    before('<ul class="photos">', '\\n      </ul>', '\n        ' + all(r.galleryItems, '\n        ')),
  ]);
  if (scale > LARGEST) for (const p of ['index.html', 'buildings/index.html', 'buildings/aj-heights/index.html']) edit(p, [[/Our largest floors/g, 'Large floors']]);

  // "Next building" runs through the new buildings before it returns to the first one
  const shell = last();
  edit('buildings/anj-heights/index.html', [[nextPattern, () => r.nextLink(added[0])]]);
  added.forEach((b, i) => writePage(shell, b, added[i + 1] ? r.nextLink(added[i + 1]) : first));
  writeDrafts();
  edit('sitemap.xml', [before('<urlset', '</urlset>', all((b) => `  <url>\n    <loc>${r.ORIGIN}/buildings/${b.slug}/</loc>\n    <lastmod>${String(b.updated).slice(0, 10)}</lastmod>\n  </url>\n`))]);
  return saved;
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..');
  const added = build(root, join(root, 'dist'));
  console.log(`Built dist/ with ${added.length} added building(s)${added.length ? ': ' + added.map((b) => b.slug + (b.draft ? ' (draft)' : '')).join(', ') : ''}.`);
}
