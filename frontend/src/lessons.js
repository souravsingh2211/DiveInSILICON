// Full lesson notes. Free courses live in src/lessons/<course id>.md, one "## module title" section per module.
// Notes of Pro courses are not here: the backend sends them only to accounts with Pro.
const files = import.meta.glob('./lessons/*.md', { query: '?raw', import: 'default' })

/** { module title: markdown } for one free course; {} when it has no notes. */
export async function loadLessons(id) {
  const load = files[`./lessons/${id}.md`]
  if (!load) return {}
  const text = (await load()).replace(/\r\n/g, '\n')
  return Object.fromEntries(text.split(/^## /m).slice(1).map(part => { const n = part.indexOf('\n'); return [part.slice(0, n).trim(), part.slice(n).trim()] }))
}
