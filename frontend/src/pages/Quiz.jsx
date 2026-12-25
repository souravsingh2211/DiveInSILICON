import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { QUIZ, QUIZ_TOPICS } from '../practice/quiz.data'
import TopNav from '../TopNav'
import './Courses.css'
import './Detail.css'
import './Info.css'
import './Practice.css'
import './Quiz.css'

const COUNT = 10, SECONDS = 60, STORE = 'dis_quiz'
const shuffle = list => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1));[a[i], a[j]] = [a[j], a[i]] } return a }
const readPast = () => { try { const v = JSON.parse(localStorage.getItem(STORE)); return Array.isArray(v) ? v : [] } catch { return [] } }
const clock = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
const nameOf = topic => topic || 'All topics'

// A mixed test takes questions from every topic in turn, so none is left out
function draw(topic) {
  if (topic) return shuffle(QUIZ.filter(q => q[0] === topic)).slice(0, COUNT)
  const piles = shuffle(QUIZ_TOPICS).map(t => shuffle(QUIZ.filter(q => q[0] === t)))
  return shuffle(Array.from({ length: COUNT }, (_, i) => piles[i % piles.length][Math.floor(i / piles.length)]))
}

export default function Quiz() {
  const nav = useNavigate()
  const [test, setTest] = useState(null)      // { topic, items: [{ topic, q, options, right, why }], end }
  const [picks, setPicks] = useState([])
  const [result, setResult] = useState(null)
  const [past, setPast] = useState(readPast)

  const start = topic => {
    const items = draw(topic).map(([t, q, options, why]) => ({ topic: t, q, options: shuffle(options), right: options[0], why }))
    setPicks(Array(items.length).fill(null)); setResult(null)
    setTest({ topic, items, end: Date.now() + items.length * SECONDS * 1000 })
    window.scrollTo(0, 0)
  }
  const finish = useCallback(late => {
    const score = test.items.filter((x, i) => picks[i] === x.right).length
    const next = [{ topic: test.topic, score, of: test.items.length, day: new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) }, ...readPast()].slice(0, 20)
    try { localStorage.setItem(STORE, JSON.stringify(next)) } catch { /* storage blocked */ }
    setPast(next); setResult({ score, late }); window.scrollTo(0, 0)
  }, [test, picks])

  return (
    <div className="cr">
      <TopNav active="/practice" />
      <main className="dt in">
        <button type="button" className="dt-back" onClick={() => (test && !result ? window.confirm('Leave this test? It will not be scored.') && setTest(null) : test ? setTest(null) : nav('/practice'))}>&larr; {test ? 'All tests' : 'Practice'}</button>
        {!test && <Choose past={past} start={start} />}
        {test && !result && <Running test={test} picks={picks} setPicks={setPicks} finish={finish} />}
        {test && result && <Result test={test} picks={picks} result={result} again={() => start(test.topic)} other={() => setTest(null)} />}
      </main>
    </div>
  )
}

function Choose({ past, start }) {
  const best = topic => past.filter(p => p.topic === topic).reduce((a, p) => Math.max(a, p.score), -1)
  return (
    <>
      <h1>Timed mock test</h1>
      <p className="in-lead">{COUNT} questions in {COUNT * SECONDS / 60} minutes, like the first screening round of many companies. You see the answers and the reasons at the end.</p>
      <ul className="qz-pick">
        {['', ...QUIZ_TOPICS].map(t => (
          <li key={t}><button type="button" className={'dt-glass' + (t ? '' : ' qz-all')} onClick={() => start(t)}>
            <b>{nameOf(t)}</b>
            <span>{best(t) >= 0 ? `Your best: ${best(t)} of ${COUNT}` : t ? 'Not tried yet' : 'A mix of everything, the closest to a real test'}</span>
          </button></li>
        ))}
      </ul>
      {past.length > 0 && <section className="in-card dt-glass">
        <h2>Your last tests</h2>
        <ul className="qz-past">{past.slice(0, 5).map((p, i) => <li key={i}><span>{p.day}</span><b>{nameOf(p.topic)}</b><span>{p.score} of {p.of}</span></li>)}</ul>
        <p>Kept in this browser only.</p>
      </section>}
    </>
  )
}

