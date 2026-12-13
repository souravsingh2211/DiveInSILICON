// Sign in with Google, Microsoft or Apple. Each function opens the provider's popup and
// resolves with what the backend needs (POST /api/auth/<provider>).
// Client IDs come from frontend/.env (see .env.example). A provider without an ID shows a clear message.
const ENV = import.meta.env
const GOOGLE_ID = ENV.VITE_GOOGLE_CLIENT_ID
const MICROSOFT_ID = ENV.VITE_MICROSOFT_CLIENT_ID
const APPLE_ID = ENV.VITE_APPLE_CLIENT_ID
// Static page the Microsoft and Apple popups return to (public/auth-callback.html)
const CALLBACK = () => window.location.origin + '/auth-callback.html'

const scripts = {}
function loadScript(src) {
  if (!scripts[src]) {
    scripts[src] = new Promise((resolve, reject) => {
      const s = document.createElement('script')
      s.src = src
      s.async = true
      s.onload = resolve
      s.onerror = () => { delete scripts[src]; reject(new Error('Could not load the sign-in script. Check your connection.')) }
      document.head.appendChild(s)
    })
  }
  return scripts[src]
}

const GOOGLE_JS = 'https://accounts.google.com/gsi/client'
const APPLE_JS = 'https://appleid.cdn-apple.com/appleauth/static/jsapi/appleid/1/en_US/appleid.auth.js'

// Load provider scripts early so the popup opens straight from the click (browsers block late popups)
export function preloadSocial() {
  const jobs = []
  if (GOOGLE_ID) jobs.push(loadScript(GOOGLE_JS))
  if (APPLE_ID) jobs.push(loadScript(APPLE_JS))
  return Promise.all(jobs)
}

const notSetUp = (name, key) => Promise.reject(new Error(`${name} sign-in is not set up yet (missing ${key} in frontend/.env).`))
const random = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('')

// ---------- Google (token client) -> { access_token } ----------
function google() {
  if (!GOOGLE_ID) return notSetUp('Google', 'VITE_GOOGLE_CLIENT_ID')
  if (!window.google?.accounts) return Promise.reject(new Error('Google sign-in is still loading. Try again in a moment.'))
  return new Promise((resolve, reject) => {
    window.google.accounts.oauth2.initTokenClient({
      client_id: GOOGLE_ID,
      scope: 'openid email profile',
      callback: r => (r.access_token ? resolve({ access_token: r.access_token }) : reject(new Error(r.error_description || 'Google sign-in was cancelled'))),
      error_callback: () => reject(new Error('Google sign-in was cancelled')),
    }).requestAccessToken()
  })
}

// ---------- Microsoft (personal, work and school accounts) -> { id_token, nonce } ----------
function openPopup(url) {
  const w = 500, h = 640
  const left = window.screenX + (window.outerWidth - w) / 2, top = window.screenY + (window.outerHeight - h) / 2
  const win = window.open(url, 'dis-signin', `width=${w},height=${h},left=${left},top=${top}`)
  if (!win) return Promise.reject(new Error('The sign-in popup was blocked. Allow popups for this site and try again.'))
  return new Promise((resolve, reject) => {
    const started = Date.now()
    const t = setInterval(() => {
      if (win.closed) { clearInterval(t); reject(new Error('Sign-in was cancelled')); return }
      if (Date.now() - started > 5 * 60 * 1000) { clearInterval(t); win.close(); reject(new Error('Sign-in timed out. Try again.')); return }
      let href
      try { href = win.location.href } catch { return }   // still on the provider's site
      if (!href || !href.startsWith(CALLBACK())) return
      const u = new URL(href)
      const params = new URLSearchParams(u.hash.slice(1) || u.search.slice(1))
      clearInterval(t); win.close(); resolve(params)
    }, 300)
  })
}

async function microsoft() {
  if (!MICROSOFT_ID) return notSetUp('Microsoft', 'VITE_MICROSOFT_CLIENT_ID')
  const nonce = random(), state = random()
  const url = 'https://login.microsoftonline.com/common/oauth2/v2.0/authorize?' + new URLSearchParams({
    client_id: MICROSOFT_ID, response_type: 'id_token', response_mode: 'fragment', redirect_uri: CALLBACK(),
    scope: 'openid profile email', nonce, state, prompt: 'select_account',
  })
  const p = await openPopup(url)
  if (p.get('error')) throw new Error(p.get('error') === 'access_denied' ? 'Microsoft sign-in was cancelled' : (p.get('error_description') || 'Microsoft sign-in failed').split('\n')[0])
  if (p.get('state') !== state || !p.get('id_token')) throw new Error('Microsoft sign-in failed. Please try again.')
  return { id_token: p.get('id_token'), nonce }
}

// ---------- Apple (Sign in with Apple JS, popup) -> { id_token, nonce, name } ----------
async function apple() {
  if (!APPLE_ID) return notSetUp('Apple', 'VITE_APPLE_CLIENT_ID')
  await loadScript(APPLE_JS)
  const nonce = random()
  window.AppleID.auth.init({ clientId: APPLE_ID, scope: 'name email', redirectURI: CALLBACK(), state: random(), nonce, usePopup: true })
  let r
  try { r = await window.AppleID.auth.signIn() }
  catch (e) { throw new Error(e?.error === 'popup_closed_by_user' || e?.error === 'user_cancelled_authorize' ? 'Apple sign-in was cancelled' : 'Apple sign-in failed. Please try again.') }
  const n = r.user?.name || {}
  return { id_token: r.authorization.id_token, nonce, name: [n.firstName, n.lastName].filter(Boolean).join(' ') }
}

export const PROVIDERS = { google, microsoft, apple }
