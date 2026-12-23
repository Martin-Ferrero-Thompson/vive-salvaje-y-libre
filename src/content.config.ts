import { defineCollection } from 'astro:content'
import { glob } from 'astro/loaders'
import quotes from './content/testimonials/quotes.json'
import { z } from 'astro/zod'

const files = (name: string) => glob({ pattern: '**/*.md', base: './src/content/' + name })
const required = z.string().trim().min(1)
const blog = defineCollection({
  loader: files('blog'),
  schema: ({ image }) =>
    z.object({
      title: required,
      subtitle: z.string().optional(),
      description: required,
      author: required.default('Edurne Ferrero'),
      pubDate: z.coerce.date(),
      updatedDate: z.coerce.date().optional(),
      heroImage: image(),
      heroAlt: z.string().default(''),
      category: required,
      tags: z.array(required).default([]),
      draft: z.boolean().default(false),
      legacyUrl: z.string().startsWith('/blog/').optional(),
      seoTitle: z.string().optional(),
      keywords: z.string().optional(),
      ogTitle: z.string().optional(),
      ogDescription: z.string().optional(),
    }),
})
const services = defineCollection({
  loader: files('services'),
  schema: z.object({
    title: required,
    description: required,
    order: z.number().int(),
    intro: required,
    cta: required,
  }),
})
const testimonials = defineCollection({
  loader: async () => quotes,
  schema: z.object({
    quote: required,
    attribution: required,
    consent: z.literal(true),
    draft: z.boolean().default(true),
  }),
})
export const collections = { blog, services, testimonials }
