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

  // If specific roles are required and user's effective role is not permitted
  const isAdmin = Boolean(user.is_admin || user.role === 'ADMIN')
  const effectiveRole = isAdmin ? 'ADMIN' : user.role
  if (allowedRoles.length > 0 && !allowedRoles.includes(effectiveRole)) {
    // Route user directly to their designated authorized portal
    return <Navigate to={isAdmin ? '/admin' : '/pos'} replace />
  }

  return <Outlet />
}
