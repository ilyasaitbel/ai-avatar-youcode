import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import * as api from '../services/api'

/**
 * Contexte d'authentification.
 *
 * Rôle : garder l'utilisateur connecté disponible partout dans l'application,
 * sans avoir à passer ses informations de composant en composant.
 *
 * Au chargement, on relit le jeton depuis le localStorage et on demande
 * `/auth/me` : si le jeton est expiré, l'utilisateur est déconnecté proprement.
 */

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const token = api.loadStoredToken()
    if (!token) {
      setLoading(false)
      return
    }

    let cancelled = false
    api
      .fetchMe()
      .then((profile) => {
        if (!cancelled) setUser(profile)
      })
      .catch(() => {
        api.setAuthToken(null)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [])

  const persistSession = useCallback((response) => {
    api.setAuthToken(response.access_token)
    setUser(response.user)
    return response.user
  }, [])

  const login = useCallback(
    async (email, password) => persistSession(await api.login({ email, password })),
    [persistSession],
  )

  const register = useCallback(
    async (payload) => persistSession(await api.register(payload)),
    [persistSession],
  )

  const logout = useCallback(() => {
    api.setAuthToken(null)
    setUser(null)
  }, [])

  const value = useMemo(
    () => ({ user, loading, login, register, logout, isAdmin: user?.role === 'admin' }),
    [user, loading, login, register, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth doit être utilisé dans un AuthProvider')
  return context
}
