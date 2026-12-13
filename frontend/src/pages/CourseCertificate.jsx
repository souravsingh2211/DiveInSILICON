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

async function draw({ name, course, skills, date, id }) {
  try { await document.fonts.ready } catch { /* fonts API missing: system fonts are fine */ }
  const c = document.createElement('canvas')
  c.width = W; c.height = H
  const ctx = c.getContext('2d')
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

  const download = async () => {
    const c = await draw(data)
    const a = document.createElement('a')
    a.href = c.toDataURL('image/png')
    a.download = `DiveInSILICON-${course.id}-certificate.png`
    a.click()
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
          <button type="button" className="cr-go" onClick={download}>Download certificate</button>
          <a className="dt-btn" href={linkedIn} target="_blank" rel="noopener noreferrer">Add to LinkedIn</a>
        </div>
      </div>
      {preview && <img className="dt-cert-img" src={preview} alt={`Certificate of completion for ${course.title}`} />}
    </section>
  )
}
