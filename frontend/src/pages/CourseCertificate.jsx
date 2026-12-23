import { useEffect, useState } from 'react'

const W = 1600, H = 1130

// Short, stable ID for one learner and one course, printed on the certificate.
function certId(userId, courseId) {
  let h = 2166136261
  for (const ch of `${userId}:${courseId}`) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) }
  return 'DIS-' + (h >>> 0).toString(36).toUpperCase().padStart(7, '0')
}

function fit(ctx, text, font, size, maxWidth) {
  let s = size
  do { ctx.font = `${font.replace('{s}', s)}` } while (ctx.measureText(text).width > maxWidth && (s -= 2) > 20)
}

async function draw({ name, course, skills, date, id }, scale = 1) {
  try { await document.fonts.ready } catch { /* fonts API missing: system fonts are fine */ }
  const c = document.createElement('canvas')
  c.width = W * scale; c.height = H * scale
  const ctx = c.getContext('2d')
  ctx.scale(scale, scale)
  const D = "'Exo 2','Arial Black',system-ui,sans-serif", T = "'Public Sans',Arial,sans-serif"

  // background and frame
  const bg = ctx.createLinearGradient(0, 0, W, H)
  bg.addColorStop(0, '#f6f8ff'); bg.addColorStop(1, '#e8eeff')
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H)
  ctx.strokeStyle = '#2f5bff'; ctx.lineWidth = 6; ctx.strokeRect(40, 40, W - 80, H - 80)
  ctx.strokeStyle = 'rgba(47,91,255,.25)'; ctx.lineWidth = 2; ctx.strokeRect(62, 62, W - 124, H - 124)

  // chip mark
  ctx.save(); ctx.translate(W / 2 - 34, 120)
  ctx.strokeStyle = '#2f5bff'; ctx.lineWidth = 5; ctx.lineCap = 'round'
  for (const p of [18, 34, 50]) {
    ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, 12); ctx.moveTo(p, 56); ctx.lineTo(p, 68)
    ctx.moveTo(0, p); ctx.lineTo(12, p); ctx.moveTo(56, p); ctx.lineTo(68, p); ctx.stroke()
  }
  ctx.fillStyle = '#2f5bff'; ctx.beginPath(); ctx.roundRect(10, 10, 48, 48, 10); ctx.fill()
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.beginPath(); ctx.roundRect(24, 24, 20, 20, 4); ctx.stroke()
  ctx.restore()

  ctx.textAlign = 'center'; ctx.fillStyle = '#0e1b33'
  ctx.font = `800 34px ${D}`; ctx.fillText('DiveInSILICON', W / 2, 250)
  ctx.fillStyle = '#5a6884'; ctx.font = `600 26px ${T}`
  ctx.fillText('CERTIFICATE OF COMPLETION', W / 2, 330)

  ctx.font = `400 28px ${T}`; ctx.fillText('This certifies that', W / 2, 420)
  ctx.fillStyle = '#0e1b33'; fit(ctx, name, `800 {s}px ${D}`, 84, W - 300); ctx.fillText(name, W / 2, 520)
  ctx.strokeStyle = 'rgba(14,27,51,.2)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(W / 2 - 360, 555); ctx.lineTo(W / 2 + 360, 555); ctx.stroke()

  ctx.fillStyle = '#5a6884'; ctx.font = `400 28px ${T}`; ctx.fillText('has completed every module of', W / 2, 625)
  ctx.fillStyle = '#2f5bff'; fit(ctx, course, `800 {s}px ${D}`, 56, W - 260); ctx.fillText(course, W / 2, 705)
  ctx.fillStyle = '#5a6884'; ctx.font = `400 24px ${T}`; ctx.fillText(`Skills: ${skills.join(' · ')}`, W / 2, 765)

  // footer: date, id
  ctx.fillStyle = '#0e1b33'; ctx.font = `700 26px ${T}`
  ctx.fillText(date, W / 2 - 380, 930); ctx.fillText(id, W / 2 + 380, 930)
  ctx.fillStyle = '#5a6884'; ctx.font = `400 20px ${T}`
  ctx.fillText('Date', W / 2 - 380, 965); ctx.fillText('Certificate ID', W / 2 + 380, 965)
  ctx.strokeStyle = 'rgba(14,27,51,.2)'
  for (const x of [W / 2 - 380, W / 2 + 380]) { ctx.beginPath(); ctx.moveTo(x - 150, 895); ctx.lineTo(x + 150, 895); ctx.stroke() }
  return c
}

