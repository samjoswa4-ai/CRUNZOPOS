import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { Loader2 } from 'lucide-react'

/**
 * RoleRoute: Restricts access to users having specific roles (e.g., ADMIN, STAFF).
 * Redirects unauthorized users to their designated authorized portal.
 *
 * @param {Array<string>} allowedRoles - Array of permitted role strings (e.g., ['ADMIN'])
 */
export default function RoleRoute({ allowedRoles = [] }) {
  const { user, isAuthenticated, isLoading } = useAuth()

  if (isLoading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 text-slate-600">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600 mb-2" />
        <p className="text-sm font-medium">Checking role authorization...</p>
      </div>
    )
  }

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace />
  }

  // If specific roles are required and user's role is not included
  if (allowedRoles.length > 0 && !allowedRoles.includes(user.role)) {
    // Route user to their designated authorized interface
    const defaultRoute = user.role === 'ADMIN' ? '/admin' : '/pos'
    return <Navigate to={defaultRoute} replace />
  }

  return <Outlet />
}
