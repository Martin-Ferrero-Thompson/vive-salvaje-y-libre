import { readFileSync } from 'node:fs'
import { setTimeout as delay } from 'node:timers/promises'
import { pool } from './source.mjs'

const host=new URL(process.argv[2])
if(host.protocol!=='https:'||host.pathname!=='/')throw Error('Use an HTTPS origin')
const rules=readFileSync('dist/_redirects','utf8').trim().split(/\r?\n/)
const verified=new Set()
async function head(path){
 await delay(350)
 return fetch(new URL(path,host),{method:'HEAD',redirect:'manual',signal:AbortSignal.timeout(15000)})
}
await pool(rules,async rule=>{
 const [from,to]=rule.split(' ')
 const res=await head(from)
 if(res.status!==301||new URL(res.headers.get('location'),host).href!==new URL(to,host).href)
   throw Error(from+' got '+res.status+' '+res.headers.get('location'))
 if(!verified.has(to)){
  const end=await head(to)
  if(end.status!==200)throw Error(to+' got '+end.status)
  verified.add(to)
 }
})
console.log(rules.length,'301 responses;',verified.size,'unique destinations returned 200')
