import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../AuthContext'
import { useProgress, itemKey } from '../ProgressContext'
import { CATALOG } from '../catalog.data'
import { STEPS } from '../details.data'
import TopNav from '../TopNav'
import './Courses.css'
import './Catalog.css'
import './Detail.css'
import './Info.css'
import './Flashcards.css'

const BANKS = CATALOG.interview.items.filter(x => x.tag === 'Question bank')
const cardsOf = id => BANKS.filter(b => id === 'all' || b.id === id).flatMap(b => STEPS[b.id].map((s, i) => ({ ...s, i, bank: b })))
const shuffle = list => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1));[a[i], a[j]] = [a[j], a[i]] } return a }

export default function Flashcards() {
  const nav = useNavigate()
  const [params, setParams] = useSearchParams()
  const deckId = BANKS.some(b => b.id === params.get('deck')) ? params.get('deck') : 'all'
  return (
    <div className="cr">
      <TopNav active="/interview" />
      <main className="dt in">
        <button type="button" className="dt-back" onClick={() => nav('/interview')}>&larr; Interview prep</button>
        <h1>Flashcards</h1>
        <p className="in-lead">Say the answer out loud, flip the card, then be honest. Cards you miss come back at the end.</p>
        <div className="cr-chips fc-decks" role="group" aria-label="Choose a deck">
          {[{ id: 'all', title: 'All topics' }, ...BANKS].map(b => <button key={b.id} type="button" className={'cr-chip' + (deckId === b.id ? ' cr-on' : '')} aria-pressed={deckId === b.id} onClick={() => setParams(b.id === 'all' ? {} : { deck: b.id }, { replace: true })}>{b.title}</button>)}
        </div>
        <Deck key={deckId} id={deckId} />
      </main>
    </div>
  )
}

function Deck({ id }) {
  const { user } = useAuth()
  const { steps, toggle } = useProgress()
  const [queue, setQueue] = useState(() => shuffle(cardsOf(id)))
  const [flipped, setFlipped] = useState(false)
  const [known, setKnown] = useState(0)
  const [again, setAgain] = useState(0)
  const [error, setError] = useState('')
  const card = queue[0]
  const total = known + queue.length

  const answer = knew => {
    setFlipped(false); setError('')
    setQueue(q => (knew ? q.slice(1) : [...q.slice(1), q[0]]))
    if (!knew) { setAgain(n => n + 1); return }
    setKnown(n => n + 1)
    const key = itemKey('interview', card.bank.id)
    if (user && !steps(key).includes(card.i)) toggle(key, card.i).catch(e => setError(e.message))
  }
  const restart = () => { setQueue(shuffle(cardsOf(id))); setKnown(0); setAgain(0); setFlipped(false) }

  // Space flips; 1 = again, 2 = knew it
  useEffect(() => {
    const onKey = e => {
      if (!card || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(e.target.tagName)) return
      if (e.key === ' ') { e.preventDefault(); setFlipped(f => !f) }
      else if (flipped && e.key === '1') answer(false)
      else if (flipped && e.key === '2') answer(true)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  return (
    <>
      <div className="fc-prog"><div className="cr-bar2" role="progressbar" aria-label="Cards known" aria-valuenow={known} aria-valuemin="0" aria-valuemax={total}><i style={{ width: `${100 * known / total}%` }} /></div><span>{known} of {total} known</span></div>
      {card ? (
        <>
          <button type="button" className={'fc-card' + (flipped ? ' is-flipped' : '')} key={`${card.bank.id}-${card.i}-${known + again}`} onClick={() => setFlipped(f => !f)}>
            <small>{card.bank.title} · {flipped ? 'Answer' : 'Question'}</small>
            {flipped ? <span className="fc-a">{card.a || card.d}</span> : <><b>{card.t}</b>{card.d && <span>{card.d}</span>}</>}
            <em>{flipped ? 'Click to see the question' : 'Click or press Space to flip'}</em>
          </button>
          <div className="in-acts fc-acts">
            <button type="button" className="cr-pill" disabled={!flipped} onClick={() => answer(false)}>Show again</button>
            <button type="button" className="cr-go" disabled={!flipped} onClick={() => answer(true)}>I knew it</button>
          </div>
        </>
      ) : (
        <section className="in-card dt-glass" role="status">
          <h2>Deck finished</h2>
          <p>You got through {known} cards{again ? ` and repeated ${again} on the way.` : ' without missing one.'} {user ? 'They are marked as practised on your account.' : 'Log in next time to save your practice.'}</p>
          <div className="in-acts"><button type="button" className="cr-go" onClick={restart}>Go again</button></div>
        </section>
      )}
      {error && <p className="db-msg db-bad" role="alert">{error}</p>}
    </>
  )
}
