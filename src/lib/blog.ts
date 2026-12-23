import { getCollection, type CollectionEntry } from 'astro:content'
import { slugify } from './slug'
export type Post = CollectionEntry<'blog'>
export async function published() {
  return (await getCollection('blog', ({ data }) => !data.draft && data.pubDate <= new Date())).sort(
    (a, b) => +b.data.pubDate - +a.data.pubDate,
  )
}
export const dateLabel = (date: Date) =>
  date.toLocaleDateString('es-ES', { dateStyle: 'long', timeZone: 'Europe/Madrid' })
export const minutes = (post: Post) =>
  Math.max(1, Math.ceil((post.body || '').trim().split(/\s+/).length / 220))
export const categoryPath = (value: string) => '/blog/categoria/' + slugify(value) + '/'
export const tagPath = (value: string) => '/blog/etiqueta/' + slugify(value) + '/'
export const postPath = (post: Post) => '/blog/' + post.id + '/'
export function relatedPosts(post: Post, posts: Post[]) {
  const isSameCategory = (other: Post) => Number(other.data.category === post.data.category)
  return posts
    .filter((other) => other.id !== post.id)
    .sort((a, b) => isSameCategory(b) - isSameCategory(a))
    .slice(0, 3)
}
export function label(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1).toLowerCase()
}
