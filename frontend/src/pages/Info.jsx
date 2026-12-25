import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { api } from '../api'
import { useAuth } from '../AuthContext'
import { openChat } from '../components/chat'
import TopNav from '../TopNav'
import './Courses.css'
import './Detail.css'
import './Info.css'

function Page({ title, lead, children }) {
  return (
    <div className="cr">
      <TopNav active={null} />
      <main className="dt in">
        <h1>{title}</h1>
        <p className="in-lead">{lead}</p>
        {children}
      </main>
    </div>
  )
}

const HELP = [
  ['Where should I start?', 'Start with Stage 1 on the Courses page, or open the Roadmap and pick the role you are aiming for. It lists the courses in order.'],
  ['How is my progress saved?', 'Log in, then use “Mark complete” on a module, question or milestone. Your progress is saved to your account and shown on your dashboard.'],
  ['Where are my notes, plan and resume?', 'Notes are saved to your account when you are logged in. Your study plan and resume stay in the browser you used, so they do not show up on another device. Save the resume as a PDF to take it with you.'],
  ['How do I get a certificate?', 'Finish every module of a course. The certificate then appears on the course page and on your dashboard, and you can download it.'],
  ['What does Pro include?', 'Pro opens the advanced courses with one payment. The other courses, interview prep, projects, flashcards and the Playground are free. The first module of every Pro course is free too.'],
  ['I paid but my courses are still locked.', 'Wait a few minutes and reload the page. If they are still locked, send us your payment ID from the Contact page. Do not pay a second time.'],
  ['I forgot my password. What now?', 'Password reset by email is not available yet. If you signed up with Google or Microsoft, use that button on the login page. Otherwise, send us a message from the Contact page.'],
  ['Do I need to install anything to run Verilog?', 'No. The Verilog Playground compiles, simulates and shows waveforms in your browser.'],
  ['The site says it cannot reach the server.', 'Check your connection and try again in a minute. You can still read lessons and use the Playground, but progress is not saved until the server is back.'],
]

export function Help() {
  const nav = useNavigate()
  return (
    <Page title="Help centre" lead="Quick answers about using DiveInSILICON.">
      <section className="in-card dt-glass">
        {HELP.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}
      </section>
      <div className="in-acts">
        <button type="button" className="cr-go" onClick={() => openChat()}>Ask Sili</button>
        <button type="button" className="cr-pill" onClick={() => nav('/contact')}>Contact us</button>
      </div>
    </Page>
  )
}

const TOPICS = [['question', 'Question'], ['feedback', 'Feedback'], ['bug', 'Something is broken'], ['account', 'Account or password']]

export function Contact() {
  const { user } = useAuth()
  const [params] = useSearchParams()
  const wanted = params.get('topic')
  const [topic, setTopic] = useState(TOPICS.some(([id]) => id === wanted) ? wanted : 'question')
  const [email, setEmail] = useState(null)   // null = not edited, so the signed-in email can fill in
  const [message, setMessage] = useState('')
  const [state, setState] = useState('idle')
  const [error, setError] = useState('')

  const submit = async e => {
    e.preventDefault()
    setState('busy'); setError('')
    try {
      await api('/contact', { method: 'POST', body: { topic, email: email ?? user?.email ?? '', message } })
      setState('sent'); setMessage('')
    } catch (err) { setError(err.message); setState('idle') }
  }

  return (
    <Page title="Contact us" lead="Ask a question, report a problem or tell us what to improve.">
      <section className="in-card dt-glass">
        {state === 'sent' ? (
          <div role="status">
            <h2>Message sent</h2>
            <p>Thank you. If a reply is needed, we will use the email you gave.</p>
            <div className="in-acts"><button type="button" className="cr-go" onClick={() => setState('idle')}>Send another</button></div>
          </div>
        ) : (
          <form className="in-form" onSubmit={submit}>
            <label htmlFor="ct-topic">Topic</label>
            <select id="ct-topic" value={topic} onChange={e => setTopic(e.target.value)}>{TOPICS.map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select>
            <label htmlFor="ct-email">Your email</label>
            <input id="ct-email" type="email" autoComplete="email" maxLength={254} required value={email ?? user?.email ?? ''} onChange={e => setEmail(e.target.value)} />
            <label htmlFor="ct-msg">Message</label>
            <textarea id="ct-msg" required minLength={10} maxLength={4000} value={message} onChange={e => setMessage(e.target.value)} />
            {error && <p className="db-msg db-bad" role="alert">{error}</p>}
            <button type="submit" className="cr-go" disabled={state === 'busy'}>{state === 'busy' ? 'Sending…' : 'Send message'}</button>
          </form>
        )}
      </section>
    </Page>
  )
}

export function Privacy() {
  return (
    <Page title="Privacy notice" lead="What DiveInSILICON stores and why.">
      <section className="in-card dt-glass">
        <h2>What we store</h2>
        <ul>
          <li>Your name and email address, to run your account.</li>
          <li>A hashed version of your password, if you signed up with email. We never store the password itself.</li>
          <li>An account identifier from Google or Microsoft, if you sign in that way.</li>
          <li>The steps you mark as done and the days you were active, for your progress, streak and certificates.</li>
          <li>The notes you write next to lessons, questions and problems.</li>
          <li>Your Pro purchases: order ID, payment ID, amount and status. We never receive your card or UPI details.</li>
          <li>Messages you send from the Contact page, with the email address you give.</li>
        </ul>
        <h2>In your browser</h2>
        <p>Your browser keeps a sign-in token and your light or dark theme choice. It also keeps your study plan, mock test results, practice code and resume. We do not receive those. Your chat with Sili is kept only for the current browser tab.</p>
        <h2>Sili, the study assistant</h2>
        <p>When AI answers are switched on, your chat messages are sent to an AI provider (Google Gemini or OpenAI) to write the reply. Do not share private information in the chat.</p>
        <h2>Other services</h2>
        <p>Payments are handled by Razorpay, which receives your name and email address to fill in the payment form. Fonts load from Google Fonts, and course videos, where available, load from YouTube. These services receive your IP address when your browser connects to them.</p>
        <h2>Your choices</h2>
        <p>You can change your name and password from the dashboard. To ask about your data or have your account deleted, use the Contact page.</p>
      </section>
    </Page>
  )
}

export function Terms() {
  return (
    <Page title="Terms of use" lead="The basics of using DiveInSILICON.">
      <section className="in-card dt-glass">
        <h2>Your account</h2>
        <p>Use your own details and keep your password private. You are responsible for what happens in your account.</p>
        <h2>Fair use</h2>
        <p>Use the site for learning. Do not try to break into it, overload it or access other people’s accounts.</p>
        <h2>Learning content</h2>
        <p>Lessons, questions and answers from Sili are study material and can contain mistakes. Check important details against official documentation before using them in real work.</p>
        <h2>Pro</h2>
        <p>Pro is a one-time payment that opens the Pro courses on the account that paid. It is not a subscription and does not renew. Please do not share Pro lessons or your account.</p>
        <h2>Certificates, companies and internships</h2>
        <p>Certificates show that you completed a course here. They are not an accredited qualification. Company tracks are study suggestions, and internship tracks help you prepare. Neither is a job offer or an endorsement by any company.</p>
        <h2>Changes</h2>
        <p>Courses and features may change as the site grows. Questions about these terms can be sent from the Contact page.</p>
      </section>
    </Page>
  )
}
