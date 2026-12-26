import { Navigate, useLocation } from 'react-router-dom'
import { getLoginPath } from '../context/AuthContext'
import { useAuth } from '../hooks/useAuth'
import { LoadingSpinner } from './LoadingSpinner'

export function ProtectedRoute({ allowedRoles, children }) {
  const { isAuthenticated, isLoading, user, sessionExpired } = useAuth()
  const location = useLocation()

  if (isLoading) {
    return <LoadingSpinner fullScreen label="Verifying your session..." />
  }

  if (!isAuthenticated) {
    const loginPath = getLoginPath(allowedRoles?.[0])
    const target = sessionExpired ? `${loginPath}?expired=true` : loginPath
    return <Navigate to={target} state={{ from: location.pathname }} replace />
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to="/unauthorized" replace />
  }

  return children
}