function Running({ test, picks, setPicks, finish }) {
  const [at, setAt] = useState(0)
  const [left, setLeft] = useState(() => Math.ceil((test.end - Date.now()) / 1000))
  const n = test.items.length, item = test.items[at], open = picks.filter(p => p == null).length

  useEffect(() => {
    const t = setInterval(() => setLeft(Math.ceil((test.end - Date.now()) / 1000)), 250)
    return () => clearInterval(t)
  }, [test])
  useEffect(() => { if (left <= 0) finish(true) }, [left, finish])

  const pick = o => setPicks(p => p.map((x, i) => (i === at ? o : x)))
  // Keys 1 to 4 choose an answer, the arrows move between questions
  useEffect(() => {
    const onKey = e => {
      if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return
      const o = /^[1-4]$/.test(e.key) && item.options[e.key - 1]
      if (o) setPicks(p => p.map((x, i) => (i === at ? o : x)))
      else if (e.key === 'ArrowRight') setAt(i => Math.min(i + 1, n - 1))
      else if (e.key === 'ArrowLeft') setAt(i => Math.max(i - 1, 0))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [item, at, n, setPicks])

  const end = () => { if (!open || window.confirm(`${open} ${open === 1 ? 'question has' : 'questions have'} no answer yet. Finish anyway?`)) finish(false) }
  return (
    <>
      <div className="qz-bar">
        <h1>{nameOf(test.topic)}</h1>
        <span className={'qz-clock' + (left <= 60 ? ' is-low' : '')} role="timer" aria-label={`Time left ${clock(Math.max(0, left))}`}>{clock(Math.max(0, left))}</span>
      </div>
      <div className="qz-dots" role="group" aria-label="Questions">
        {test.items.map((_, i) => <button key={i} type="button" className={picks[i] != null ? 'has' : ''} aria-current={i === at} aria-label={`Question ${i + 1}, ${picks[i] != null ? 'answered' : 'open'}`} onClick={() => setAt(i)}>{i + 1}</button>)}
      </div>
      <section className="in-card dt-glass qz-card" key={at}>
        <small>{item.topic}</small>
        <h2 id="qz-q">{item.q}</h2>
        <div className="qz-opts" role="radiogroup" aria-labelledby="qz-q">
          {item.options.map((o, i) => <button key={o} type="button" role="radio" aria-checked={picks[at] === o} onClick={() => pick(o)}><i aria-hidden="true">{i + 1}</i>{o}</button>)}
        </div>
      </section>
      <div className="in-acts qz-acts">
        <button type="button" className="cr-pill" disabled={!at} onClick={() => setAt(at - 1)}>Back</button>
        {at < n - 1 && <button type="button" className="cr-go" onClick={() => setAt(at + 1)}>Next</button>}
        <button type="button" className={at === n - 1 ? 'cr-go' : 'cr-pill'} onClick={end}>Finish test</button>
      </div>
    </>
  )
}

function Result({ test, picks, result, again, other }) {
  const nav = useNavigate()
  const n = test.items.length, p = result.score / n
  const weak = QUIZ_TOPICS.filter(t => { const all = test.items.map((x, i) => [x, picks[i]]).filter(([x]) => x.topic === t); return all.length && all.filter(([x, a]) => a === x.right).length < all.length / 2 })
  return (
    <>
      <h1>{result.score} of {n} right</h1>
      <p className="in-lead">{result.late ? 'Time ran out, so the test ended by itself. ' : ''}{p === 1 ? 'A perfect round.' : p >= .7 ? 'Good. Read the ones you missed and try again tomorrow.' : p >= .4 ? 'You are getting there. The reasons below show what to revise.' : 'This topic needs more time. Start with the reasons below.'}{weak.length > 0 && !test.topic ? ` Revise first: ${weak.join(', ')}.` : ''}</p>
      <div className="in-acts">
        <button type="button" className="cr-go" onClick={again}>New test, {nameOf(test.topic).toLowerCase()}</button>
        <button type="button" className="cr-pill" onClick={other}>Choose another topic</button>
        <button type="button" className="cr-pill" onClick={() => nav('/flashcards')}>Revise with flashcards</button>
      </div>
      <ol className="qz-review">
        {test.items.map((x, i) => {
          const ok = picks[i] === x.right
          return (
            <li key={x.q} className="dt-glass">
              <small className={ok ? 'ok' : 'no'}>{ok ? 'Right' : picks[i] == null ? 'No answer' : 'Wrong'}<i>{x.topic}</i></small>
              <h2>{i + 1}. {x.q}</h2>
              {!ok && picks[i] != null && <p>You chose: {picks[i]}</p>}
              <p><b>Answer: {x.right}</b></p>
              <p>{x.why}</p>
            </li>
          )
        })}
      </ol>
    </>
  )
}
