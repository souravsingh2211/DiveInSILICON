// News for the thin strip at the top of every page and for "What's new" on the dashboard.
// To announce something, add an entry at the TOP with a new id. Visitors who closed older news will see it.
//   id     unique, never reuse one        tag    short label, e.g. New, Update, Event
//   text   one short line                 to     page it opens, cta: the link text
//   from / until   optional YYYY-MM-DD; shown from / up to and including that day
//   guestsOfPro    true = hide from people who already have Pro
export const ANNOUNCEMENTS = [
  { id: 'lab-2026-12', tag: 'New', text: 'Design lab: solve K-maps, build state machines and see inside CMOS gates.', to: '/lab', cta: 'Open the lab', from: '2026-12-25' },
  { id: 'planner-2026-12', tag: 'New', text: 'A study planner, cheat sheets, a resume builder and your own notes.', to: '/planner', cta: 'Plan my weeks', from: '2026-12-25' },
  { id: 'practice-2026-12', tag: 'New', text: '45 RTL problems that check your code in the browser.', to: '/practice', cta: 'Start solving', from: '2026-12-25' },
  { id: 'quiz-2026-12', tag: 'New', text: 'A timed mock test, calculators and a glossary.', to: '/quiz', cta: 'Take a test', from: '2026-12-25' },
  { id: 'packages-2026-12', tag: 'New', text: 'All 9 projects now have full code, a parts list and a ZIP to download.', to: '/projects', cta: 'See projects', from: '2026-12-25' },
  { id: 'pro-2026-12', tag: 'New', text: 'DiveInSILICON Pro is here: 7 advanced courses, one payment.', to: '/pro', cta: 'See Pro', from: '2026-12-25', guestsOfPro: true },
  { id: 'flashcards-2026-12', tag: 'New', text: 'Revise interview questions with flashcards.', to: '/flashcards', cta: 'Try it', from: '2026-12-25' },
  { id: 'dashboard-2026-12', tag: 'Update', text: 'Your dashboard now has XP, badges, a weekly goal and a question of the day.', to: '/dashboard', cta: 'Open', from: '2026-12-25' },
]

const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export function currentNews(user, now = new Date()) {
  const day = ymd(now)
  return ANNOUNCEMENTS.filter(a => (!a.from || a.from <= day) && (!a.until || a.until >= day) && !(a.guestsOfPro && user?.pro))
}
