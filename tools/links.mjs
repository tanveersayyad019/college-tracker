const [url, filter] = process.argv.slice(2)
const res = await fetch(url, { redirect: 'follow', headers: { 'user-agent': 'Mozilla/5.0 Chrome/126' } })
console.log(`### ${res.status} ${res.url}`)
const html = await res.text()
const re = filter ? new RegExp(filter, 'i') : null
const out = new Set()
for (const m of html.matchAll(/<a[^>]+href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
  const href = new URL(m[1], res.url).href
  const label = m[2].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
  const line = `${label.slice(0, 70).padEnd(70)} ${href}`
  if (re && !re.test(line)) continue
  out.add(line)
}
console.log([...out].join('\n'))
