import { useAuth } from '../context/AuthContext'
import { Link } from 'react-router-dom'
import { ShieldCheck, LogOut, BarChart3, UtensilsCrossed, ShoppingBag, DollarSign } from 'lucide-react'

export default function AdminDashboard() {
  const { user, logout } = useAuth()

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between sticky top-0 z-10">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-blue-600 text-white font-bold flex items-center justify-center text-lg">
            C
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-800 leading-tight">
              CRUNZO Management Portal
            </h1>
            <p className="text-xs text-slate-500">Admin &amp; Operations Control</p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <Link
            to="/pos"
            className="text-xs font-semibold px-3 py-1.5 rounded-md border border-slate-300 text-slate-700 hover:bg-slate-100 flex items-center gap-1.5 transition"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            Switch to Staff POS
          </Link>

          <div className="text-right hidden sm:block">
            <p className="text-xs font-bold text-slate-800">{user?.full_name || 'Admin User'}</p>
            <p className="text-xs text-slate-500">{user?.email}</p>
          </div>

          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
            <ShieldCheck className="w-3.5 h-3.5 text-blue-600" />
            ADMIN
          </span>

          <button
            onClick={logout}
            className="p-2 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition cursor-pointer"
            title="Log Out"
          >
            <LogOut className="w-5 h-5" />
          </button>
        </div>
      </header>

      <main className="max-w-6xl w-full mx-auto p-6 space-y-6 flex-1">
        <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs">
          <h2 className="text-xl font-bold text-slate-800 mb-1">
            Welcome back, {user?.full_name || 'Admin'}!
          </h2>
          <p className="text-sm text-slate-500">
            Phase 2 Authentication verified. Your account holds full administrative privileges.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3 shadow-xs">
            <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <DollarSign className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-semibold text-slate-800">Financial Reports</h3>
              <p className="text-xs text-slate-500 mt-1">
                Gross sales, product COGS, shop expenses, and net profit calculations.
              </p>
            </div>
            <span className="inline-block px-2 py-0.5 text-xs font-medium rounded-full bg-slate-100 text-slate-600">
              Phase 3 Integration Ready
            </span>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3 shadow-xs">
            <div className="w-10 h-10 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <UtensilsCrossed className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-semibold text-slate-800">Menu Management</h3>
              <p className="text-xs text-slate-500 mt-1">
                Add food items, adjust selling prices, ingredient costs, and availability.
              </p>
            </div>
            <span className="inline-block px-2 py-0.5 text-xs font-medium rounded-full bg-slate-100 text-slate-600">
              Phase 3 Integration Ready
            </span>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3 shadow-xs">
            <div className="w-10 h-10 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
              <BarChart3 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-semibold text-slate-800">Google Sheets Sync</h3>
              <p className="text-xs text-slate-500 mt-1">
                Automated daily ledger backups and sales exports to Google Drive.
              </p>
            </div>
            <span className="inline-block px-2 py-0.5 text-xs font-medium rounded-full bg-slate-100 text-slate-600">
              Phase 5 Architecture
            </span>
          </div>
        </div>
      </main>

      <footer className="border-t border-slate-200 bg-white py-4 px-6 text-center text-xs text-slate-400">
        CRUNZO Business System &copy; 2026. Secure Admin Workspace.
      </footer>
    </div>
  )
}
