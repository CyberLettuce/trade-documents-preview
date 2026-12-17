# Trade Documents

[Choose a country portal](https://cyberlettuce.github.io/trade-documents-preview/) and open either the Exporter or Chamber workspace. The UK, Canada, Ireland and Malta use English. Estonia offers Estonian and English. The Netherlands uses Dutch.

## How the preview works

The Vue 3 source lives in [vue/](vue/README.md). Browser modules and Vue templates provide the interface. The site serves its own fonts, translations, icons and PDF libraries. PDF.js displays uploaded documents and PDF-lib produces stamped copies.

Each country's sample records and preferences stay in the current browser. Uploads use IndexedDB. This static preview has no shared database, real authentication, server-enforced permissions, payment collection, email delivery or official certification.

## Running the preview

Serve the repository root over HTTP. Run `node --test tests/vue/*.test.mjs` for the regression checks and `node scripts/package-pages.mjs` to assemble a fresh `_site` directory. GitHub Actions publishes that directory to GitHub Pages. Old bookmarks to the retired application return to the country selector.
