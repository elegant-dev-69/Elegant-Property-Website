# Elegant Property Website

Portfolio website for Elegant Property, which develops and manages landmark commercial buildings in Dhaka: AJ Heights, Elegant Square, Elegant Tower, Elegant Heights and ANJ Heights.

- `site/`: the website (static HTML, CSS and JavaScript). See `site/README.md` for the go-live checklist.
- `site/admin/`: the page at elegantproperty.org/admin, where the owner adds, edits and removes buildings.
- `data/buildings/`: one JSON file for each building added there. Its photos are in `site/assets/img/buildings/`.
- `tools/build.js`: copies `site/` to `dist/` and adds those buildings to every page. `npm run build` runs it and `npm test` checks it.
- `Draft/`: the previous website, kept for reference. It is not published.
- `brand/`: the official logo and SVG versions of the building mark.

Every push to `main` builds and publishes `dist/` to GitHub Pages through `.github/workflows/pages.yml`.
