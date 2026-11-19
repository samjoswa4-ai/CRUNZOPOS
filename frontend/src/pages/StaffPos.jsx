import { useAuth } from '../context/AuthContext'
import { Link } from 'react-router-dom'
import { ShoppingBag, LogOut, Coffee, Clock, Receipt, LayoutDashboard } from 'lucide-react'

export default function StaffPos() {
  const { user, logout } = useAuth()

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between sticky top-0 z-10">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-emerald-600 text-white font-bold flex items-center justify-center text-lg">
            P
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-800 leading-tight">
              CRUNZO POS Terminal
            </h1>
            <p className="text-xs text-slate-500">Shop Counter &amp; Order Entry</p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          {user?.is_admin && (
            <Link
              to="/admin"
              className="text-xs font-semibold px-3 py-1.5 rounded-md border border-slate-300 text-slate-700 hover:bg-slate-100 flex items-center gap-1.5 transition"
            >
              <LayoutDashboard className="w-3.5 h-3.5" />
              Admin Portal
            </Link>
          )}

          <div className="text-right hidden sm:block">
            <p className="text-xs font-bold text-slate-800">{user?.full_name || 'Staff Member'}</p>
            <p className="text-xs text-slate-500">{user?.email}</p>
          </div>

          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
            <ShoppingBag className="w-3.5 h-3.5 text-emerald-600" />
            STAFF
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
            Active Shift: {user?.full_name || 'Counter Staff'}
          </h2>
          <p className="text-sm text-slate-500">
            Authenticated as Staff. Ready for manual order entry, order status management, and expense recording.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3 shadow-xs">
            <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <Coffee className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-semibold text-slate-800">Order Entry Cart</h3>
              <p className="text-xs text-slate-500 mt-1">
                Select food items, adjust quantities, and submit customer orders with server-side totals.
              </p>
            </div>
            <span className="inline-block px-2 py-0.5 text-xs font-medium rounded-full bg-slate-100 text-slate-600">
              Phase 3 Implementation
            </span>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3 shadow-xs">
            <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-semibold text-slate-800">Live Order Queue</h3>
              <p className="text-xs text-slate-500 mt-1">
                Manage order state machine: transition Pending orders to Delivered or Cancelled.
              </p>
            </div>
            <span className="inline-block px-2 py-0.5 text-xs font-medium rounded-full bg-slate-100 text-slate-600">
              Phase 3 Implementation
            </span>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3 shadow-xs">
            <div className="w-10 h-10 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center">
              <Receipt className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-semibold text-slate-800">Expense Recording</h3>
              <p className="text-xs text-slate-500 mt-1">
                Quick-entry form for shop supply purchases and daily operational expenses.
              </p>
            </div>
            <span className="inline-block px-2 py-0.5 text-xs font-medium rounded-full bg-slate-100 text-slate-600">
              Phase 3 Implementation
            </span>
          </div>
        </div>
      </main>

      <footer className="border-t border-slate-200 bg-white py-4 px-6 text-center text-xs text-slate-400">
        CRUNZO Business System &copy; 2026. Staff Terminal.
      </footer>
    </div>
  )
}
