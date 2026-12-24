import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { streamChat } from '../api'
import { useTheme } from '../ThemeContext'
import ChatMarkdown from './ChatMarkdown'
import { OPEN_CHAT } from './chat'
import './SiteChatbot.css'

const starters = [
  'I am new to VLSI. Where should I start?',
  'Explain setup time in simple words',
  'Suggest a Verilog project for a beginner',
]

// The offline answer engine (and the lesson data it searches) loads only when it is first needed.
const localAnswer = async question => (await import('./siliLocal')).localAnswer(question)

const GREETING = { role: 'assistant', content: 'Hi! I’m Sili, your VLSI learning assistant. Ask me anything about your studies or this website.' }
const STORE = 'sili_chat_v1'
const MAX_KEPT = 40

// The chat survives page changes and reloads for this browser tab only.
function loadChat() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORE) || 'null')
    if (saved && Array.isArray(saved.messages) && saved.messages.length) {
      const messages = saved.messages.filter(m => (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content)
      if (messages.length) return { messages, offline: !!saved.offline }
    }
  } catch { /* ignore broken storage */ }
  return { messages: [GREETING], offline: false }
}

const wait = (ms, signal) => new Promise((resolve, reject) => {
  const t = setTimeout(resolve, ms)
  signal.addEventListener('abort', () => { clearTimeout(t); reject(new DOMException('Aborted', 'AbortError')) }, { once: true })
})

