# Trade Documents workspaces

Start at the [country selector](../index.html) and choose a Chamber or Exporter workspace. The portals share the same Vue application with separate browser storage.

## Included workflows

- Exporter announcements and application totals, Chamber dashboard and per-user performance, including approval, rejection, document types and submission-to-decision handling time.
- Application queues, complete-record search, advanced filters, Auto Accepted in the Netherlands, saved views, column preferences, right-click actions, copying, printing, draft deletion, archiving and queue return state.
- Eight document types: UK and Arab Certificates of Origin, EUR1, EUR-MED, ATA Carnet, Import Certificate, Commercial Invoice and uploaded documents. Document-specific steps, optional-section completion, live preview, guides, missing-field navigation, item-row copying, CSV import/export, checkout and numbering.
- UK/Arab CoO, EUR1/EUR-MED, IIC and primary carnet paper layouts migrated to native Vue rendering. Supplementary carnet pages are comparison layouts. English document wording is retained independently of the interface language.
- Original supporting PDF and image uploads, multiple PDF pages, optional/enlarged previews, original-file download and document printing.
- Chamber document processing through the Application tab with direct Approve and Reject actions, comments, history, fees and ownership. Review checklists and checklist settings are removed.
- PDF stamping with vertical stamp choices, QR code, drag/drop or click placement, keyboard adjustment, size controls, multiple pages, saved stamped copies and original preservation. PDF-lib preserves source PDF content where supported; an explicitly selected rendered-copy fallback is available.
- Signature uploads from images or PDFs, page selection, suggested regions, cropping and background removal, plus typed and mouse/touch-drawn signatures. Explicit record saves persist before their dialog closes.
- Stored Data, Dutch agent accounts with client CSV imports and per-client Auto Accept settings, Chamber exporter management, claims, reports, CSV exports, printable records, tariffs, payment/delivery options, workflow steps, content editing and browser preferences.
- Exporter Basic/Administrator access previews. Basic users cannot manage users, company details or signatories. Client Auto Accept checkboxes are settings demonstrations; they do not automate approvals.

## Running the source

See the [repository guide](../README.md) for local setup and deployment.

## Storage and prototype boundaries

Records and preferences are stored in the browser using the existing trade-documents-vue-comparison-v1 keys. Changes stay in the current browser; uploaded bytes use IndexedDB. There is no shared database, real authentication, server-enforced access control, payment collection, email delivery or official certification. Sample documents and stamps are labelled accordingly.

PDF support depends on PDF.js and PDF-lib. Encrypted, malformed or unusual PDFs can require a different reader or a rendered copy. Document view is complemented by Text view using the available PDF text, structure tags and form values. Scans still need an accessible source or checked transcript; Text view does not remediate the PDF. UI translations have been checked for layout and obvious omissions; professional linguistic review remains appropriate before operational use.
