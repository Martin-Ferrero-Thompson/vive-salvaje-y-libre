import { cached, inventory, pool } from './source.mjs'
const { posts } = await inventory()
console.log(posts.length, 'posts')
await pool(posts, (p) => cached(p, '.cache/odoo/' + p.split('/').pop() + '.html'))
