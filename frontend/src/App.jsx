import { BrowserRouter, Routes, Route, Link } from 'react-router-dom'
import { useState } from 'react'
import api from './services/api'
import { Activity, Server, ShieldCheck, Database, Layers } from 'lucide-react'

function HomePage() {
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
            CRUNZO Business App
          </h1>
          <p className="text-sm text-slate-500">Phase 1: Foundation & Architecture Setup</p>
        </div>
        <nav className="flex gap-4 text-sm font-medium">
          <Link to="/" className="text-blue-600 hover:text-blue-800">Home</Link>
          <Link to="/about" className="text-slate-600 hover:text-slate-900">Architecture</Link>
        </nav>
      </header>

      <main className="max-w-4xl mx-auto w-full space-y-6 flex-grow">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white p-5 rounded-lg border border-slate-200 shadow-xs">
            <div className="flex items-center gap-3 mb-2">
              <Layers className="w-5 h-5 text-blue-600" />
              <h2 className="font-semibold text-slate-800">Frontend</h2>
            </div>
            <p className="text-xs text-slate-500">React + Vite + Tailwind CSS + React Router</p>
            <span className="inline-block mt-3 px-2 py-0.5 text-xs font-medium rounded-full bg-emerald-100 text-emerald-800">
              Active & Verified
            </span>
          </div>

          <div className="bg-white p-5 rounded-lg border border-slate-200 shadow-xs">
            <div className="flex items-center gap-3 mb-2">
              <Server className="w-5 h-5 text-indigo-600" />
              <h2 className="font-semibold text-slate-800">Backend API</h2>
            </div>
            <p className="text-xs text-slate-500">Django + DRF + CORS Headers + JWT</p>
            <span className="inline-block mt-3 px-2 py-0.5 text-xs font-medium rounded-full bg-slate-100 text-slate-700">
              Configured
            </span>
          </div>

          <div className="bg-white p-5 rounded-lg border border-slate-200 shadow-xs">
            <div className="flex items-center gap-3 mb-2">
              <Database className="w-5 h-5 text-amber-600" />
              <h2 className="font-semibold text-slate-800">Database</h2>
            </div>
            <p className="text-xs text-slate-500">PostgreSQL Engine</p>
            <span className="inline-block mt-3 px-2 py-0.5 text-xs font-medium rounded-full bg-amber-100 text-amber-800">
              Awaiting Connection
            </span>
          </div>
        </div>

        <div className="bg-white p-6 rounded-lg border border-slate-200 shadow-xs space-y-4">
          <h2 className="text-lg font-semibold text-slate-800 flex items-center gap-2">
            <Activity className="w-5 h-5 text-blue-600" />
            Backend Connectivity Test
          </h2>
          <p className="text-sm text-slate-600">
            Click the button below to test frontend-to-backend communication via the centralized Axios service.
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
              className={`p-4 rounded-md text-sm border ${
                healthStatus.success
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
        CRUNZO Business Management System &copy; 2026. Built with React & Django.
      </footer>
    </div>
  )
}

function AboutPage() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 p-6">
      <div className="max-w-4xl mx-auto bg-white p-6 rounded-lg border border-slate-200 shadow-xs space-y-4">
        <Link to="/" className="text-sm text-blue-600 hover:underline">&larr; Back to Dashboard</Link>
        <h1 className="text-2xl font-bold text-slate-800">System Architecture</h1>
        <p className="text-slate-600 text-sm leading-relaxed">
          The CRUNZO Web App uses a decoupled architecture. The React frontend interacts with the Django backend purely through secure REST APIs. Historical prices and costs are preserved on every order line item, preventing price drift.
        </p>
      </div>
    </div>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/about" element={<AboutPage />} />
      </Routes>
    </BrowserRouter>
  )
}
