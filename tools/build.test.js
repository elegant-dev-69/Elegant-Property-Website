import assert from 'node:assert/strict';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { build, cardSizes } from './build.js';
import { problems, readEmbed } from '../site/admin/render.js';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..');
export const sample = (over = {}) => ({
  slug: 'abc-heights', name: 'ABC Heights', area: 'Banani', address: 'House 10, Road 11, Banani, Dhaka 1213', line: 'Bright corner floors in Banani.',
  floors: 12, basements: 2, lifts: 3, sizeMin: 3500, heading: 'Daylight on three sides', about: 'First.\n\nSecond.', features: ['Car parking'], landmark: '', mapLink: '', mapEmbed: '', hero: true,
  photos: [{ file: 'one', ext: 'webp', widths: [640], width: 640, height: 480, alt: '' }], created: '2027-01-01T00:00:00Z', updated: '2027-01-02T00:00:00Z', ...over,
});
const make = (t, buildings) => {
  const root = mkdtempSync(join(tmpdir(), 'site-')), out = join(root, 'dist');
  t.after(() => rmSync(root, { recursive: true, force: true }));
  cpSync(join(repo, 'site'), join(root, 'site'), { recursive: true });
  mkdirSync(join(root, 'data/buildings'), { recursive: true });
  for (const b of buildings) {
    writeFileSync(join(root, `data/buildings/${b.slug}.json`), JSON.stringify(b));
    mkdirSync(join(root, 'site/assets/img/buildings', b.slug), { recursive: true });
    b.photos.forEach((p) => p.widths.forEach((w) => writeFileSync(join(root, 'site/assets/img/buildings', b.slug, `${p.file}-${w}.${p.ext}`), 'x')));
  }
  build(root, out);
  return (f) => readFileSync(join(out, f), 'utf8');
};
const schemas = (html) => [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));

test('without added buildings the pages are published unchanged', (t) => {
  const page = make(t, []);
  assert.equal(page('index.html'), readFileSync(join(repo, 'site/index.html'), 'utf8'));
});

test('a new building reaches every page', (t) => {
  const page = make(t, [sample()]);
  for (const f of ['index.html', '404.html', 'about/index.html', 'contact/index.html', 'gallery/index.html', 'buildings/index.html', 'buildings/aj-heights/index.html', 'buildings/abc-heights/index.html', 'sitemap.xml']) assert.match(page(f), /\/buildings\/abc-heights\//, f);
  const home = page('index.html');
  for (const part of ['data-id="abc-heights"', 'id="panel-abc-heights"', 'six Dhaka landmarks', 'The six buildings', 'Show 6 buildings', '<option>Banani</option>', 'Uttara and Banani', '<option>ABC Heights</option>']) assert.ok(home.includes(part), part);
  assert.doesNotMatch(home, /\bfive\b/i);
  assert.match(page('buildings/index.html'), /Six buildings, five parts of Dhaka/);
  assert.match(page('buildings/anj-heights/index.html'), /class="next" href="\/buildings\/abc-heights\/"/);
  assert.match(page('buildings/abc-heights/index.html'), /class="next" href="\/buildings\/elegant-square\/"/);
  assert.equal(schemas(home)[0]['@graph'][2].itemListElement.length, 6);
  assert.equal(schemas(page('buildings/abc-heights/index.html'))[0]['@graph'][0].name, 'ABC Heights');
  assert.deepEqual(JSON.parse(page('admin/published.json')), { 'abc-heights': '2027-01-02T00:00:00Z' });
});

test('a draft has a page that nothing else mentions', (t) => {
  const page = make(t, [sample({ draft: true, photos: [{ ...sample().photos[0], credit: 'Photo by A <b>, CC BY 4.0 https://example.org/a?b=1&c=2' }] })]);
  assert.equal(page('index.html'), readFileSync(join(repo, 'site/index.html'), 'utf8'));
  for (const f of ['buildings/index.html', 'gallery/index.html', 'contact/index.html', 'about/index.html', '404.html', 'sitemap.xml', 'buildings/anj-heights/index.html']) assert.doesNotMatch(page(f), /abc-heights|ABC Heights/, f);
  const html = page('buildings/abc-heights/index.html');
  assert.match(html, /name="robots" content="noindex, nofollow"/);
  assert.match(html, /class="draft-note"/);
  assert.doesNotMatch(html, /ld\+json|<b>,/);
  assert.match(html, /<a href="https:\/\/example\.org\/a\?b=1&#38;c=2"/);
  assert.deepEqual(Object.keys(JSON.parse(page('admin/published.json'))), ['abc-heights']);
});

test('a building larger than the rest rescales the chart and corrects the claims', (t) => {
  const home = make(t, [sample({ sizeMin: 1000, sizeMax: 18000, floors: 24 })])('index.html');
  assert.match(home, /data-id="aj-heights"[^>]*--w:50\.0%/);
  assert.match(home, /data-id="abc-heights"[^>]*data-sizes="s m l"[^>]*--w:100\.0%/);
  assert.match(home, /compact floor in Banani to a full 18,000 sft plate in Banani/);
  assert.doesNotMatch(home, /Our largest/);
});

test('text from the form is never treated as HTML or as a replacement pattern', (t) => {
  const page = make(t, [sample({ name: 'A & B <b>$&</b>', slug: 'abc-heights', about: '</script><script>alert(1)</script>', line: '$1 "quoted"' })]);
  for (const f of ['index.html', 'buildings/abc-heights/index.html', 'gallery/index.html']) {
    assert.doesNotMatch(page(f), /<script>alert|<b>\$/, f);
    schemas(page(f));
  }
});

test('bad data stops the build', (t) => {
  assert.throws(() => make(t, [sample({ floors: 'ten' })]), /floors/);
  assert.throws(() => make(t, [sample({ mapLink: 'javascript:alert(1)' })]), /mapLink/);
  assert.throws(() => make(t, [sample({ slug: 'aj-heights' })]), /already on the site/);
});

test('map code', () => {
  const src = 'https://www.google.com/maps/embed?pb=!1m18!1d3650.9!2d90.4';
  assert.equal(readEmbed(`<iframe src="${src}" width="600"></iframe>`), src);
  assert.deepEqual(problems(sample({ mapEmbed: src })), []);
  assert.equal(problems(sample({ mapEmbed: src.replace('3650.9', '14953124.6') }))[0][0], 'mapEmbed');
  assert.equal(problems(sample({ mapEmbed: 'https://evil.example/maps/embed?pb=1' }))[0][0], 'mapEmbed');
});

test('cards always fill their rows', () => {
  const span = { full: 12, wide: 7, mid: 5, third: 4 };
  for (let n = 1; n < 12; n += 1) {
    const sizes = cardSizes(n);
    assert.equal(sizes.length, n);
    assert.equal(sizes.reduce((sum, s) => sum + span[s], 0) % 12, 0);
  }
});
