import { createContext, useContext, useEffect, useState } from 'react'
import { api, getToken, setToken, clearToken } from './api'
import { PROVIDERS } from './social'

const Ctx = createContext(null)
export const useAuth = () => useContext(Ctx)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(!!getToken()) // true while we check a saved token

  useEffect(() => {
    if (!getToken()) return
    let live = true, timer
    // Only a 401 means the token is bad. If the server is down, keep it and try again.
    const check = () => {
      const token = getToken()
      if (!token) return
      api('/auth/me')
        .then(u => { if (live && getToken() === token) setUser(u) })
        .catch(e => {
          if (!live || getToken() !== token) return
          if (e.status === 401) clearToken()
          else timer = setTimeout(check, 10000)
        })
        .finally(() => { if (live) setLoading(false) })
    }
    check()
    return () => { live = false; clearTimeout(timer) }
  }, [])

  const finish = (data, remember = true) => { setToken(data.access_token, remember); setUser(data.user); return data.user }

  const login = async ({ email, password, remember }) =>
    finish(await api('/auth/login', { method: 'POST', body: { email, password } }), remember)

  const signup = async ({ name, email, password }) =>
    finish(await api('/auth/signup', { method: 'POST', body: { name, email, password } }))

  // provider: 'google' | 'microsoft' | 'apple'
  const socialLogin = async provider => {
    const body = await PROVIDERS[provider]()
    return finish(await api(`/auth/${provider}`, { method: 'POST', body }))
  }

  // reload the account, e.g. after a payment
  const refreshUser = async () => { const u = await api('/auth/me'); setUser(u); return u }

  const logout = () => { clearToken(); setUser(null) }

  const updateProfile = async ({ name }) => { const u = await api('/auth/me', { method: 'PATCH', body: { name } }); setUser(u); return u }

  const changePassword = ({ current_password, new_password }) =>
    api('/auth/password', { method: 'POST', body: { current_password, new_password } })

  return <Ctx.Provider value={{ user, loading, login, signup, socialLogin, logout, refreshUser, updateProfile, changePassword }}>{children}</Ctx.Provider>
}
