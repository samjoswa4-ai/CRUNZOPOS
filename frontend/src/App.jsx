import { BrowserRouter, Routes, Route, Navigate, Link } from 'react-router-dom'
import { useState } from 'react'
import { AuthProvider, useAuth } from './context/AuthContext'
import ProtectedRoute from './components/ProtectedRoute'
import RoleRoute from './components/RoleRoute'
import Login from './pages/Login'
import AdminDashboard from './pages/AdminDashboard'
import StaffPos from './pages/StaffPos'
import api from './services/api'
import { Loader2, Activity, ShieldCheck, ArrowLeft } from 'lucide-react'

function RootRedirect() {
  const { user, isAuthenticated, isLoading } = useAuth()

  if (isLoading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 text-slate-600">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600 mb-2" />
        <p className="text-sm font-medium">Initializing CRUNZO Session...</p>
      </div>
    )
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />
  }

  const isAdmin = Boolean(user?.is_admin || user?.role === 'ADMIN')
  return <Navigate to={isAdmin ? '/admin' : '/pos'} replace />
}

function SystemHealthPage() {
  const [healthStatus, setHealthStatus] = useState(null)
  const [isLoading, setIsLoading] = useState(false)

  const testBackendConnection = async () => {
    setIsLoading(true)
    setHealthStatus(null)
    try {
      const response = await api.get('/health/')
      setHealthStatus({ success: true, data: response.data })
    } catch (err) {
      setHealthStatus({
        success: false,
        error: err.message || 'Could not connect to Django backend. Ensure server is running.',
      })
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 p-6 flex flex-col justify-between">
      <header className="max-w-4xl mx-auto w-full border-b border-slate-200 pb-4 mb-8 flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-800">
            CRUNZO System Health
          </h1>
          <p className="text-sm text-slate-500">Diagnostic &amp; Connectivity Test</p>
        </div>
        <Link to="/" className="text-sm font-medium text-blue-600 hover:text-blue-800 flex items-center gap-1">
          <ArrowLeft className="w-4 h-4" /> Back
        </Link>
      </header>

      <main className="max-w-4xl mx-auto w-full space-y-6 flex-grow">
        <div className="bg-white p-6 rounded-lg border border-slate-200 shadow-xs space-y-4">
          <h2 className="text-lg font-semibold text-slate-800 flex items-center gap-2">
            <Activity className="w-5 h-5 text-blue-600" />
            Backend Connectivity Test
          </h2>
          <p className="text-sm text-slate-600">
            Verify backend connection status and database engine response.
          </p>

          <button
            onClick={testBackendConnection}
            disabled={isLoading}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium text-sm rounded-md transition-colors disabled:opacity-50 cursor-pointer"
          >
            {isLoading ? 'Testing connection...' : 'Test Backend Connection (/api/health/)'}
          </button>

          {healthStatus && (
            <div
              className={`p-4 rounded-md text-sm border ${healthStatus.success
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-800'
                }`}
            >
              {healthStatus.success ? (
                <div>
                  <p className="font-semibold flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4" /> Connection Successful!
                  </p>
                  <pre className="mt-2 text-xs bg-emerald-100/60 p-2 rounded">
                    {JSON.stringify(healthStatus.data, null, 2)}
                  </pre>
                </div>
              ) : (
                <p>Status: {healthStatus.error}</p>
              )}
            </div>
          )}
        </div>
      </main>

      <footer className="max-w-4xl mx-auto w-full pt-8 text-xs text-slate-400 text-center">
        CRUNZO Business Management System &copy; 2026.
      </footer>
    </div>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          {/* Root Redirect based on authentication state */}
          <Route path="/" element={<RootRedirect />} />

          {/* Public Routes */}
          <Route path="/login" element={<Login />} />
          <Route path="/health" element={<SystemHealthPage />} />

          {/* Protected Routes (Authentication Required) */}
          <Route element={<ProtectedRoute />}>
            {/* Staff Allowed Routes (STAFF and ADMIN) */}
            <Route element={<RoleRoute allowedRoles={['STAFF', 'ADMIN']} />}>
              <Route path="/pos" element={<StaffPos />} />
            </Route>

            {/* Admin Only Routes (ADMIN) */}
            <Route element={<RoleRoute allowedRoles={['ADMIN']} />}>
              <Route path="/admin" element={<AdminDashboard />} />
              <Route path="/admin/*" element={<AdminDashboard />} />
            </Route>
          </Route>

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}
