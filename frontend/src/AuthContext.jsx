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
    api('/auth/me').then(setUser).catch(() => clearToken()).finally(() => setLoading(false))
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

  const logout = () => { clearToken(); setUser(null) }

  const updateProfile = async ({ name }) => { const u = await api('/auth/me', { method: 'PATCH', body: { name } }); setUser(u); return u }

  const changePassword = ({ current_password, new_password }) =>
    api('/auth/password', { method: 'POST', body: { current_password, new_password } })

  return <Ctx.Provider value={{ user, loading, login, signup, socialLogin, logout, updateProfile, changePassword }}>{children}</Ctx.Provider>
}
