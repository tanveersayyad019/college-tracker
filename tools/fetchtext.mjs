/**
 * Fetch a page and print readable text, so official deadline pages can be read
 * directly from the shell. Usage:
 *   node fetchtext.mjs <url> [filterRegex]
 */
const [url, filter] = process.argv.slice(2)
if (!url) {
  console.error('usage: node fetchtext.mjs <url> [filterRegex]')
  process.exit(2)
}

const res = await fetch(url, {
  redirect: 'follow',
  headers: {
    'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36',
    accept: 'text/html,application/xhtml+xml',
  },
})
console.log(`### ${res.status} ${res.url}`)
if (!res.ok) process.exit(1)

const html = await res.text()

const text = html
  .replace(/<script[\s\S]*?<\/script>/gi, ' ')
  .replace(/<style[\s\S]*?<\/style>/gi, ' ')
  .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
  .replace(/<!--[\s\S]*?-->/g, ' ')
  .replace(/<\/(p|div|li|tr|h[1-6]|section|article|td|th|br)>/gi, '\n')
  .replace(/<br\s*\/?>/gi, '\n')
  .replace(/<[^>]+>/g, ' ')
  .replace(/&nbsp;/g, ' ')
  .replace(/&amp;/g, '&')
  .replace(/&#8217;|&rsquo;/g, '’')
  .replace(/&#8211;|&ndash;/g, '–')
  .replace(/&#8212;|&mdash;/g, '—')
  .replace(/&quot;/g, '"')
  .replace(/&lt;/g, '<')
  .replace(/&gt;/g, '>')
  .replace(/[ \t ]+/g, ' ')
  .split('\n')
  .map((l) => l.trim())
  .filter(Boolean)

const re = filter ? new RegExp(filter, 'i') : null
const seen = new Set()
for (const line of text) {
  if (re && !re.test(line)) continue
  if (line.length < 3 || seen.has(line)) continue
  seen.add(line)
  console.log(line)
}