// PDF text string as UTF-16BE hex, so any name (Hindi, accents...) survives in the document title.
function pdfText(s) {
  let hex = 'FEFF'
  for (let i = 0; i < s.length; i++) hex += s.charCodeAt(i).toString(16).padStart(4, '0')
  return `<${hex}>`
}

// One-page landscape A4 PDF with the canvas as a full-page JPEG. No library needed:
// a PDF is a few numbered objects plus a table of their byte offsets.
async function canvasToPdf(canvas, title) {
  const blob = await new Promise(r => canvas.toBlob(r, 'image/jpeg', 0.92))
  const jpeg = new Uint8Array(await blob.arrayBuffer())
  const pw = 842, ph = 595 // A4 landscape in points; the certificate has the same shape
  const enc = new TextEncoder()
  const parts = [], offsets = []
  let len = 0
  const add = x => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); len += b.length }
  const obj = (n, body) => { offsets[n] = len; add(`${n} 0 obj\n`); body(); add('\nendobj\n') }
  const content = `q ${pw} 0 0 ${ph} 0 0 cm /Im0 Do Q`

  add('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n')
  obj(1, () => add('<< /Type /Catalog /Pages 2 0 R >>'))
  obj(2, () => add('<< /Type /Pages /Kids [3 0 R] /Count 1 >>'))
  obj(3, () => add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pw} ${ph}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`))
  obj(4, () => {
    add(`<< /Type /XObject /Subtype /Image /Width ${canvas.width} /Height ${canvas.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`)
    add(jpeg); add('\nendstream')
  })
  obj(5, () => add(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`))
  obj(6, () => add(`<< /Title ${pdfText(title)} /Producer (DiveInSILICON) >>`))
  const xref = len
  add(`xref\n0 7\n0000000000 65535 f \n${offsets.slice(1).map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('')}`)
  add(`trailer\n<< /Size 7 /Root 1 0 R /Info 6 0 R >>\nstartxref\n${xref}\n%%EOF`)
  return new Blob(parts, { type: 'application/pdf' })
}

// Shown on a course page once every module is marked complete.
export default function CourseCertificate({ user, course }) {
  const [preview, setPreview] = useState(null)
  const [now] = useState(() => new Date())
  const date = now.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })
  const id = certId(user.id, course.id)
  const data = { name: user.name, course: course.title, skills: course.skills, date, id }

  useEffect(() => {
    let live = true
    draw({ name: user.name, course: course.title, skills: course.skills, date, id }).then(c => { if (live) setPreview(c.toDataURL('image/png')) })
    return () => { live = false }
  }, [user.name, course.title, course.skills, date, id])

  const [busy, setBusy] = useState(false)
  const download = async () => {
    setBusy(true)
    try {
      const pdf = await canvasToPdf(await draw(data, 2), `${course.title} certificate - ${user.name}`)
      const url = URL.createObjectURL(pdf)
      const a = document.createElement('a')
      a.href = url
      a.download = `DiveInSILICON-${course.id}-certificate.pdf`
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 10000)
    } finally {
      setBusy(false)
    }
  }

  const linkedIn = 'https://www.linkedin.com/profile/add?' + new URLSearchParams({
    startTask: 'CERTIFICATION_NAME', name: course.title, organizationName: 'DiveInSILICON',
    issueYear: String(now.getFullYear()), issueMonth: String(now.getMonth() + 1), certId: id,
  })

  return (
    <section className="dt-cert dt-glass" aria-labelledby="cert-h">
      <div className="dt-cert-txt">
        <span className="cr-tag">Course complete</span>
        <h2 id="cert-h">Well done, {user.name.split(' ')[0]}!</h2>
        <p>You finished every module of {course.title}. Download your certificate or add it to your LinkedIn profile.</p>
        <div className="dt-acts">
          <button type="button" className="cr-go" onClick={download} disabled={busy}>{busy ? 'Preparing PDF…' : 'Download PDF'}</button>
          <a className="dt-btn" href={linkedIn} target="_blank" rel="noopener noreferrer">Add to LinkedIn</a>
        </div>
      </div>
      {preview && <img className="dt-cert-img" src={preview} alt={`Certificate of completion for ${course.title}`} />}
    </section>
  )
}
