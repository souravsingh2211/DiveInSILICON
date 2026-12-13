import { useState } from 'react'

// Renders the small Markdown subset Sili uses: paragraphs, headings, bullet and numbered lists,
// fenced code blocks, `code`, **bold**, *italic* and [links](/path or https://...).
// Builds React elements only (no innerHTML), so model output cannot inject markup.

const INLINE = /(`[^`\n]+`|\*\*[^*\n]+\*\*|\*[^*\s][^*\n]*\*|\[[^\]\n]+\]\((?:\/[^\s)]*|https?:\/\/[^\s)]+)\))/g

function Inline({ text, onNavigate }) {
  return text.split(INLINE).map((part, i) => {
    if (!part) return null
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) return <code key={i}>{part.slice(1, -1)}</code>
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) return <strong key={i}>{part.slice(2, -2)}</strong>
    const link = part.match(/^\[([^\]]+)\]\((\S+)\)$/)
    if (link) {
      const [, label, href] = link
      return href.startsWith('/')
        ? <a key={i} href={href} onClick={e => { e.preventDefault(); onNavigate(href) }}>{label}</a>
        : <a key={i} href={href} target="_blank" rel="noopener noreferrer">{label}</a>
    }
    if (part.length > 2 && part.startsWith('*') && part.endsWith('*')) return <em key={i}>{part.slice(1, -1)}</em>
    return <span key={i}>{part}</span>
  })
}

function CodeBlock({ lang, code }) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try { await navigator.clipboard.writeText(code); setCopied(true); setTimeout(() => setCopied(false), 1500) } catch { /* clipboard blocked */ }
  }
  return (
    <div className="scm-code">
      <div className="scm-code-bar">
        <span>{lang || 'code'}</span>
        <button type="button" onClick={copy}>{copied ? 'Copied' : 'Copy'}</button>
      </div>
      <pre><code>{code}</code></pre>
    </div>
  )
}

function parse(text) {
  const lines = text.replace(/\r\n/g, '\n').split('\n')
  const blocks = []
  let para = []
  const flush = () => { if (para.length) { blocks.push({ type: 'p', text: para.join('\n') }); para = [] } }
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    const fence = line.match(/^\s*```\s*([\w+#-]*)\s*$/)
    if (fence) {
      flush()
      const code = []
      i++
      while (i < lines.length && !/^\s*```\s*$/.test(lines[i])) code.push(lines[i++])
      blocks.push({ type: 'code', lang: fence[1], text: code.join('\n') })
      continue
    }
    const bullet = line.match(/^\s*[-*•]\s+(.*)$/)
    const num = line.match(/^\s*(\d+)[.)]\s+(.*)$/)
    if (bullet || num) {
      flush()
      const type = bullet ? 'ul' : 'ol'
      const last = blocks[blocks.length - 1]
      const item = bullet ? bullet[1] : num[2]
      if (last && last.type === type && !last.closed) last.items.push(item)
      else blocks.push({ type, items: [item], start: num ? Number(num[1]) : 1 })
      continue
    }
    const head = line.match(/^\s*#{1,4}\s+(.*)$/)
    if (head) { flush(); blocks.push({ type: 'h', text: head[1] }); continue }
    if (!line.trim()) {
      flush()
      const last = blocks[blocks.length - 1]
      if (last && (last.type === 'ul' || last.type === 'ol')) last.closed = true
      continue
    }
    const last = blocks[blocks.length - 1]
    if (!para.length && last && (last.type === 'ul' || last.type === 'ol') && !last.closed && /^\s{2,}\S/.test(line)) {
      last.items[last.items.length - 1] += ' ' + line.trim()
      continue
    }
    para.push(line)
  }
  flush()
  return blocks
}

export default function ChatMarkdown({ text, onNavigate }) {
  return parse(text).map((b, i) => {
    if (b.type === 'code') return <CodeBlock key={i} lang={b.lang} code={b.text} />
    if (b.type === 'h') return <p key={i} className="scm-h"><Inline text={b.text} onNavigate={onNavigate} /></p>
    if (b.type === 'ul') return <ul key={i}>{b.items.map((it, j) => <li key={j}><Inline text={it} onNavigate={onNavigate} /></li>)}</ul>
    if (b.type === 'ol') return <ol key={i} start={b.start}>{b.items.map((it, j) => <li key={j}><Inline text={it} onNavigate={onNavigate} /></li>)}</ol>
    return <p key={i}><Inline text={b.text} onNavigate={onNavigate} /></p>
  })
}
