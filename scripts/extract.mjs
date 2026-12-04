import fs from 'node:fs'
const src = fs.readFileSync(process.argv[2], 'utf8')
function grab(name) {
  const start = src.indexOf(`const ${name} = [`)
  let i = src.indexOf('[', start), depth = 0, inStr = null
  for (let j = i; j < src.length; j++) {
    const c = src[j]
    if (inStr) { if (c === '\\') { j++; continue } if (c === inStr) inStr = null; continue }
    if (c === "'" || c === '"' || c === '`') { inStr = c; continue }
    if (c === '[') depth++
    if (c === ']') { depth--; if (depth === 0) return new Function(`return ${src.slice(i, j + 1)}`)() }
  }
}
fs.mkdirSync('src/data', { recursive: true })
const tips = grab('TIPS'), guides = grab('PREDEFINED_GUIDES')
fs.writeFileSync('src/data/santo-grial-tips.json', JSON.stringify(tips, null, 1))
fs.writeFileSync('src/data/guides.json', JSON.stringify(guides, null, 1))
console.log(tips.length, 'phases', tips.reduce((a, p) => a + p.items.length, 0), 'tips;', guides.length, 'guides')
console.log(tips.map(p => p.phase).join(' | '))
console.log([...new Set(guides.map(g => g.category))].join(','))
