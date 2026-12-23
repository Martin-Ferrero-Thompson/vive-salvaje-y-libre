# Launch and migration checks

**Status on 18 December 2026** · The local version is ready for review. Odoo remains live. The new site has not been deployed, no messages have been sent, no remote repository has been connected and DNS remains unchanged.

## Phase 1 · Technical and visual foundations

- [x] Set up Astro 7.5.2, strict TypeScript, Tailwind 4 through Vite, design tokens, self-hosted fonts and a shared layout in European Spanish (es-ES).
- [x] Run `pnpm check`. Type checking reported no errors, warnings or hints. See the [desktop](docs/home1440.jpg), [mobile](docs/home390.jpg) and [narrow-screen](docs/home320.jpg) previews.
- [ ] Store the project and its lockfile in a private Git repository. Review the initial commit and exclude `.cache`, `dist`, admin exports, credentials and client documents. Keep an independent backup of the repository and Odoo.

## Phase 2 · Inventory and content

- [x] Record 278 posts across 10 categories in the [inventory](migration/inventory.json). The article folders contain 279 local image files. The conversion has been repeated using the same snapshot.
- [x] Confirm that each historical article URL has a unique destination and a sitemap entry. Check publication dates and images for each post. All 278 article bodies retain the original sequence of letters and numbers after normalising Unicode and letter case. The comparison allows changes to punctuation, spacing, icons and presentation.
- [ ] Compare the totals and identifiers with an authorised export following the [migration plan](PLAN.md). Resolve discrepancies, including unlinked posts, other languages, aliases and attachments. Keep private data separate.
- [ ] Manually review the most visited articles and a sample from each year. Include `nuevo-amanever` for its embedded photo, `haz-lo-que-necesitas` for its table, both pairs of duplicate titles and the posts with corrected links. Check punctuation, line breaks, credits, reproduction rights and alternative text.
- [ ] Agree on a brief publishing pause for the final synchronisation. Repeat the crawl in a clean working copy, review the differences and record the last post published before the DNS change.

## Phase 3 · User experience, SEO and data protection

