import { useState, useEffect, useCallback, useMemo } from 'react'
import { useAuth } from '../context/AuthContext'
import { Link } from 'react-router-dom'
import api from '../services/api'
import ExpenseModal from '../components/ExpenseModal'
import MenuModal from '../components/MenuModal'
import {
  ShieldCheck,
  LogOut,
  ShoppingBag,
  TrendingUp,
  DollarSign,
  UtensilsCrossed,
  Receipt,
  Clock,
  Calendar,
  Plus,
  Edit2,
  Trash2,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Loader2,
  RefreshCw,
  Search,
  ArrowUpRight,
  ArrowDownRight
} from 'lucide-react'

export default function AdminDashboard() {
  const { user, logout } = useAuth()

  // Navigation tabs: 'reports', 'menu', 'expenses', 'orders'
  const [activeTab, setActiveTab] = useState('reports')

  // Financial Reports State
  const [reportMode, setReportMode] = useState('daily') // 'daily' or 'range'
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().split('T')[0])
  const [startDate, setStartDate] = useState(() => {
    const d = new Date()
    d.setDate(d.getDate() - 7)
    return d.toISOString().split('T')[0]
  })
  const [endDate, setEndDate] = useState(() => new Date().toISOString().split('T')[0])
  const [reportData, setReportData] = useState(null)
  const [isLoadingReport, setIsLoadingReport] = useState(true)

  // Menu Management State
  const [menuItems, setMenuItems] = useState([])
  const [isLoadingMenu, setIsLoadingMenu] = useState(false)
  const [menuSearch, setMenuSearch] = useState('')
  const [selectedMenuItem, setSelectedMenuItem] = useState(null)
  const [isMenuModalOpen, setIsMenuModalOpen] = useState(false)

  // Expense Ledger State
  const [expenses, setExpenses] = useState([])
  const [isLoadingExpenses, setIsLoadingExpenses] = useState(false)
  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false)

  // Order Audit State
  const [orders, setOrders] = useState([])
  const [isLoadingOrders, setIsLoadingOrders] = useState(false)
  const [orderSearch, setOrderSearch] = useState('')
  const [orderStatusFilter, setOrderStatusFilter] = useState('ALL')

  // Fetch Financial Reports
  const fetchReport = useCallback(async () => {
    setIsLoadingReport(true)
    try {
      if (reportMode === 'daily') {
        const res = await api.get(`/reports/daily/?date=${selectedDate}`)
        setReportData(res.data)
      } else {
        const res = await api.get(`/reports/summary/?start_date=${startDate}&end_date=${endDate}`)
        setReportData(res.data)
      }
    } catch (err) {
      console.error('Failed to load report:', err)
    } finally {
      setIsLoadingReport(false)
    }
  }, [reportMode, selectedDate, startDate, endDate])

  // Fetch Menu Items (all=true to show inactive items as well)
  const fetchMenuItems = useCallback(async () => {
    setIsLoadingMenu(true)
    try {
      const res = await api.get('/menu-items/?all=true')
      setMenuItems(res.data)
    } catch (err) {
      console.error('Failed to load menu items:', err)
    } finally {
      setIsLoadingMenu(false)
    }
  }, [])

  // Fetch All Expenses
  const fetchExpenses = useCallback(async () => {
    setIsLoadingExpenses(true)
    try {
      const res = await api.get('/expenses/')
      setExpenses(res.data)
    } catch (err) {
      console.error('Failed to load expenses:', err)
    } finally {
      setIsLoadingExpenses(false)
    }
  }, [])

  // Fetch All Orders
  const fetchOrders = useCallback(async () => {
    setIsLoadingOrders(true)
    try {
      const res = await api.get('/orders/')
      setOrders(res.data)
    } catch (err) {
      console.error('Failed to load orders:', err)
    } finally {
      setIsLoadingOrders(false)
    }
  }, [])

  useEffect(() => {
    if (activeTab === 'reports') fetchReport()
    if (activeTab === 'menu') fetchMenuItems()
    if (activeTab === 'expenses') fetchExpenses()
    if (activeTab === 'orders') fetchOrders()
  }, [activeTab, fetchReport, fetchMenuItems, fetchExpenses, fetchOrders])

  // Toggle item availability
  const toggleAvailability = async (item) => {
    try {
      await api.patch(`/menu-items/${item.id}/`, {
        is_available: !item.is_available,
      })
      fetchMenuItems()
    } catch (err) {
      alert(`Could not toggle availability: ${err.message}`)
    }
  }

  // Delete menu item
  const handleDeleteItem = async (itemId) => {
    if (!window.confirm('Are you sure you want to delete this menu item? (Historical order records will remain safe).')) {
      return
    }
    try {
      await api.delete(`/menu-items/${itemId}/`)
      fetchMenuItems()
    } catch (err) {
      alert(`Could not delete item: ${err.message}`)
    }
  }

  // Delete expense
  const handleDeleteExpense = async (expenseId) => {
    if (!window.confirm('Are you sure you want to delete this expense record?')) {
      return
    }
    try {
      await api.delete(`/expenses/${expenseId}/`)
      fetchExpenses()
      if (activeTab === 'reports') fetchReport()
    } catch (err) {
      alert(`Could not delete expense: ${err.message}`)
    }
  }

  // Filtered menu items
  const filteredMenuItems = useMemo(() => {
    return menuItems.filter((item) =>
      item.name.toLowerCase().includes(menuSearch.toLowerCase()) ||
      item.category.toLowerCase().includes(menuSearch.toLowerCase())
    )
  }, [menuItems, menuSearch])

  // Filtered orders
  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      const matchesSearch =
        o.order_number.toLowerCase().includes(orderSearch.toLowerCase()) ||
        (o.notes && o.notes.toLowerCase().includes(orderSearch.toLowerCase()))
      const matchesStatus = orderStatusFilter === 'ALL' || o.status === orderStatusFilter
      return matchesSearch && matchesStatus
    })
  }, [orders, orderSearch, orderStatusFilter])

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col font-sans">
      {/* Top Header */}
      <header className="bg-white border-b border-slate-200 px-6 py-3.5 flex items-center justify-between sticky top-0 z-30 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-blue-600 text-white font-bold flex items-center justify-center text-lg shadow-xs">
            C
          </div>
          <div>
            <h1 className="text-base font-bold text-slate-800 leading-tight">
              CRUNZO Management Portal
            </h1>
            <p className="text-xs text-slate-500">Business Analytics &amp; Admin Control</p>
          </div>
        </div>

        {/* Tab Switcher */}
        <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs font-semibold">
          <button
            onClick={() => setActiveTab('reports')}
            className={`px-3 py-1.5 rounded-lg transition cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'reports'
                ? 'bg-white text-blue-700 shadow-xs font-bold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <TrendingUp className="w-3.5 h-3.5" />
            P&amp;L Reports
          </button>
          <button
            onClick={() => setActiveTab('menu')}
            className={`px-3 py-1.5 rounded-lg transition cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'menu'
                ? 'bg-white text-blue-700 shadow-xs font-bold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <UtensilsCrossed className="w-3.5 h-3.5" />
            Menu Management
          </button>
          <button
            onClick={() => setActiveTab('expenses')}
            className={`px-3 py-1.5 rounded-lg transition cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'expenses'
                ? 'bg-white text-blue-700 shadow-xs font-bold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Receipt className="w-3.5 h-3.5" />
            Expense Ledger
          </button>
          <button
            onClick={() => setActiveTab('orders')}
            className={`px-3 py-1.5 rounded-lg transition cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'orders'
                ? 'bg-white text-blue-700 shadow-xs font-bold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            Order Audit
          </button>
        </div>

        {/* Admin Actions */}
        <div className="flex items-center gap-3">
          <Link
            to="/pos"
            className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 flex items-center gap-1.5 transition"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            Open Staff POS
          </Link>

          <div className="text-right hidden sm:block">
            <p className="text-xs font-bold text-slate-800">{user?.full_name || 'Admin User'}</p>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
              <ShieldCheck className="w-3 h-3 text-blue-600" />
              ADMIN
            </span>
          </div>

          <button
            onClick={logout}
            className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition cursor-pointer"
            title="Log Out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 space-y-6">
        {/* ================= TAB 1: FINANCIAL P&L REPORTS ================= */}
        {activeTab === 'reports' && (
          <div className="space-y-6">
            {/* Filter Bar */}
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setReportMode('daily')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    reportMode === 'daily'
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  Single Day
                </button>
                <button
                  onClick={() => setReportMode('range')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    reportMode === 'range'
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  Date Range
                </button>
              </div>

              <div className="flex items-center gap-2.5">
                {reportMode === 'daily' ? (
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-semibold text-slate-500">Date:</span>
                    <input
                      type="date"
                      value={selectedDate}
                      onChange={(e) => setSelectedDate(e.target.value)}
                      className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                    />
                  </div>
                ) : (
                  <div className="flex items-center gap-2 text-xs">
                    <div className="flex items-center gap-1">
                      <span className="text-slate-500 font-semibold">From:</span>
                      <input
                        type="date"
                        value={startDate}
                        onChange={(e) => setStartDate(e.target.value)}
                        className="px-2 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                      />
                    </div>
                    <div className="flex items-center gap-1">
                      <span className="text-slate-500 font-semibold">To:</span>
                      <input
                        type="date"
                        value={endDate}
                        onChange={(e) => setEndDate(e.target.value)}
                        className="px-2 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                      />
                    </div>
                  </div>
                )}

                <button
                  onClick={fetchReport}
                  disabled={isLoadingReport}
                  className="p-1.5 text-slate-500 hover:text-slate-800 border border-slate-300 rounded-lg hover:bg-slate-50 transition cursor-pointer"
                  title="Refresh Report"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isLoadingReport ? 'animate-spin' : ''}`} />
                </button>
              </div>
            </div>

            {isLoadingReport ? (
              <div className="h-64 flex flex-col items-center justify-center text-slate-400">
                <Loader2 className="w-8 h-8 animate-spin text-blue-600 mb-2" />
                <p className="text-xs">Calculating business financials &amp; P&amp;L...</p>
              </div>
            ) : !reportData ? (
              <div className="bg-white rounded-xl border border-slate-200 p-12 text-center text-slate-400">
                <AlertCircle className="w-10 h-10 mx-auto mb-2 text-slate-300" />
                <p className="text-sm font-semibold text-slate-600">No report data available</p>
              </div>
            ) : (
              <div className="space-y-6">
                {/* 5 Primary Financial KPI Cards */}
                {(() => {
                  const fin = reportMode === 'daily' ? reportData.financials : reportData.summary
                  const isNetProfitPositive = parseFloat(fin.net_profit) >= 0

                  return (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                      {/* 1. Gross Sales */}
                      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs space-y-1">
                        <div className="flex justify-between items-center text-slate-400">
                          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Gross Sales</span>
                          <span className="p-1.5 bg-blue-50 text-blue-600 rounded-lg">
                            <DollarSign className="w-3.5 h-3.5" />
                          </span>
                        </div>
                        <p className="text-xl font-extrabold text-slate-800">
                          ₹{fin.gross_sales || fin.total_sales}
                        </p>
                        <p className="text-[10px] text-slate-400">Strictly Delivered Orders</p>
                      </div>

                      {/* 2. COGS */}
                      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs space-y-1">
                        <div className="flex justify-between items-center text-slate-400">
                          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Cost of Goods (COGS)</span>
                          <span className="p-1.5 bg-amber-50 text-amber-600 rounded-lg">
                            <UtensilsCrossed className="w-3.5 h-3.5" />
                          </span>
                        </div>
                        <p className="text-xl font-extrabold text-slate-800">
                          ₹{fin.cost_of_goods_sold || fin.total_cogs}
                        </p>
                        <p className="text-[10px] text-slate-400">Ingredients &amp; Item Costs</p>
                      </div>

                      {/* 3. Gross Profit */}
                      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs space-y-1">
                        <div className="flex justify-between items-center text-slate-400">
                          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Gross Profit</span>
                          <span className="p-1.5 bg-emerald-50 text-emerald-600 rounded-lg">
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          </span>
                        </div>
                        <p className="text-xl font-extrabold text-emerald-700">
                          ₹{fin.gross_profit}
                        </p>
                        <p className="text-[10px] text-emerald-600 font-semibold">
                          Margin: {fin.gross_margin_percentage}
                        </p>
                      </div>

                      {/* 4. Expenses */}
                      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs space-y-1">
                        <div className="flex justify-between items-center text-slate-400">
                          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Operating Expenses</span>
                          <span className="p-1.5 bg-purple-50 text-purple-600 rounded-lg">
                            <Receipt className="w-3.5 h-3.5" />
                          </span>
                        </div>
                        <p className="text-xl font-extrabold text-slate-800">
                          ₹{fin.total_expenses}
                        </p>
                        <p className="text-[10px] text-slate-400">Shop Bills &amp; Supplies</p>
                      </div>

                      {/* 5. Net Profit */}
                      <div className={`p-4 rounded-xl border shadow-xs space-y-1 ${
                        isNetProfitPositive
                          ? 'bg-emerald-50/50 border-emerald-300 ring-1 ring-emerald-200'
                          : 'bg-rose-50/50 border-rose-300 ring-1 ring-rose-200'
                      }`}>
                        <div className="flex justify-between items-center">
                          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-700">Net Profit</span>
                          <span className={`p-1.5 rounded-lg ${isNetProfitPositive ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>
                            {isNetProfitPositive ? <ArrowUpRight className="w-3.5 h-3.5" /> : <ArrowDownRight className="w-3.5 h-3.5" />}
                          </span>
                        </div>
                        <p className={`text-xl font-black ${isNetProfitPositive ? 'text-emerald-800' : 'text-rose-800'}`}>
                          ₹{fin.net_profit}
                        </p>
                        <p className={`text-[10px] font-bold ${isNetProfitPositive ? 'text-emerald-700' : 'text-rose-700'}`}>
                          Net Margin: {fin.net_margin_percentage}
                        </p>
                      </div>
                    </div>
                  )
                })()}

                {/* Operational Fulfillment Metrics */}
                <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
                  <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">
                    Order Fulfillment Safeguards &amp; Operational Volume
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-center">
                    {(() => {
                      const metrics = reportMode === 'daily' ? reportData.order_metrics : reportData.summary
                      return (
                        <>
                          <div className="p-3 rounded-lg bg-emerald-50/50 border border-emerald-200">
                            <p className="text-2xl font-black text-emerald-800">{metrics.delivered_orders}</p>
                            <p className="text-[11px] font-semibold text-emerald-700 mt-0.5">Delivered Orders (In Sales)</p>
                          </div>
                          <div className="p-3 rounded-lg bg-amber-50/50 border border-amber-200">
                            <p className="text-2xl font-black text-amber-800">{metrics.pending_orders}</p>
                            <p className="text-[11px] font-semibold text-amber-700 mt-0.5">Pending Orders (Excluded)</p>
                          </div>
                          <div className="p-3 rounded-lg bg-rose-50/50 border border-rose-200">
                            <p className="text-2xl font-black text-rose-800">{metrics.cancelled_orders}</p>
                            <p className="text-[11px] font-semibold text-rose-700 mt-0.5">Cancelled Orders (Excluded)</p>
                          </div>
                          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                            <p className="text-2xl font-black text-slate-800">
                              {metrics.total_orders_placed || (metrics.delivered_orders + metrics.pending_orders + metrics.cancelled_orders)}
                            </p>
                            <p className="text-[11px] font-semibold text-slate-600 mt-0.5">Total Counter Submissions</p>
                          </div>
                        </>
                      )
                    })()}
                  </div>
                </div>

                {/* Timeline Breakdown for Date Range mode */}
                {reportMode === 'range' && reportData.timeline && (
                  <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
                    <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200">
                      <h4 className="font-bold text-xs text-slate-800 uppercase tracking-wider">
                        Daily Performance Breakdown ({startDate} to {endDate})
                      </h4>
                    </div>
                    <table className="w-full text-left text-xs text-slate-600">
                      <thead className="bg-slate-50/60 border-b border-slate-200 text-slate-700 uppercase font-bold text-[10px]">
                        <tr>
                          <th className="px-4 py-2.5">Date</th>
                          <th className="px-4 py-2.5">Orders</th>
                          <th className="px-4 py-2.5 text-right">Revenue (₹)</th>
                          <th className="px-4 py-2.5 text-right">COGS (₹)</th>
                          <th className="px-4 py-2.5 text-right">Gross Profit (₹)</th>
                          <th className="px-4 py-2.5 text-right">Expenses (₹)</th>
                          <th className="px-4 py-2.5 text-right font-bold">Net Profit (₹)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {reportData.timeline.map((row) => (
                          <tr key={row.date} className="hover:bg-slate-50 transition">
                            <td className="px-4 py-2.5 font-bold text-slate-800">{row.date}</td>
                            <td className="px-4 py-2.5">{row.delivered_orders}</td>
                            <td className="px-4 py-2.5 text-right font-semibold text-slate-800">₹{row.sales}</td>
                            <td className="px-4 py-2.5 text-right text-slate-500">₹{row.cogs}</td>
                            <td className="px-4 py-2.5 text-right text-emerald-700 font-semibold">₹{row.gross_profit}</td>
                            <td className="px-4 py-2.5 text-right text-purple-700">₹{row.expenses}</td>
                            <td className={`px-4 py-2.5 text-right font-bold ${
                              parseFloat(row.net_profit) >= 0 ? 'text-emerald-800' : 'text-rose-700'
                            }`}>
                              ₹{row.net_profit}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ================= TAB 2: MENU MANAGEMENT ================= */}
        {activeTab === 'menu' && (
          <div className="space-y-4">
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
              <div className="flex items-center gap-3">
                <div className="relative w-64">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    placeholder="Search menu items..."
                    value={menuSearch}
                    onChange={(e) => setMenuSearch(e.target.value)}
                    className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>
                <span className="text-xs text-slate-500 font-semibold">
                  {filteredMenuItems.length} Total Items
                </span>
              </div>

              <button
                onClick={() => {
                  setSelectedMenuItem(null)
                  setIsMenuModalOpen(true)
                }}
                className="px-3.5 py-2 text-xs font-bold bg-blue-600 text-white rounded-xl hover:bg-blue-700 shadow-xs transition flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add New Menu Item
              </button>
            </div>

            {isLoadingMenu ? (
              <div className="h-64 flex flex-col items-center justify-center text-slate-400">
                <Loader2 className="w-8 h-8 animate-spin text-blue-600 mb-2" />
                <p className="text-xs">Loading menu catalog...</p>
              </div>
            ) : filteredMenuItems.length === 0 ? (
              <div className="bg-white rounded-xl border border-slate-200 p-12 text-center text-slate-400">
                <UtensilsCrossed className="w-12 h-12 mx-auto mb-2 text-slate-300" />
                <p className="text-sm font-semibold text-slate-600">No menu items found</p>
                <p className="text-xs text-slate-400 mt-1">Click &ldquo;Add New Menu Item&rdquo; to add food products.</p>
              </div>
            ) : (
              <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
                <table className="w-full text-left text-xs text-slate-600">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-700 uppercase font-bold text-[10px]">
                    <tr>
                      <th className="px-4 py-3">Item Name</th>
                      <th className="px-4 py-3">Category</th>
                      <th className="px-4 py-3 text-right">Selling Price (₹)</th>
                      <th className="px-4 py-3 text-right">Cost Price (COGS ₹)</th>
                      <th className="px-4 py-3 text-right">Unit Margin</th>
                      <th className="px-4 py-3 text-center">POS Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredMenuItems.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50/80 transition">
                        <td className="px-4 py-3 font-bold text-slate-800">{item.name}</td>
                        <td className="px-4 py-3">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700">
                            {item.category}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right font-extrabold text-slate-800">
                          ₹{item.selling_price}
                        </td>
                        <td className="px-4 py-3 text-right text-slate-500">
                          ₹{item.cost_price}
                        </td>
                        <td className="px-4 py-3 text-right font-bold text-emerald-700">
                          ₹{item.unit_profit}
                        </td>
                        <td className="px-4 py-3 text-center">
                          <button
                            onClick={() => toggleAvailability(item)}
                            className={`px-2.5 py-1 rounded-full text-[10px] font-bold transition cursor-pointer ${
                              item.is_available
                                ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                                : 'bg-slate-200 text-slate-600 hover:bg-slate-300'
                            }`}
                          >
                            {item.is_available ? 'Available' : 'Out of Stock'}
                          </button>
                        </td>
                        <td className="px-4 py-3 text-right space-x-1">
                          <button
                            onClick={() => {
                              setSelectedMenuItem(item)
                              setIsMenuModalOpen(true)
                            }}
                            className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition cursor-pointer"
                            title="Edit Item"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeleteItem(item.id)}
                            className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition cursor-pointer"
                            title="Delete Item"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* ================= TAB 3: EXPENSE LEDGER ================= */}
        {activeTab === 'expenses' && (
          <div className="space-y-4">
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex justify-between items-center">
              <div>
                <h2 className="font-bold text-slate-800 text-sm">Full Operational Expense Ledger</h2>
                <p className="text-xs text-slate-500">All recorded expenditures factored into Net Profit calculations</p>
              </div>

              <button
                onClick={() => setIsExpenseModalOpen(true)}
                className="px-3.5 py-2 text-xs font-bold bg-purple-600 text-white rounded-xl hover:bg-purple-700 shadow-xs transition flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Log New Expense
              </button>
            </div>

            {isLoadingExpenses ? (
              <div className="h-64 flex flex-col items-center justify-center text-slate-400">
                <Loader2 className="w-8 h-8 animate-spin text-purple-600 mb-2" />
                <p className="text-xs">Loading expense ledger...</p>
              </div>
            ) : expenses.length === 0 ? (
              <div className="bg-white rounded-xl border border-slate-200 p-12 text-center text-slate-400">
                <Receipt className="w-12 h-12 mx-auto mb-2 text-slate-300" />
                <p className="text-sm font-semibold text-slate-600">No expenses recorded yet</p>
              </div>
            ) : (
              <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
                <table className="w-full text-left text-xs text-slate-600">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-700 uppercase font-bold text-[10px]">
                    <tr>
                      <th className="px-4 py-3">Date</th>
                      <th className="px-4 py-3">Title</th>
                      <th className="px-4 py-3">Category</th>
                      <th className="px-4 py-3">Recorded By</th>
                      <th className="px-4 py-3">Notes</th>
                      <th className="px-4 py-3 text-right">Amount (₹)</th>
                      <th className="px-4 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {expenses.map((exp) => (
                      <tr key={exp.id} className="hover:bg-slate-50/80 transition">
                        <td className="px-4 py-3 font-semibold text-slate-800">{exp.date}</td>
                        <td className="px-4 py-3 font-bold text-slate-900">{exp.title}</td>
                        <td className="px-4 py-3">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-50 text-purple-700 border border-purple-200">
                            {exp.category_display || exp.category}
                          </span>
                        </td>
                        <td className="px-4 py-3">{exp.recorded_by_name}</td>
                        <td className="px-4 py-3 text-slate-400">{exp.notes || '-'}</td>
                        <td className="px-4 py-3 text-right font-extrabold text-slate-900">₹{exp.amount}</td>
                        <td className="px-4 py-3 text-right">
                          <button
                            onClick={() => handleDeleteExpense(exp.id)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition cursor-pointer"
                            title="Delete Record"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="bg-slate-50 border-t border-slate-200 font-bold text-slate-800 text-xs">
                    <tr>
                      <td colSpan="5" className="px-4 py-3">Cumulative Recorded Outflow:</td>
                      <td className="px-4 py-3 text-right text-purple-700 text-sm">
                        ₹
                        {expenses
                          .reduce((sum, e) => sum + parseFloat(e.amount), 0)
                          .toFixed(2)}
                      </td>
                      <td></td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </div>
        )}

        {/* ================= TAB 4: ORDER AUDIT HISTORY ================= */}
        {activeTab === 'orders' && (
          <div className="space-y-4">
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
              <div className="flex items-center gap-3">
                <div className="relative w-64">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    placeholder="Search by order # or notes..."
                    value={orderSearch}
                    onChange={(e) => setOrderSearch(e.target.value)}
                    className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                {['ALL', 'DELIVERED', 'PENDING', 'CANCELLED'].map((st) => (
                  <button
                    key={st}
                    onClick={() => setOrderStatusFilter(st)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                      orderStatusFilter === st
                        ? 'bg-slate-800 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            {isLoadingOrders ? (
              <div className="h-64 flex flex-col items-center justify-center text-slate-400">
                <Loader2 className="w-8 h-8 animate-spin text-blue-600 mb-2" />
                <p className="text-xs">Loading orders history...</p>
              </div>
            ) : filteredOrders.length === 0 ? (
              <div className="bg-white rounded-xl border border-slate-200 p-12 text-center text-slate-400">
                <Clock className="w-12 h-12 mx-auto mb-2 text-slate-300" />
                <p className="text-sm font-semibold text-slate-600">No matching orders found</p>
              </div>
            ) : (
              <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
                <table className="w-full text-left text-xs text-slate-600">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-700 uppercase font-bold text-[10px]">
                    <tr>
                      <th className="px-4 py-3">Order #</th>
                      <th className="px-4 py-3">Timestamp</th>
                      <th className="px-4 py-3">Cashier</th>
                      <th className="px-4 py-3">Items Summary</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Revenue (₹)</th>
                      <th className="px-4 py-3 text-right">COGS (₹)</th>
                      <th className="px-4 py-3 text-right font-bold">Gross Profit (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredOrders.map((ord) => (
                      <tr key={ord.id} className="hover:bg-slate-50/80 transition">
                        <td className="px-4 py-3 font-mono font-bold text-slate-800">
                          #{ord.order_number}
                        </td>
                        <td className="px-4 py-3">
                          {new Date(ord.created_at).toLocaleDateString()}{' '}
                          {new Date(ord.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </td>
                        <td className="px-4 py-3">{ord.created_by_name}</td>
                        <td className="px-4 py-3 text-slate-500">
                          {ord.items?.map((it) => `${it.quantity}x ${it.menu_item_name}`).join(', ')}
                        </td>
                        <td className="px-4 py-3">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            ord.status === 'DELIVERED'
                              ? 'bg-emerald-100 text-emerald-800'
                              : ord.status === 'PENDING'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-rose-100 text-rose-800'
                          }`}>
                            {ord.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right font-extrabold text-slate-800">
                          ₹{ord.total_amount}
                        </td>
                        <td className="px-4 py-3 text-right text-slate-500">
                          ₹{ord.total_cost}
                        </td>
                        <td className="px-4 py-3 text-right font-bold text-emerald-700">
                          ₹{ord.gross_profit}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Modals */}
      <ExpenseModal
        isOpen={isExpenseModalOpen}
        onClose={() => setIsExpenseModalOpen(false)}
        onSuccess={() => {
          fetchExpenses()
          if (activeTab === 'reports') fetchReport()
        }}
      />

      <MenuModal
        isOpen={isMenuModalOpen}
        initialItem={selectedMenuItem}
        onClose={() => {
          setIsMenuModalOpen(false)
          setSelectedMenuItem(null)
        }}
        onSuccess={fetchMenuItems}
      />
    </div>
  )
}