export default function SiteChatbot() {
  const navigate = useNavigate()
  const { dark } = useTheme()
  const [open, setOpen] = useState(false)
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [initial] = useState(loadChat)
  const [messages, setMessages] = useState(initial.messages)
  // offline: the AI service is not set up or unreachable, so answers come from the site's own content
  const [offline, setOffline] = useState(initial.offline)
  const listRef = useRef(null)
  const inputRef = useRef(null)
  const abortRef = useRef(null)

  useEffect(() => {
    if (open) listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' })
  }, [messages, open])

  useEffect(() => {
    if (busy) return
    try { sessionStorage.setItem(STORE, JSON.stringify({ messages: messages.slice(-MAX_KEPT), offline })) } catch { /* storage full or blocked */ }
  }, [messages, offline, busy])

  useEffect(() => {
    if (!open) return undefined
    const onKeyDown = event => { if (event.key === 'Escape') setOpen(false) }
    window.addEventListener('keydown', onKeyDown)
    inputRef.current?.focus()
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open])

  useEffect(() => { if (open && !busy) inputRef.current?.focus() }, [open, busy])

  const setLast = fn => setMessages(current => current.map((message, index) => index === current.length - 1 ? { ...message, content: fn(message.content) } : message))

  const newChat = () => {
    abortRef.current?.abort()
    abortRef.current = null
    setBusy(false)
    setInput('')
    setMessages([GREETING])
  }

  const send = async value => {
    const content = value.trim()
    if (!content || busy) return
    const next = [...messages, { role: 'user', content }, { role: 'assistant', content: '' }]
    setMessages(next)
    setInput('')
    setBusy(true)
    const controller = new AbortController()
    abortRef.current = controller
    let got = ''
    try {
      if (offline) {
        await wait(350, controller.signal)
        const answer = await localAnswer(content)
        setLast(() => answer)
        return
      }
      await streamChat(next.slice(-21, -1).filter(m => m.content), delta => {
        got += delta
        setLast(text => text + delta)
      }, controller.signal)
      if (!got) setLast(() => 'I did not get an answer that time. Please try again.')
    } catch (error) {
      if (error.name === 'AbortError') return
      if (got) { setLast(text => `${text}\n\n*(The answer was cut off: ${error.message || 'connection lost'})*`); return }
      // Too many messages or a too-long chat: tell the user rather than answering offline.
      if (error.status === 429 || error.status === 413 || error.status === 422) { setLast(() => error.message); return }
      // Not configured (503) or server unreachable (0): stay in offline mode for this session.
      if (error.status === 503 || error.status === 0) setOffline(true)
      const answer = await localAnswer(content)
      setLast(() => answer)
    } finally {
      if (abortRef.current === controller) {
        setBusy(false)
        abortRef.current = null
      }
    }
  }

  // openChat() from ./chat opens the panel and can ask a question
  const sendRef = useRef(send)
  useEffect(() => { sendRef.current = send })
  useEffect(() => {
    const onOpen = event => { setOpen(true); if (event.detail?.question) sendRef.current(event.detail.question) }
    window.addEventListener(OPEN_CHAT, onOpen)
    return () => window.removeEventListener(OPEN_CHAT, onOpen)
  }, [])

  const retryOnline = () => setOffline(false)
  const followLink = href => { navigate(href); setOpen(false) }
  const stop = () => abortRef.current?.abort()

  return (
    <div className={`site-chat${dark ? ' site-chat-dark' : ''}`}>
      {open && (
        <section className="site-chat-panel" role="dialog" aria-modal="false" aria-labelledby="site-chat-title">
          <header className="site-chat-head">
            <span className="site-chat-avatar" aria-hidden="true">S</span>
            <div className="site-chat-title-wrap">
              <h2 id="site-chat-title">Sili Assistant</h2>
              <p className={offline ? 'is-offline' : ''}><span />{offline ? 'Answering from site content' : 'VLSI learning assistant'}</p>
            </div>
            <button className="site-chat-new" type="button" onClick={newChat} aria-label="Start a new chat" title="New chat">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
            </button>
            <button className="site-chat-close" type="button" onClick={() => setOpen(false)} aria-label="Close chat">×</button>
          </header>

          <div className="site-chat-messages" ref={listRef} aria-live="polite" aria-busy={busy}>
            {messages.map((message, index) => (
              <div className={`site-chat-message ${message.role}`} key={`${index}-${message.role}`}>
                {message.role === 'assistant' && <span className="site-chat-mini-avatar" aria-hidden="true">S</span>}
                <div className="site-chat-bubble">
                  {message.role === 'assistant'
                    ? (message.content
                        ? <ChatMarkdown text={message.content} onNavigate={followLink} />
                        : busy && index === messages.length - 1 && <span className="site-chat-dots" aria-label="Sili is typing"><i /><i /><i /></span>)
                    : message.content}
                  {busy && index === messages.length - 1 && message.content && <span className="site-chat-cursor" />}
                </div>
              </div>
            ))}
            {messages.length === 1 && (
              <div className="site-chat-suggestions" aria-label="Suggested prompts">
                {starters.map(prompt => <button key={prompt} type="button" onClick={() => send(prompt)}>{prompt}</button>)}
              </div>
            )}
          </div>

          <form className="site-chat-compose" onSubmit={event => { event.preventDefault(); send(input) }}>
            <textarea
              ref={inputRef}
              value={input}
              onChange={event => setInput(event.target.value)}
              onKeyDown={event => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); send(input) } }}
              placeholder="Message Sili…"
              aria-label="Message Sili Assistant"
              rows={1}
              maxLength={4000}
              disabled={busy}
            />
            {busy ? (
              <button className="site-chat-stop" type="button" onClick={stop} aria-label="Stop response"><span /></button>
            ) : (
              <button type="submit" disabled={!input.trim()} aria-label="Send message">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h15M13 5l7 7-7 7" /></svg>
              </button>
            )}
          </form>
          <p className="site-chat-note">
            {offline
              ? <>The AI service is offline, so Sili answers from DiveInSILICON’s lessons. <button type="button" onClick={retryOnline}>Try AI again</button></>
              : 'AI-generated answers can be inaccurate. Check course details on the site.'}
          </p>
        </section>
      )}

      <button
        className={`site-chat-launcher${open ? ' is-open' : ''}`}
        type="button"
        onClick={() => setOpen(value => !value)}
        aria-label={open ? 'Close Sili Assistant' : 'Open Sili Assistant'}
        aria-expanded={open}
      >
        {open ? <span className="site-chat-x" aria-hidden="true">×</span> : (
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.75A2.75 2.75 0 0 1 6.75 3h10.5A2.75 2.75 0 0 1 20 5.75v7.5A2.75 2.75 0 0 1 17.25 16H10l-5.5 4v-6.1A2.7 2.7 0 0 1 4 12.25z"/><path d="M8 8h8M8 11.5h5"/></svg>
        )}
        {!open && <span>Ask Sili</span>}
      </button>
    </div>
  )
}
