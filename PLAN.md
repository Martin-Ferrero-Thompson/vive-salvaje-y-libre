# Architecture, user experience and migration from Odoo

## Hosting recommendation and costs

I recommend **Cloudflare Pages Free** with `www.vivesalvajeylibre.es` as the canonical domain, a static build and self-hosted fonts. The content delivery network serves files from locations close to visitors. Check response times from Spain once the final domain is connected. The site needs no database, application server or paid CMS.

| Platform | Free usage and traffic | Domain and HTTPS | Redirects |
| --- | --- | --- | --- |
| [Cloudflare Pages](https://pages.cloudflare.com/) | Unmetered traffic and requests for static files. [Limits](https://developers.cloudflare.com/pages/platform/limits/) include 500 builds per month, 20 minutes per build, 20,000 files and 25 MiB per file | [Custom domain and managed certificate](https://developers.cloudflare.com/pages/configuration/custom-domains/) | [`_redirects`](https://developers.cloudflare.com/pages/configuration/redirects/) supports up to 2,000 static and 100 dynamic rules |
| [Netlify Free](https://www.netlify.com/pricing/) | 300 shared credits per month. At 20 credits per GB, the theoretical maximum is 15 GB if deployments and requests consume no credits | Custom domain and managed HTTPS | [`_redirects`](https://docs.netlify.com/manage/routing/redirects/redirect-options/). Pay particular attention to how the platform handles trailing slashes |
| [Vercel Hobby](https://vercel.com/kb/guide/vercel-vs-fastly) | 100 GB of fast data transfer for personal, non-commercial use. This rules it out for a site that attracts paying clients | Custom domain and managed HTTPS | [`vercel.json`](https://vercel.com/docs/project-configuration/vercel-json). Review limits and bulk redirect options if changing platforms |

The build reviewed here contains 1,108 files totalling about 40.5 MB. Expected hosting cost is **€0/month** under the terms checked on 18 December 2026. Domain renewal is separate. Before cancelling Odoo, check whether the current contract includes email, DNS, bookings or forwarding. The estimate assumes continued access to the existing email service and no paid add-ons.

## Site audit and navigation

The [original homepage](https://www.vivesalvajeylibre.es/) leads with a quotation, introduces Edurne and focuses navigation on Home and Blog. The [Odoo sitemap](https://www.vivesalvajeylibre.es/sitemap.xml) lists no dedicated service pages. The email address in the footer points to an incorrect web address, and another link contains a placeholder. The HTML includes external fonts, cookie controls and Google Analytics. The new version uses corrected contact links, direct navigation, a single language and locally hosted assets.

| Route | Content in reading order | Main action |
| --- | --- | --- |
| `/` | Header with botanical branding, a landscape and an introduction to the offer, Edurne’s portrait and introduction, two services, three recent posts, footer | Explore services or get to know Edurne |
| `/sobre-mi/` | Portrait, personal story and approach to working with clients | Learn about the services |
| `/servicios/` | Opening question, individual and couples service cards, information to read before booking | Choose a session type |
| `/servicios/coaching/` and `/servicios/terapia-de-pareja/` | A familiar situation, a goal, three steps and practical information | Ask about availability with the service already selected |
| `/blog/` | Heading, full archive link, category menu, nine cards with dates and reading times, previous and next links | Open a post |
| `/blog/categoria/<tema>/` and `/blog/etiqueta/<tema>/` | The same layout with filtering and pagination through standard links. Readers can open tag pages from posts | Browse without JavaScript |
| `/blog/<slug>/` | Category, title, subtitle, author, date, reading time at 220 words per minute, cover, body, tags, contact link and three related posts | Read another post or enquire about a session |
| `/contacto/` | Phone, email, WhatsApp and a form to draft an email | Request an appointment, subject to confirmation |
| `/aviso-legal/`, `/privacidad/`, `/cookies/` | Legal information available from the footer | Review the terms and exercise privacy rights |

On mobile, the menu and category selector use the native `details` element. The panoramic landscape was generated to illustrate the homepage. Edurne’s portrait comes from her original site. The service descriptions are drafts for her review. They make no assumptions about prices, qualifications or session formats.

### Visual system

The `@theme` block in [global.css](src/styles/global.css) defines paper `#faf8f1`, sand `#f0eddf`, forest `#304431`, moss `#576343` and ochre `#e7bc78`. Reserve ochre for decorative details and accents on dark backgrounds. Headings use Cormorant Garamond at weight 500 in regular and italic styles. Controls and body copy use DM Sans Variable. Fontsource supplies the files for hosting on the same domain.

The reading column is up to 740 px wide, with 18–21 px body text and a line height of 1.8. Article titles range from 48 to 86 px. The design keeps keyboard focus visible, respects reduced motion preferences and avoids carousels. Cover images retain their aspect ratio within posts. Only listing thumbnails are cropped. Review informative images that arrived without alternative text. Use `heroAlt` to add descriptions without editing the template.

### Project structure

```text
astro.config.mjs                   Site, sitemap and Tailwind for Vite
src/
  content.config.ts                Collections and Zod validation
  content/{blog,services}/         UTF-8 Markdown
  content/testimonials/quotes.json Testimonials with permission to publish
  assets/blog/<slug>/              Cover and local assets
  components/                      Arrow, Cards and Services
  layouts/Base.astro               Navigation, footer, metadata and JSON-LD
  lib/                             Post selection and routing
  pages/                           Home, About, Contact, legal pages and 404
    servicios/                     Service index and details
    blog/                          [slug] and [...archive]
    rss.xml.ts and rss/            Main feed and category feeds
  styles/global.css                Theme and responsive layout
scripts/                           Extraction, conversion and verification
migration/inventory.json           Legacy URL mapping
public/                            robots.txt, branding and base redirect rules
dist/                              Generated build output
```

The [project schemas](src/content.config.ts) use [Astro’s Content Layer](https://docs.astro.build/guides/content-collections/). The `glob` loader reads Markdown. The `image()` helper validates covers, and `astro:assets` generates optimised versions. New posts do not need a legacy URL. Timestamps include time zone information and display in Madrid time. Service records contain a title, display order, description, introduction and call to action. The testimonials collection uses a local loader and starts empty.

## Reproducing the migration

### Sources and scope

1. **Odoo admin export.** This is the preferred way to confirm the total. If your account has access, open the Odoo blog post list, select the correct website and language, clear restrictive filters, select all records and choose Action → Export. Disable the restriction to reimportable fields if it hides data. [Odoo supports CSV and XLSX](https://www.odoo.com/documentation/master/applications/essentials/export_import_data.html). Keep the original export private, together with the date, time zone, row count and a copy of the attachments. Where available, request `id`, the database identifier, `website_id`, `blog_id`, `author_id`, `name`, `subtitle`, `content`, `published_date`, `write_date`, `website_published` or `is_published`, `website_url`, `tag_ids` with names and identifiers, `cover_properties`, `website_meta_title`, `website_meta_description`, `website_meta_keywords`, `website_meta_og_img` and `seo_name`. Field names vary by version. Export drafts and translations separately. XLSX makes multiline HTML easier to review. Use a CSV parser to handle quotes and line breaks in UTF-8 CSV files. Neither format guarantees that the image files are included.
2. **Public sitemap and HTML.** This was the method used for the current migration. The sitemap contains 301 locations covering 278 posts, ten categories, ten feeds, the homepage, the blog index and the technical page `/website/info`. Posts range from 21 October 2022 to 11 February 2026. The Atom feeds reviewed contain summaries and update dates. Each article’s HTML provides the full text, tags and a separate publication date. This method cannot confirm coverage of public posts missing from the sitemap, private posts, drafts or comments.
3. **Reconciliation before cutover.** Match records by normalised `website_url` and the trailing numeric identifier, accounting for aliases, domain and website. Compare published records, dates, titles, readable HTML content, SEO fields and attachments. Cross-check URLs with inbound links and landing pages in Search Console. Add any missing public posts to the crawl inventory and retrieve their assets before launch. For CSV input, create records using the keys in `data` in `scripts/migrate.mjs`, pass `content` to the converter, extract the background URL from the `cover_properties` JSON and compare dates with the HTML. The current program reads the public site. An export adapter will depend on the actual columns supplied.

### Capture and conversion

Keep a copy of the current version. While Odoo is still online, run the following in a clean working copy.

```sh
pnpm crawl
node scripts/download.mjs
pnpm migrate
pnpm build
pnpm audit:site
```

- `source.mjs` and `crawl.mjs` store the sitemap and HTML in `.cache/odoo/`. The crawler runs three downloads at a time and uses delays, retries and caching so interrupted work can resume. Use a fresh cache for a new snapshot. The cache may contain private attachment parameters and is excluded from Git.
- `media.mjs` validates images with Sharp and resolves legacy Odoo paths against the known website domain. `download.mjs` prefetches the images and retrieves Edurne’s portrait. The converter keeps 278 covers in their respective folders, representing 277 distinct cover URLs, plus one photo embedded in a post. It converts eight externally hosted emoji images to Unicode and replaces the embedded photo’s token-bearing URL with a local file.
- `migrate.mjs` extracts the article body from `.o_wblog_post_content_field`. Cheerio isolates the title and subtitle from the next article block, reads metadata and removes scripts. Turndown converts lists, emphasis, links, headings, quotations and the two-column table. The converter strips QWeb and Bootstrap wrappers, classes and styles and fixes the broken links identified during the audit. YAML preserves accents, authorship, keywords, social metadata, dates and tags. Odoo timestamps are interpreted as UTC based on the Atom feed. All 278 displayed dates match when rendered in Madrid time.
- The inventory keeps existing URL assignments stable. The converter preserves the Spanish slug and removes only the trailing identifier. The slugs `segunda-juventud` and `fragil-no-debil` each occur twice, so their second occurrences keep `-109` and `-12` respectively. Two tags that differ only in capitalisation share an archive. All 277 original tag names remain in the content and generate 276 tag routes.
- The program stops if conversion would change an existing Markdown file. The command `node scripts/migrate.mjs --replace` overwrites migrated files. Use it only in a backed-up working copy after reviewing the differences. Keep historical redirect rules for retired posts if URLs disappear from a later snapshot. Routine publishing does not run the extraction process.
- `public/_redirects` contains 1,307 rules, including trailing-slash variants of article URLs. The final step of `pnpm build` adds 277 cover redirects pointing to the optimised images from that build. Deploy `dist/_redirects` with all 1,584 permanent redirects. The following rule maps an existing published post.

```text
/blog/contarnos-verdad-14/efectos-secundarios-295 /blog/efectos-secundarios/ 301
```

The root URL stays the same. When retiring Odoo, let `/website/info` return 404 if there is no useful equivalent. Review query-based filters and any undiscovered aliases separately. Pages cannot match rules by query string in `_redirects`. Configure domain aliases at zone level. These rules target Pages. Check another host’s limits before converting them.

## Contact and privacy by design

The default approach keeps the draft on the visitor’s device. Visitors edit and send it in their own email app. The website neither collects the message on a server nor claims that it was delivered. Visitors without a configured email app can copy the message or call. WhatsApp opens only when the visitor follows the link. Confirm that the published number supports business use of WhatsApp and that Edurne wants to offer it. The contact page parameter identifies only the session type. The form does not request clinical information.

If direct submission is needed, consider a function at `/api/contacto` using [Workers Free](https://developers.cloudflare.com/workers/platform/limits/) and an email provider with a free allowance and reviewed contract. Workers includes 100,000 free requests per day. Check the email delivery quota separately. Validate the request origin, size, fields and frequency on the server. Add a honeypot field and avoid logging message bodies. Store credentials as secrets and test delivery, error handling and abuse protection. Web3Forms and Formspree reduce development work but introduce an additional data recipient. Review contracts, subprocessors, transfers and retention before adopting either service.
