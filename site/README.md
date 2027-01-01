# Elegant Property website

A static site: plain HTML, CSS and a little JavaScript. To publish it, run `npm run build` in the folder above and upload `dist/`.

## Before going live

1. **Domain:** done. The site lives at `https://elegantproperty.org` (GitHub Pages custom domain, DNS at Namecheap). If the domain ever changes, update it in `index.html` (canonical, Open Graph, schema), `sitemap.xml` and `robots.txt`.
2. **Logo:** done. The mark is a vector redraw of the official logo (`../brand/elegant-property-logo-original.jpg`); the SVG versions are in `../brand/`. If the designer has the original vector file, swap it into the header, footer and `favicon.svg`.
3. **Email:** done. The site uses `info@elegant.com.bd` (contact section, footer, schema). When an elegantproperty.org mailbox exists, swap it in those three places.
4. **Google Search Console:** after launch, add the domain at https://search.google.com/search-console and submit `https://<your-domain>/sitemap.xml`.
5. **Google Business Profile:** create or claim a profile for each building so they show in Google Maps results.

## What is included for search engines

- A unique title and meta description, canonical URL, and `robots` meta
- Open Graph and Twitter card tags, plus a 1200x630 share image
- Schema.org structured data: Organization / RealEstateAgent, WebSite, and each building as a Place with its address, map link and coordinates
- `sitemap.xml` (with image entries) and `robots.txt`
- Semantic headings (one `h1`), descriptive alt text on every photo, `lang="en"`
- Fast loading: WebP photos in 3 sizes with `srcset`, lazy loading below the fold, and a preloaded hero image

## Pages

Home, `buildings/` with a page for each building, `gallery/`, `about/`, `contact/` and `404.html`. The header and footer are repeated in every page, so a change to a menu link must be made in each file. When a CSS or JS file changes, raise the `?v=` number in every page.

## The admin page

`admin/` has no server. People sign in with a GitHub fine-grained access key that can write to this repository, and GitHub checks the key on every request. Publishing makes one commit on `main` with the building's details and photos, and the deploy workflow rebuilds the site.

`../tools/build.js` adds the saved buildings by looking for certain text and tags in these pages, such as "The five buildings". If you reword one of those, the build stops with the text it could not find, and the live site stays as it was. Run `npm test` after editing a page.

## Content rules

The site is a portfolio only: it has no prices, and no "for rent", "for sale" or "to let" wording. Keep it that way when editing.
Building facts come from the company's internal vacancy notes and the brochure.

## Preview locally

```
npm run build && npx http-server dist -p 8080
```
