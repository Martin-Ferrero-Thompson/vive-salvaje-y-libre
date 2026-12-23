# Vive Salvaje y Libre

Edurne Ferrero’s redesigned website is in European Spanish. Astro 7.5.2 generates static HTML from Markdown validated with Zod. Tailwind CSS 4 runs through Vite. The build runs independently of Odoo.

**Status on 18 December 2026** · The local build has been verified. Before launch, complete the legal pages, confirm the services and contact methods with Edurne, reconcile the inventory with Odoo and test redirects on the hosting platform. The domain remains unchanged.

- [Architecture, user experience and migration plan](PLAN.md)
- [Testing, launch, DNS and rollback](LANZAMIENTO.md)
- [Blog posts and their new URLs](migration/inventory.json)
- [Content schemas](src/content.config.ts) · [Styles](src/styles/global.css) · [Base redirect rules](public/_redirects)

## Review preview

The [GitHub Pages preview](https://martin-ferrero-thompson.github.io/vive-salvaje-y-libre/) rebuilds from `main`. It is public and requests that search engines skip indexing it. GitHub Pages serves the preview at its own URL while the current site continues to use `www.vivesalvajeylibre.es`.

## Development

On this Windows workspace, open **Terminal → Run Task** in VS Code and select **Vive Salvaje y Libre: Start both**. The tasks use the local Node executable at `.cache/node-runtime/node.exe` and the installed project dependencies. They reuse any running preview they recognise. Open the [website](http://127.0.0.1:4321/) and the [article editor](http://127.0.0.1:4331/). Use **Ctrl+C** in the terminal that originally started an app to stop it.

Use Node 24 and pnpm 11.25.0. Run these commands from the project root.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open the local address shown in the terminal. To check the production build, run these commands in order.

```sh
pnpm check
pnpm build
pnpm audit:site
pnpm preview
```

Deploy the contents of `dist/`. Use `pnpm build` because it adds redirects for optimised cover images at the end of the build. Astro’s preview server does not process Cloudflare redirect rules.

## Publishing a blog post

Use the [local article editor](apps/article-editor/README.md) to create and edit drafts in a Spanish or English interface and preview them in the blog layout. Start it with `pnpm editor` and open [the editor](http://127.0.0.1:4331/).

### Editing Markdown directly

1. Create a branch. Save the photo as `src/assets/blog/una-pausa/portada.jpg` and create a UTF-8 file at `src/content/blog/una-pausa.md`. The filename determines the URL. Supply your own photo and describe it before using the example below.
2. Put the title in the frontmatter and use level-two headings in the body. Reference additional images using the same relative path format.
3. The site and RSS feeds exclude drafts and future-dated posts. Keep unpublished material in a private repository. To preview the full page locally, set `draft` to `false` on your branch and use a publication date that has already passed. For a scheduled post, trigger a build when its publication date arrives.
4. Review the post, blog index, mobile layout and image rights. Run the checks above. Push your changes and review the preview before merging into `main`. When editing a published post, keep its filename, original publication date and `legacyUrl`. Update `updatedDate`. If you change the title or summary, review the imported SEO and Open Graph fields too.
5. Once Git is connected to Pages, each merge triggers a deployment. For browser-based editing, you can configure Pages CMS to work with the same files without running a separate editorial server.

The example below is in English for reference. Write the published copy in Spanish and use the website’s existing category and tag names where appropriate.

```md
---
title: A pause before you reply
subtitle: Listening to how we feel
description: A question to help you approach a conversation you’ve been putting off with a little more calm.
pubDate: 2026-12-18T10:00:00+01:00
heroImage: ../../assets/blog/una-pausa/portada.jpg
heroAlt: A mountain path at sunrise
category: Learning to connect with others
tags: [Listening, Relationships]
draft: true
---

## What do I want to say?

Write your reflection here.
```

Edit service pages in `src/content/services/`. The testimonials collection is empty. Each record requires `id`, `quote`, `attribution`, `consent: true` and a `draft` flag. Keep evidence of consent separately, outside the repository. The current website does not display testimonials.

Keep the original snapshot once the migration has been accepted. The cache comparison flags intentional editorial changes too. For routine link checks after migration, use a working copy without `.cache/odoo`.