- [x] Build the homepage, author profile, services, paginated blog, categories, tags, enquiry prompts and contact page. Navigation uses HTML links. Only the email drafting assistant requires JavaScript.
- [x] Add an absolute canonical URL to each indexable page, social metadata, `Person` structured data, `ProfessionalService` on the homepage and `BlogPosting` on articles. The sitemap is at `/sitemap-index.xml`, the main RSS feed at `/rss.xml` and each category feed at `/rss/<categoria>.xml`. Tag pages and the 404 page are excluded from the sitemap. Tag pages use `noindex,follow` to avoid indexing hundreds of pages with very few posts. If an existing tag page attracts significant organic traffic, keep it indexable and expand its content before cutover.
- [ ] Review each proposed service with Edurne, including the nature and professional scope of couples therapy, relevant qualifications and personal copy. Confirm email, phone and WhatsApp details. Test an authorised enquiry, the experience without a configured email app and manual appointment confirmation.
- [ ] Validate the markup using the [Rich Results Test](https://search.google.com/test/rich-results) and [Schema.org](https://validator.schema.org/). Add a business address or other details only once verified. Structured data does not guarantee rich results.

### Required legal review before publishing the drafts

Use this checklist to guide the review with the person responsible. It does not certify compliance.

- [ ] In the legal notice, identify the individual or entity operating the website, tax identification number (NIF), address and contact details. Include registration information, authorisations, regulated profession details and tax-inclusive prices where applicable. Review the relevant provisions of [Article 10 of Spain’s Information Society Services Act (LSSI)](https://www.boe.es/buscar/act.php?id=BOE-A-2002-13758#a10).
- [ ] For each processing purpose, confirm the data controller, data collected, legal basis, retention period or criteria, recipients, individual rights, how to exercise them and how to lodge a complaint. Provide a short notice beside the form and link to the full details. Review the [Spanish Data Protection Agency’s guidance](https://www.aepd.es/preguntas-frecuentes/2-tus-obligaciones-como-responsable-del-tratamiento/6-el-deber-de-informacion/FAQ-0247-como-debo-cumplir-con-el-deber-de-informar) and [GDPR Articles 5, 6, 9, 13, 28, 32 and 44–49](https://eur-lex.europa.eu/eli/reg/2016/679/oj?locale=es).
- [ ] Document the hosting, email and messaging providers, their roles, contracts, subprocessors and transfers outside the European Economic Area. Minimise logging, enable two-factor authentication and limit access. Keep initial enquiries separate from any processing of health data or intimate information. Review the specific legal basis and safeguards before processing those details.
- [ ] Keep Google Analytics, tracking pixels, embedded players and third-party resources disabled. Start with Search Console and, where appropriate, aggregate hosting statistics. After deployment, inspect logs, local storage, cookies and actual network requests in a fresh session. If you add technologies that require consent, block them until consent is obtained, give acceptance and rejection equal visibility and make withdrawal easy. Consult the [Spanish Data Protection Agency’s cookie guide](https://www.aepd.es/sites/default/files/2020-07/guia-cookies.pdf) and [Article 22.2 of the LSSI](https://www.boe.es/buscar/act.php?id=BOE-A-2002-13758#a22).
- [ ] Replace the draft notices in `src/pages/[legal].astro` only after filling in the verified details. Review email handling and WhatsApp links in `contacto.astro` as well.

## Phase 4 · Testing, launch and rollback

### Local results

`pnpm build` generates 631 pages. The `pnpm audit:site` command checked 1,086 distinct internal paths and 1,584 rules, finding no missing destinations, redirect chains or errors. The text comparison requires the cached original HTML. If `compared` is zero, the content comparison did not run. HTTP response codes still need to be verified on the hosted preview.

Run the following tests against `dist/` with Playwright and Edge installed. Set `BROWSER` to another installed Chromium channel, such as `chrome`, if needed.

```sh
node scripts/test-browser.mjs
node scripts/test-browser.mjs --lighthouse
```

The browser tests covered five routes at widths of 320, 390 and 1,440 px. They checked horizontal overflow, category navigation, pagination, opening an article and form availability. The [mobile Lighthouse results](docs/lighthouse.txt) were recorded on a local server using headless Edge.

| Page | Performance | Accessibility | Best practices | SEO |
| --- | ---: | ---: | ---: | ---: |
| Home | 96 | 100 | 100 | 100 |
| Blog | 100 | 100 | 100 | 100 |
| Side Effects | 99 | 100 | 100 | 100 |
| Contact | 100 | 100 | 100 | 100 |

These are lab measurements. Run three mobile tests per template from Spain and compare the median results. Review LCP, INP and CLS in field data once samples are available. If performance falls below 95, first check the mobile landscape image size, cover image loading priority and CDN cache. Test keyboard navigation, zoom, screen readers and text contrast over the photograph on real devices.

### Cloudflare Pages rehearsal

1. Create a Pages project connected to the private repository. Use `main` as the production branch, Node 24, pnpm 11.25.0 and `dist` as the output directory. Set the build command to `pnpm check && pnpm build && pnpm audit:site`. Keep the Odoo crawl out of continuous integration.
2. Prevent search engines from indexing the preview and keep drafts private. Verify access for testing. Review the build log for warnings about ignored rules. Canonical URLs will continue to point to `www`.
3. Replace the example domain below with the authorised preview address. The checker makes HEAD requests without automatically following redirects. It requires a 301 response pointing to the exact destination, followed by a direct 200 response. For a protected preview, give the checker authorised access before running it.

```sh
node scripts/check-host.mjs https://proyecto.pages.dev
```

4. Use GET requests to test a sample that includes encoded accents in image URLs, numeric tags, URLs with and without trailing slashes, feeds, UTM parameters and a missing page that should return 404. Resolve any collisions or issues with the provider’s URL normalisation before cutover. Repeat these tests in production.
5. Export pages, clicks, impressions, links and queries from Search Console for the last 28 and 90 days. Save the current DNS zone, including TTL values, and capture screenshots of key pages.

### Changing DNS while keeping email working

- [ ] Between 24 and 48 hours beforehand, lower the TTL of the web records you plan to change. Use 300 seconds if the provider allows it. Record the original A, AAAA and CNAME values. Check that no MX record inadvertently depends on a web record you are about to change.
- [ ] Inventory and preserve MX records, mail server A/AAAA records, SPF, DKIM selectors, DMARC, SRV, CAA, verification records and other subdomains. Retain Search Console verification. Keep web proxying disabled on mail hosts.
- [ ] To limit the scope of the change, retain the current DNS provider and first associate `www.vivesalvajeylibre.es` under **Pages → Custom domains**. Follow [Cloudflare’s instructions](https://developers.cloudflare.com/pages/configuration/custom-domains/). Replace only conflicting `www` web records with the CNAME pointing to the supplied `<project>.pages.dev` target. Never guess an IP address. Verify CAA and certificate issuance.
- [ ] The root domain needs HTTPS and a permanent redirect to `https://www.vivesalvajeylibre.es` that preserves the path and query string. Keep the provider’s existing forwarding if it already meets these conditions. To connect the apex domain directly to Pages, move the zone to Cloudflare, compare all records before delegation and coordinate DNSSEC and DS records with the registrar. Separate this operation from the hosting switch whenever possible.
- [ ] Verify DNS from several networks, certificates for both hostnames, HTTP-to-HTTPS redirects, old and new routes, assets, and incoming and outgoing email. Check SPF, DKIM and DMARC in actual message headers. Remove indexing restrictions from the production site and keep them on test copies.

### Monitoring and rollback

Submit `https://www.vivesalvajeylibre.es/sitemap-index.xml` in Search Console. Inspect several historical articles and their new destinations. The domain stays the same. Review 404 errors, redirects, indexing and search queries after 24 and 72 hours, weekly for the first month and monthly thereafter. Keep redirects for at least one year and indefinitely while links to the old URLs exist. [Google explains why rankings can fluctuate during a migration](https://developers.google.com/search/docs/crawling-indexing/site-move-with-url-changes). No specific ranking can be guaranteed.

If TLS, email or critical landing pages fail, pause publishing. Roll back the Pages deployment if a working version is available. If the problem affects the initial cutover, restore the original web records and their previous TTL values and keep Odoo running. Check the clean URLs that browsers may already have cached through 301 redirects. Make sure those paths work on the fallback site. Keep Odoo active until recovery, content and email have been verified over an agreed monitoring period. Restore the normal TTL once the service is stable.
