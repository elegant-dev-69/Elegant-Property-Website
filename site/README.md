# Elegant Property website

A static site: plain HTML, CSS and a little JavaScript. No build step. Upload the contents of this `site` folder to any web host.

## Before going live

1. **Domain:** done. The site lives at `https://elegantproperty.org` (GitHub Pages custom domain, DNS at Namecheap). If the domain ever changes, update it in `index.html` (canonical, Open Graph, schema), `sitemap.xml` and `robots.txt`.
2. **Logo:** done. The mark is a vector redraw of the official logo (`../brand/elegant-property-logo-original.jpg`); the SVG versions are in `../brand/`. If the designer has the original vector file, swap it into the header, footer and `favicon.svg`.
3. **Email:** there is no email address on the site yet. Add one to the contact section, the footer, and the `Organization` schema in `index.html`. (The head office address and the legal name, Elegant Construction Company Limited, are already in.)
4. **Google Search Console:** after launch, add the domain at https://search.google.com/search-console and submit `https://<your-domain>/sitemap.xml`.
5. **Google Business Profile:** create or claim a profile for each building so they show in Google Maps results.

## What is included for search engines

- A unique title and meta description, canonical URL, and `robots` meta
- Open Graph and Twitter card tags, plus a 1200x630 share image
- Schema.org structured data: Organization / RealEstateAgent, WebSite, and each building as a Place with its address, map link and coordinates
- `sitemap.xml` (with image entries) and `robots.txt`
- Semantic headings (one `h1`), descriptive alt text on every photo, `lang="en"`
- Fast loading: WebP photos in 3 sizes with `srcset`, lazy loading below the fold, and a preloaded hero image

## Content rules

The site is a portfolio only: it has no prices, and no "for rent", "for sale" or "to let" wording. Keep it that way when editing.
Building facts come from the company's internal vacancy notes and the brochure.

## Preview locally

```
npx http-server site -p 8080
```
