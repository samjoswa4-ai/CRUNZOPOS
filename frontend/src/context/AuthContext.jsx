import { createContext, useContext, useState, useEffect, useCallback } from 'react'
import api from '../services/api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [token, setToken] = useState(() => localStorage.getItem('crunzo_access_token'))
  const [isLoading, setIsLoading] = useState(true)

  const logout = useCallback(() => {
    localStorage.removeItem('crunzo_access_token')
    localStorage.removeItem('crunzo_refresh_token')
    setToken(null)
    setUser(null)
  }, [])

  // Restore authenticated session on reload
  useEffect(() => {
    let isMounted = true

    const restoreSession = async () => {
      const storedToken = localStorage.getItem('crunzo_access_token')
      const storedRefreshToken = localStorage.getItem('crunzo_refresh_token')

      if (!storedToken && !storedRefreshToken) {
        if (isMounted) {
          setIsLoading(false)
        }
        return
      }

      try {
        // Fetch current user profile with active or refreshed token
        const response = await api.get('/auth/profile/')
        if (isMounted) {
          setUser(response.data)
          setToken(localStorage.getItem('crunzo_access_token'))
        }
      } catch (err) {
        // If profile fetch fails completely, clear invalid session
        if (isMounted) {
          logout()
        }
      } finally {
        if (isMounted) {
          setIsLoading(false)
        }
      }
    }

    restoreSession()

    // Listen to global logout events triggered by interceptor when refresh fails
    const handleGlobalLogout = () => {
      if (isMounted) {
        logout()
      }
    }

    window.addEventListener('crunzo_auth_logout', handleGlobalLogout)

    return () => {
      isMounted = false
      window.removeEventListener('crunzo_auth_logout', handleGlobalLogout)
    }
  }, [logout])

  const login = async (email, password) => {
    try {
      const response = await api.post('/auth/login/', { email, password })
      const { access, refresh, user: profile } = response.data

      // Persist tokens securely (passwords are never saved)
      localStorage.setItem('crunzo_access_token', access)
      localStorage.setItem('crunzo_refresh_token', refresh)

      setToken(access)
      setUser(profile)

      return { success: true, user: profile }
    } catch (error) {
      return {
        success: false,
        message: error.message || 'Login failed. Please check your credentials.',
      }
    }
  }

  const value = {
    user,
    token,
    isAuthenticated: Boolean(user && token),
    isLoading,
    login,
    logout,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}

export default AuthContext
