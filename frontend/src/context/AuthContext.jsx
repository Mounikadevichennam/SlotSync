import { createContext, useCallback, useEffect, useMemo, useState } from 'react'
import { authStorage, setUnauthorizedHandler } from '../services/api'
import { authService } from '../services/authService'
import { studentService } from '../services/studentService'

export const AuthContext = createContext(null)

export function getDashboardPath(role) {
  if (role === 'student') return '/student/dashboard'
  if (role === 'scanner') return '/scanner/dashboard'
  if (role === 'admin') return '/admin/dashboard'
  return '/login'
}

export function getLoginPath(role) {
  if (role === 'scanner') return '/scanner'
  if (role === 'admin') return '/admin'
  return '/login'
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => authStorage.getUser())
  const [student, setStudent] = useState(null)
  const [token, setToken] = useState(() => authStorage.getToken())
  const [isLoading, setIsLoading] = useState(Boolean(authStorage.getToken()))
  const [sessionExpired, setSessionExpired] = useState(false)

  const clearSession = useCallback((expired = false) => {
    authStorage.clear()
    setToken(null)
    setUser(null)
    setStudent(null)
    setSessionExpired(expired)
  }, [])

  useEffect(() => {
    setUnauthorizedHandler(() => {
      clearSession(true)
    })
    return () => setUnauthorizedHandler(null)
  }, [clearSession])

  const persistSession = useCallback((accessToken, nextUser, nextStudent = null) => {
    authStorage.setToken(accessToken)
    authStorage.setUser(nextUser)
    setToken(accessToken)
    setUser(nextUser)
    setStudent(nextStudent)
    setSessionExpired(false)
  }, [])

  // Validate any stored token against the live backend on app load.
  useEffect(() => {
    const storedToken = authStorage.getToken()
    if (!storedToken) {
      setIsLoading(false)
      return
    }

    let cancelled = false
    async function verifySession() {
      try {
        const me = await authService.getMe()
        let profile = null
        if (me.role === 'student') {
          try {
            profile = await studentService.getMyProfile()
          } catch {
            profile = null
          }
        }
        if (!cancelled) {
          authStorage.setUser(me)
          setUser(me)
          setStudent(profile)
          setToken(storedToken)
        }
      } catch {
        if (!cancelled) {
          clearSession(false)
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false)
        }
      }
    }

    verifySession()
    return () => {
      cancelled = true
    }
  }, [clearSession])

  const loginStudent = useCallback(
    async (rollNumber, password) => {
      const data = await authService.loginStudent(rollNumber, password)
      if (data.user.role !== 'student') {
        clearSession(false)
        const mismatchError = new Error('This account does not have student access.')
        mismatchError.isRoleMismatch = true
        throw mismatchError
      }
      persistSession(data.access_token, data.user, data.student || null)
      return data
    },
    [clearSession, persistSession]
  )

  const loginStaff = useCallback(
    async (username, password, expectedRole = null) => {
      const data = await authService.loginStaff(username, password)
      if (expectedRole && data.user.role !== expectedRole) {
        clearSession(false)
        const mismatchError = new Error(`This account does not have ${expectedRole} access.`)
        mismatchError.isRoleMismatch = true
        throw mismatchError
      }
      persistSession(data.access_token, data.user, null)
      return data
    },
    [clearSession, persistSession]
  )

  const registerStudent = useCallback(
    async (payload, photoFile = null) => {
      const data = await authService.registerStudent(payload)
      let finalStudent = data.student
      let photoWarning = null

      // Store token immediately so the authenticated photo upload endpoint works.
      persistSession(data.access_token, data.user, data.student)

      if (photoFile) {
        try {
          finalStudent = await studentService.uploadMyPhoto(photoFile)
          setStudent(finalStudent)
        } catch (err) {
          photoWarning =
            err.response?.data?.detail ||
            'Account created, but the profile photo could not be uploaded. You can upload it from your dashboard.'
        }
      }

      return { ...data, student: finalStudent, photoWarning }
    },
    [persistSession]
  )

  const refreshStudentProfile = useCallback(async () => {
    const profile = await studentService.getMyProfile()
    setStudent(profile)
    return profile
  }, [])

  const logout = useCallback(() => {
    clearSession(false)
  }, [clearSession])

  const value = useMemo(
    () => ({
      user,
      student,
      token,
      isAuthenticated: Boolean(token && user),
      isLoading,
      sessionExpired,
      loginStudent,
      loginStaff,
      registerStudent,
      refreshStudentProfile,
      setStudent,
      logout,
      clearSessionExpired: () => setSessionExpired(false),
    }),
    [
      user,
      student,
      token,
      isLoading,
      sessionExpired,
      loginStudent,
      loginStaff,
      registerStudent,
      refreshStudentProfile,
      logout,
    ]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
