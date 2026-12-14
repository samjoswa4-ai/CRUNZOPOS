import { useState, useEffect, useCallback, useMemo } from 'react'
import { useAuth } from '../context/AuthContext'
import { Link } from 'react-router-dom'
import { Capacitor } from '@capacitor/core'
import { Filesystem, Directory } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'
import api from '../services/api'
import ExpenseModal from '../components/ExpenseModal'
import MenuModal from '../components/MenuModal'
import DailyClosingPanel from '../components/DailyClosingPanel'
import {
  ShieldCheck,
  LogOut,
  ShoppingBag,
  TrendingUp,
  DollarSign,
  UtensilsCrossed,
  Receipt,
  Clock,
  Plus,
  Edit2,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Loader2,
  RefreshCw,
  Search,
  ArrowUpRight,
  ArrowDownRight,
  FileSpreadsheet,
  Download,
  Layers,
  Cloud,
  Banknote,
  Menu,
  X
} from 'lucide-react'

export default function AdminDashboard() {
  const { user, logout } = useAuth()

  // Navigation tabs: 'reports', 'menu', 'expenses', 'orders', 'closing', 'integrations'
  const [activeTab, setActiveTab] = useState('reports')
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)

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

  // Cloud & Google Sheets Integration State
  const [integrationStatus, setIntegrationStatus] = useState(null)
  const [isLoadingIntegration, setIsLoadingIntegration] = useState(false)
  const [isSyncing, setIsSyncing] = useState(false)
  const [syncFeedback, setSyncFeedback] = useState(null)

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

  // Fetch Google Sheets Integration Status & Logs
  const fetchIntegrationStatus = useCallback(async () => {
    setIsLoadingIntegration(true)
    try {
      const res = await api.get('/integrations/sheets/status/')
      setIntegrationStatus(res.data)
    } catch (err) {
      console.error('Failed to load integration status:', err)
    } finally {
      setIsLoadingIntegration(false)
    }
  }, [])

  // Trigger Google Sheets Sync
  const handleTriggerSync = async (endpoint, label) => {
    setIsSyncing(true)
    setSyncFeedback(null)
    try {
      const res = await api.post(`/integrations/sheets/sync/${endpoint}/`)
      setSyncFeedback({
        type: 'success',
        message: res.data.message || `${label} completed successfully! (${res.data.rows_synced || res.data.total_rows_synced || 0} rows exported).`
      })
      fetchIntegrationStatus()
    } catch (err) {
      setSyncFeedback({
        type: 'error',
        message: err.data?.message || err.response?.data?.message || err.message || `Failed to sync ${label}.`
      })
    } finally {
      setIsSyncing(false)
    }
  }

  // Test Cloud Integration Connection (Ping Diagnostic)
  const [isTestingConnection, setIsTestingConnection] = useState(false)
  const handleTestConnection = async () => {
    setIsTestingConnection(true)
    setSyncFeedback(null)
    try {
      const res = await api.post('/integrations/sheets/test-connection/')
      if (res.data.success) {
        setSyncFeedback({
          type: 'success',
          message: `Connection Verified! ${res.data.message || 'Connected to ' + (res.data.spreadsheet_title || 'Google Sheet')}`
        })
      } else {
        setSyncFeedback({
          type: 'error',
          message: `Connection Test Failed: ${res.data.error || 'Could not verify connection.'}`
        })
      }
    } catch (err) {
      setSyncFeedback({
        type: 'error',
        message: `Connection Test Failed: ${err.data?.error || err.response?.data?.error || err.message}`
      })
    } finally {
      setIsTestingConnection(false)
    }
  }

  // Shared Export Download Helper (Web Blob Download + Native Android Share/Save)
  const downloadExportFile = async (format, type) => {
    const isExcel = format === 'excel'
    const ext = isExcel ? 'xlsx' : 'csv'
    const mimeType = isExcel
      ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      : 'text/csv'
    const fileName = `crunzo_${type}_${new Date().toISOString().split('T')[0]}.${ext}`

    let url = `/integrations/export/${format}/?type=${type}`
    if ((type === 'sales' || type === 'expenses') && startDate && endDate) {
      url += `&start_date=${startDate}&end_date=${endDate}`
    }

    const res = await api.get(url, { responseType: 'blob' })
    const blob = new Blob([res.data], { type: mimeType })

    if (Capacitor.isNativePlatform()) {
      const base64Data = await new Promise((resolve, reject) => {
        const reader = new FileReader()
        reader.onloadend = () => {
          const result = reader.result
          resolve(typeof result === 'string' ? result.split(',')[1] : '')
        }
        reader.onerror = reject
        reader.readAsDataURL(blob)
      })

      const saved = await Filesystem.writeFile({
        path: fileName,
        data: base64Data,
        directory: Directory.Cache,
      })

      await Share.share({
        title: fileName,
        url: saved.uri,
        dialogTitle: `Save or Share ${ext.toUpperCase()} Report`,
      })
      return
    }

    const downloadUrl = window.URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = downloadUrl
    link.setAttribute('download', fileName)
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.URL.revokeObjectURL(downloadUrl)
  }

  // Direct CSV Export Download
  const handleDownloadCsv = async (type) => {
    try {
      await downloadExportFile('csv', type)
    } catch (err) {
      alert(`Could not download CSV export: ${err.message}`)
    }
  }

  // Direct Excel (.xlsx) Export Download
  const handleDownloadExcel = async (type) => {
    try {
      await downloadExportFile('excel', type)
    } catch (err) {
      alert(`Could not download Excel export: ${err.message}`)
    }
  }

  useEffect(() => {
    if (activeTab === 'reports') fetchReport()
    if (activeTab === 'menu') fetchMenuItems()
    if (activeTab === 'expenses') fetchExpenses()
    if (activeTab === 'orders') fetchOrders()
    if (activeTab === 'integrations') fetchIntegrationStatus()
  }, [activeTab, fetchReport, fetchMenuItems, fetchExpenses, fetchOrders, fetchIntegrationStatus])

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
    <div className="min-h-dvh bg-slate-100 flex flex-col font-sans overflow-x-hidden">
      {/* Top Header */}
      <header className="bg-white border-b border-slate-200 px-3.5 sm:px-6 py-2.5 sm:py-3.5 sticky top-0 z-30 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-slate-950 text-amber-400 font-black flex items-center justify-center text-base sm:text-lg shadow-xs border border-amber-400/30 shrink-0">
              C
            </div>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-bold text-slate-900 leading-tight truncate">
                CRUNZO Management Portal
              </h1>
              <p className="text-[11px] sm:text-xs text-slate-500 truncate">Business Analytics &amp; Admin Control</p>
            </div>
          </div>

          {/* Admin Actions */}
          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            <Link
              to="/pos"
              className="hidden sm:flex text-xs font-semibold px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 items-center gap-1.5 transition"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>Open Staff POS</span>
            </Link>

            <div className="text-right hidden md:block">
              <p className="text-xs font-bold text-slate-800">{user?.full_name || 'Admin User'}</p>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                <ShieldCheck className="w-3 h-3 text-blue-600" />
                ADMIN
              </span>
            </div>

            <button
              onClick={logout}
              className="hidden md:flex p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition cursor-pointer"
              title="Log Out"
            >
              <LogOut className="w-4 h-4" />
            </button>

            {/* Mobile Hamburger Menu Button */}
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen((prev) => !prev)}
              className="md:hidden p-2 rounded-lg bg-slate-950 text-amber-400 border border-slate-800 hover:bg-slate-800 transition cursor-pointer"
              aria-label="Toggle admin navigation menu"
            >
              {isMobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>

          {/* Tab Switcher - scrollable quick pills on mobile/tablet, centered on xl+ */}
          <div className="w-full xl:w-auto order-last xl:order-none flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs font-semibold overflow-x-auto scrollbar-none">
            <button
              onClick={() => {
                setActiveTab('reports')
                setIsMobileMenuOpen(false)
              }}
              className={`px-3 py-2 sm:py-1.5 rounded-lg transition cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                activeTab === 'reports'
                  ? 'bg-white text-blue-700 shadow-xs font-bold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <TrendingUp className="w-3.5 h-3.5" />
              P&amp;L Reports
            </button>
            <button
              onClick={() => {
                setActiveTab('menu')
                setIsMobileMenuOpen(false)
              }}
              className={`px-3 py-2 sm:py-1.5 rounded-lg transition cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                activeTab === 'menu'
                  ? 'bg-white text-blue-700 shadow-xs font-bold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <UtensilsCrossed className="w-3.5 h-3.5" />
              Menu Management
            </button>
            <button
              onClick={() => {
                setActiveTab('expenses')
                setIsMobileMenuOpen(false)
              }}
              className={`px-3 py-2 sm:py-1.5 rounded-lg transition cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                activeTab === 'expenses'
                  ? 'bg-white text-blue-700 shadow-xs font-bold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Receipt className="w-3.5 h-3.5" />
              Expense Ledger
            </button>
            <button
              onClick={() => {
                setActiveTab('orders')
                setIsMobileMenuOpen(false)
              }}
              className={`px-3 py-2 sm:py-1.5 rounded-lg transition cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                activeTab === 'orders'
                  ? 'bg-white text-blue-700 shadow-xs font-bold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              Order Audit
            </button>
            <button
              onClick={() => {
                setActiveTab('closing')
                setIsMobileMenuOpen(false)
              }}
              className={`px-3 py-2 sm:py-1.5 rounded-lg transition cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                activeTab === 'closing'
                  ? 'bg-slate-950 text-amber-400 shadow-xs font-bold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Banknote className="w-3.5 h-3.5" />
              Daily Closing
            </button>
            <button
              onClick={() => {
                setActiveTab('integrations')
                setIsMobileMenuOpen(false)
              }}
              className={`px-3 py-2 sm:py-1.5 rounded-lg transition cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                activeTab === 'integrations'
                  ? 'bg-white text-blue-700 shadow-xs font-bold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Cloud &amp; Google Sheets
            </button>
          </div>
        </div>

        {/* Mobile Hamburger Navigation Drawer (<md) */}
        {isMobileMenuOpen && (
          <div className="md:hidden mt-3 pt-3 border-t border-slate-200 space-y-3 animate-in fade-in">
            <div className="p-3 rounded-xl bg-slate-950 text-white flex items-center justify-between">
              <div className="min-w-0">
                <p className="text-xs font-bold text-amber-400 truncate">{user?.full_name || 'Admin User'}</p>
                <p className="text-[11px] text-slate-300 truncate">{user?.email}</p>
              </div>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-400/20 text-amber-300 border border-amber-400/30 shrink-0">
                <ShieldCheck className="w-3 h-3" />
                ADMIN
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {[
                { id: 'reports', label: 'P&L Reports', icon: TrendingUp },
                { id: 'menu', label: 'Menu Items', icon: UtensilsCrossed },
                { id: 'expenses', label: 'Expenses', icon: Receipt },
                { id: 'orders', label: 'Order Audit', icon: Clock },
                { id: 'closing', label: 'Daily Closing', icon: Banknote },
                { id: 'integrations', label: 'Cloud & Sync', icon: FileSpreadsheet },
              ].map((tabItem) => {
                const IconComp = tabItem.icon
                const isActive = activeTab === tabItem.id
                return (
                  <button
                    key={tabItem.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(tabItem.id)
                      setIsMobileMenuOpen(false)
                    }}
                    className={`px-3 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 border transition cursor-pointer ${
                      isActive
                        ? 'bg-slate-950 text-amber-400 border-slate-950 shadow-xs'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <IconComp className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{tabItem.label}</span>
                  </button>
                )
              })}
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1 border-t border-slate-100">
              <Link
                to="/pos"
                onClick={() => setIsMobileMenuOpen(false)}
                className="px-3 py-2.5 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-bold flex items-center justify-center gap-1.5"
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                Staff POS
              </Link>
              <button
                type="button"
                onClick={logout}
                className="px-3 py-2.5 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Log Out
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-3 sm:p-6 space-y-5 sm:space-y-6">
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

              <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto justify-between md:justify-end">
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
                  <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2 text-xs w-full sm:w-auto">
                    <div className="flex items-center gap-1 w-full sm:w-auto justify-between sm:justify-start">
                      <span className="text-slate-500 font-semibold w-10 sm:w-auto">From:</span>
                      <input
                        type="date"
                        value={startDate}
                        onChange={(e) => setStartDate(e.target.value)}
                        className="px-2 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                      />
                    </div>
                    <div className="flex items-center gap-1 w-full sm:w-auto justify-between sm:justify-start">
                      <span className="text-slate-500 font-semibold w-10 sm:w-auto">To:</span>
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
                  onClick={() => handleDownloadExcel('sales')}
                  className="px-3 py-2 sm:px-2.5 sm:py-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 rounded-lg transition cursor-pointer flex items-center gap-1.5 shrink-0 shadow-2xs"
                  title="Download Sales Excel (.xlsx)"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Excel</span>
                </button>

                <button
                  onClick={() => handleDownloadCsv('sales')}
                  className="px-3 py-2 sm:px-2.5 sm:py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-lg transition cursor-pointer flex items-center gap-1.5 shrink-0"
                  title="Download Sales CSV"
                >
                  <Download className="w-3.5 h-3.5 text-slate-600" />
                  <span>CSV</span>
                </button>

                <button
                  onClick={fetchReport}
                  disabled={isLoadingReport}
                  className="p-2 sm:p-1.5 text-slate-500 hover:text-slate-800 border border-slate-300 rounded-lg hover:bg-slate-50 transition cursor-pointer shrink-0"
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
                    <div className="px-4 sm:px-5 py-3.5 bg-slate-50 border-b border-slate-200">
                      <h4 className="font-bold text-xs text-slate-800 uppercase tracking-wider">
                        Daily Performance Breakdown ({startDate} to {endDate})
                      </h4>
                    </div>

                    {/* Mobile Cards (<md) */}
                    <div className="md:hidden divide-y divide-slate-100">
                      {reportData.timeline.map((row) => (
                        <div key={row.date} className="p-4 space-y-2 text-xs">
                          <div className="flex justify-between items-center">
                            <span className="font-mono font-bold text-slate-900">{row.date}</span>
                            <span className={`font-black text-sm ${parseFloat(row.net_profit) >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                              Net: ₹{row.net_profit}
                            </span>
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <div className="bg-slate-50 rounded-lg p-2 border border-slate-100">
                              <span className="text-[10px] text-slate-500 block">Revenue ({row.delivered_orders} ord)</span>
                              <span className="font-bold text-slate-800">₹{row.sales}</span>
                            </div>
                            <div className="bg-slate-50 rounded-lg p-2 border border-slate-100">
                              <span className="text-[10px] text-slate-500 block">COGS</span>
                              <span className="font-semibold text-slate-600">₹{row.cogs}</span>
                            </div>
                            <div className="bg-slate-50 rounded-lg p-2 border border-slate-100">
                              <span className="text-[10px] text-slate-500 block">Gross Profit</span>
                              <span className="font-bold text-emerald-700">₹{row.gross_profit}</span>
                            </div>
                            <div className="bg-slate-50 rounded-lg p-2 border border-slate-100">
                              <span className="text-[10px] text-slate-500 block">Expenses</span>
                              <span className="font-bold text-purple-700">₹{row.expenses}</span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Desktop Table (md+) */}
                    <div className="hidden md:block overflow-x-auto w-full">
                      <table className="w-full text-left text-xs text-slate-600 min-w-[650px]">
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
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ================= TAB 2: MENU MANAGEMENT ================= */}
        {activeTab === 'menu' && (
          <div className="space-y-4">
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-3">
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 sm:gap-3">
                <div className="relative w-full sm:w-64">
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
                className="px-3.5 py-2 text-xs font-bold bg-blue-600 text-white rounded-xl hover:bg-blue-700 shadow-xs transition flex items-center justify-center gap-1.5 cursor-pointer"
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
              <>
                {/* Mobile Card List (<md) */}
                <div className="md:hidden space-y-2.5">
                  {filteredMenuItems.map((item) => (
                    <div key={item.id} className="bg-white rounded-xl border border-slate-200 p-3.5 shadow-xs space-y-2.5">
                      <div className="flex justify-between items-start gap-2">
                        <div className="min-w-0">
                          <h3 className="font-bold text-slate-900 text-sm leading-snug">{item.name}</h3>
                          <span className="inline-block mt-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700">
                            {item.category}
                          </span>
                        </div>
                        <button
                          onClick={() => toggleAvailability(item)}
                          className={`px-2.5 py-1.5 rounded-full text-[10px] font-bold transition cursor-pointer shrink-0 ${
                            item.is_available
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-slate-200 text-slate-600'
                          }`}
                        >
                          {item.is_available ? 'Available' : 'Out of Stock'}
                        </button>
                      </div>

                      <div className="grid grid-cols-3 gap-2 text-xs">
                        <div className="bg-slate-50 rounded-lg p-2 border border-slate-100">
                          <span className="text-[10px] text-slate-500 block">Selling</span>
                          <span className="font-extrabold text-slate-900">₹{item.selling_price}</span>
                        </div>
                        <div className="bg-slate-50 rounded-lg p-2 border border-slate-100">
                          <span className="text-[10px] text-slate-500 block">COGS</span>
                          <span className="font-semibold text-slate-600">₹{item.cost_price}</span>
                        </div>
                        <div className="bg-emerald-50/70 rounded-lg p-2 border border-emerald-100">
                          <span className="text-[10px] text-emerald-700 block">Margin</span>
                          <span className="font-bold text-emerald-800">₹{item.unit_profit}</span>
                        </div>
                      </div>

                      <div className="flex items-center justify-end gap-2 pt-1 border-t border-slate-100">
                        <button
                          onClick={() => {
                            setSelectedMenuItem(item)
                            setIsMenuModalOpen(true)
                          }}
                          className="px-3 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 rounded-lg flex items-center gap-1 cursor-pointer"
                        >
                          <Edit2 className="w-3.5 h-3.5" /> Edit
                        </button>
                        <button
                          onClick={() => handleDeleteItem(item.id)}
                          className="px-3 py-1.5 text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-lg flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> Delete
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Desktop Table (md+) */}
                <div className="hidden md:block bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
                  <div className="overflow-x-auto w-full">
                    <table className="w-full text-left text-xs text-slate-600 min-w-[700px]">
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
                </div>
              </>
            )}
          </div>
        )}

        {/* ================= TAB 3: EXPENSE LEDGER ================= */}
        {activeTab === 'expenses' && (
          <div className="space-y-4">
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
              <div>
                <h2 className="font-bold text-slate-800 text-sm">Full Operational Expense Ledger</h2>
                <p className="text-xs text-slate-500">All recorded expenditures factored into Net Profit calculations</p>
              </div>

              <button
                onClick={() => setIsExpenseModalOpen(true)}
                className="px-3.5 py-2 text-xs font-bold bg-purple-600 text-white rounded-xl hover:bg-purple-700 shadow-xs transition flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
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
              <>
                {/* Mobile Card List (<md) */}
                <div className="md:hidden space-y-2.5">
                  {expenses.map((exp) => (
                    <div key={exp.id} className="bg-white rounded-xl border border-slate-200 p-3.5 shadow-xs space-y-2">
                      <div className="flex justify-between items-start gap-2">
                        <div className="min-w-0">
                          <p className="font-bold text-slate-900 text-sm leading-snug">{exp.title}</p>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            {exp.date} &bull; by {exp.recorded_by_name}
                          </p>
                        </div>
                        <span className="font-extrabold text-slate-900 text-sm shrink-0">₹{exp.amount}</span>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-50 text-purple-700 border border-purple-200">
                            {exp.category_display || exp.category}
                          </span>
                          {exp.payment_mode && (
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                exp.payment_mode === 'CASH'
                                  ? 'bg-amber-50 text-amber-800 border-amber-200'
                                  : 'bg-blue-50 text-blue-800 border-blue-200'
                              }`}
                            >
                              {exp.payment_mode_display || exp.payment_mode}
                            </span>
                          )}
                        </div>
                        <button
                          onClick={() => handleDeleteExpense(exp.id)}
                          className="px-2.5 py-1 text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-lg flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" /> Delete
                        </button>
                      </div>
                      {exp.notes && <p className="text-xs text-slate-500 italic">{exp.notes}</p>}
                    </div>
                  ))}
                  <div className="bg-slate-950 text-white rounded-xl p-3.5 flex justify-between items-center text-xs font-bold">
                    <span className="text-slate-300">Cumulative Recorded Outflow:</span>
                    <span className="text-amber-400 text-sm font-black">
                      ₹{expenses.reduce((sum, e) => sum + parseFloat(e.amount), 0).toFixed(2)}
                    </span>
                  </div>
                </div>

                {/* Desktop Table (md+) */}
                <div className="hidden md:block bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
                  <div className="overflow-x-auto w-full">
                    <table className="w-full text-left text-xs text-slate-600 min-w-[700px]">
                      <thead className="bg-slate-50 border-b border-slate-200 text-slate-700 uppercase font-bold text-[10px]">
                        <tr>
                          <th className="px-4 py-3">Date</th>
                          <th className="px-4 py-3">Title</th>
                          <th className="px-4 py-3">Category</th>
                          <th className="px-4 py-3">Mode</th>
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
                            <td className="px-4 py-3">
                              {exp.payment_mode ? (
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                    exp.payment_mode === 'CASH'
                                      ? 'bg-amber-50 text-amber-800 border-amber-200'
                                      : 'bg-blue-50 text-blue-800 border-blue-200'
                                  }`}
                                >
                                  {exp.payment_mode_display || exp.payment_mode}
                                </span>
                              ) : (
                                <span className="text-[11px] text-slate-400">-</span>
                              )}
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
                          <td colSpan="6" className="px-4 py-3">Cumulative Recorded Outflow:</td>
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
                </div>
              </>
            )}
          </div>
        )}

        {/* ================= TAB 4: ORDER AUDIT HISTORY ================= */}
        {activeTab === 'orders' && (
          <div className="space-y-4">
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-3">
              <div className="w-full sm:w-auto">
                <div className="relative w-full sm:w-64">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    placeholder="Search by order # or notes..."
                    value={orderSearch}
                    onChange={(e) => setOrderSearch(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 sm:py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 w-full sm:w-auto">
                {['ALL', 'DELIVERED', 'PENDING', 'CANCELLED'].map((st) => (
                  <button
                    key={st}
                    onClick={() => setOrderStatusFilter(st)}
                    className={`px-3 py-2 sm:py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer flex-1 sm:flex-initial text-center ${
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
              <>
                {/* Mobile Card List (<md) */}
                <div className="md:hidden space-y-2.5">
                  {filteredOrders.map((ord) => (
                    <div key={ord.id} className="bg-white rounded-xl border border-slate-200 p-3.5 shadow-xs space-y-2.5">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <span className="font-mono font-bold text-xs text-slate-900">
                            #{ord.order_number}
                          </span>
                          <p className="text-[11px] text-slate-500">
                            {new Date(ord.created_at).toLocaleDateString()}{' '}
                            {new Date(ord.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} &bull; {ord.created_by_name}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {ord.payment_mode && (
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                ord.payment_mode === 'CASH'
                                  ? 'bg-amber-50 text-amber-800 border-amber-200'
                                  : 'bg-blue-50 text-blue-800 border-blue-200'
                              }`}
                            >
                              {ord.payment_mode_display || ord.payment_mode}
                            </span>
                          )}
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            ord.status === 'DELIVERED'
                              ? 'bg-emerald-100 text-emerald-800'
                              : ord.status === 'PENDING'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-rose-100 text-rose-800'
                          }`}>
                            {ord.status}
                          </span>
                        </div>
                      </div>

                      <p className="text-xs text-slate-600 leading-relaxed">
                        {ord.items?.map((it) => `${it.quantity}x ${it.menu_item_name}`).join(', ')}
                      </p>

                      <div className="grid grid-cols-3 gap-2 text-xs pt-2 border-t border-slate-100">
                        <div className="bg-slate-50 rounded-lg p-2 border border-slate-100">
                          <span className="text-[10px] text-slate-500 block">Revenue</span>
                          <span className="font-extrabold text-slate-900">₹{ord.total_amount}</span>
                        </div>
                        <div className="bg-slate-50 rounded-lg p-2 border border-slate-100">
                          <span className="text-[10px] text-slate-500 block">COGS</span>
                          <span className="font-semibold text-slate-600">₹{ord.total_cost}</span>
                        </div>
                        <div className="bg-emerald-50/70 rounded-lg p-2 border border-emerald-100">
                          <span className="text-[10px] text-emerald-700 block">Profit</span>
                          <span className="font-bold text-emerald-800">₹{ord.gross_profit}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Desktop Table (md+) */}
                <div className="hidden md:block bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
                  <div className="overflow-x-auto w-full">
                    <table className="w-full text-left text-xs text-slate-600 min-w-[750px]">
                      <thead className="bg-slate-50 border-b border-slate-200 text-slate-700 uppercase font-bold text-[10px]">
                        <tr>
                          <th className="px-4 py-3">Order #</th>
                          <th className="px-4 py-3">Timestamp</th>
                          <th className="px-4 py-3">Cashier</th>
                          <th className="px-4 py-3">Items Summary</th>
                          <th className="px-4 py-3">Payment</th>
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
                              {ord.payment_mode ? (
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                    ord.payment_mode === 'CASH'
                                      ? 'bg-amber-50 text-amber-800 border-amber-200'
                                      : 'bg-blue-50 text-blue-800 border-blue-200'
                                  }`}
                                >
                                  {ord.payment_mode_display || ord.payment_mode}
                                </span>
                              ) : (
                                <span className="text-[11px] text-slate-400">-</span>
                              )}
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
                </div>
              </>
            )}
          </div>
        )}

        {/* ================= TAB 5: DAILY CLOSING & CASH/UPI TRACKING ================= */}
        {activeTab === 'closing' && <DailyClosingPanel />}

        {/* ================= TAB 6: CLOUD & GOOGLE SHEETS INTEGRATION ================= */}
        {activeTab === 'integrations' && (
          <div className="space-y-6">
            {/* Top Overview & Status Card */}
            <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold shadow-xs shrink-0">
                    <FileSpreadsheet className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-bold text-slate-900 leading-tight">
                        Google Sheets Cloud Synchronization
                      </h2>
                      {integrationStatus?.provider === 'service_account' ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300 flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Service Account Active
                        </span>
                      ) : integrationStatus?.provider === 'apps_script' ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-800 border border-blue-300 flex items-center gap-1">
                          <Cloud className="w-3 h-3 text-blue-600" /> Apps Script Active (Free Cloud)
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-300 flex items-center gap-1">
                          <AlertCircle className="w-3 h-3 text-amber-600" /> Simulation / Offline Mode
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Export restaurant performance, margins, and expense ledgers directly into Google Drive spreadsheets.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto shrink-0">
                  <button
                    onClick={handleTestConnection}
                    disabled={isTestingConnection}
                    className="flex-1 sm:flex-initial px-3 py-2 sm:py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-50"
                    title="Run Non-Destructive Diagnostic Ping"
                  >
                    <Cloud className={`w-3.5 h-3.5 ${isTestingConnection ? 'animate-spin' : ''}`} />
                    {isTestingConnection ? 'Testing...' : 'Test Connection'}
                  </button>

                  <button
                    onClick={fetchIntegrationStatus}
                    disabled={isLoadingIntegration}
                    className="flex-1 sm:flex-initial px-3 py-2 sm:py-1.5 text-xs font-semibold text-slate-600 bg-slate-50 hover:bg-slate-100 border border-slate-300 rounded-lg transition cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isLoadingIntegration ? 'animate-spin' : ''}`} />
                    Refresh Status
                  </button>
                </div>
              </div>

              {/* Status & Credential Details */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 pt-2">
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                  <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">Authentication Service</span>
                  <p className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                    {integrationStatus?.has_service_account ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                        Google Service Account
                      </>
                    ) : integrationStatus?.has_apps_script ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5 text-blue-600" />
                        Google Apps Script Web App
                      </>
                    ) : (
                      <>
                        <AlertCircle className="w-3.5 h-3.5 text-amber-600" />
                        Local Mock Mode (Key Pending)
                      </>
                    )}
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                  <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">Spreadsheet Target</span>
                  <p className="text-xs font-mono font-bold text-slate-800 truncate">
                    {integrationStatus?.spreadsheet_id || (integrationStatus?.has_apps_script ? 'Managed via Apps Script Webhook' : 'Not configured in .env')}
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                  <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">Synced Worksheets</span>
                  <p className="text-xs font-semibold text-slate-800">
                    Daily Sales &bull; Expenses &bull; Menu
                  </p>
                </div>
              </div>

              {/* Feedback Alert Banner */}
              {syncFeedback && (
                <div className={`p-3.5 rounded-xl border text-xs flex items-start gap-2.5 animate-in fade-in ${
                  syncFeedback.type === 'success'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-rose-50 border-rose-200 text-rose-900'
                }`}>
                  {syncFeedback.type === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  )}
                  <div className="flex-1 font-medium leading-relaxed">{syncFeedback.message}</div>
                </div>
              )}
            </div>

            {/* Sync Action Cards Grid */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Card 1: Sales & P&L */}
              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between space-y-4">
                <div className="space-y-2">
                  <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center">
                    <TrendingUp className="w-4 h-4" />
                  </div>
                  <h3 className="font-bold text-slate-800 text-sm">Sync Daily Sales &amp; P&amp;L</h3>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Exports delivered orders, gross revenue, ingredient COGS, operating expenses, and net profit margins to Google Sheets.
                  </p>
                </div>
                <div className="space-y-2 pt-2 border-t border-slate-100">
                  <button
                    onClick={() => handleTriggerSync('sales', 'Daily Sales & P&L Sync')}
                    disabled={isSyncing}
                    className="w-full py-2.5 px-3 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-xs transition flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                  >
                    {isSyncing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileSpreadsheet className="w-3.5 h-3.5" />}
                    Sync Sales to Sheets
                  </button>
                  <button
                    onClick={() => handleDownloadExcel('sales')}
                    className="w-full py-1.5 px-3 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-semibold text-xs rounded-lg border border-emerald-200 transition flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <FileSpreadsheet className="w-3 h-3 text-emerald-600" />
                    Download Sales Excel (.xlsx)
                  </button>
                  <button
                    onClick={() => handleDownloadCsv('sales')}
                    className="w-full py-1.5 px-3 bg-slate-50 hover:bg-slate-100 text-slate-700 font-semibold text-xs rounded-lg border border-slate-200 transition flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3 h-3 text-slate-500" />
                    Download Sales CSV Backup
                  </button>
                </div>
              </div>

              {/* Card 2: Expense Ledger */}
              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between space-y-4">
                <div className="space-y-2">
                  <div className="w-9 h-9 rounded-xl bg-purple-50 text-purple-700 flex items-center justify-center">
                    <Receipt className="w-4 h-4" />
                  </div>
                  <h3 className="font-bold text-slate-800 text-sm">Sync Operational Expense Ledger</h3>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Pushes all recorded groceries, utilities, rent, maintenance, and staff costs into a dedicated Google Sheets worksheet.
                  </p>
                </div>
                <div className="space-y-2 pt-2 border-t border-slate-100">
                  <button
                    onClick={() => handleTriggerSync('expenses', 'Expense Ledger Sync')}
                    disabled={isSyncing}
                    className="w-full py-2.5 px-3 bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs rounded-xl shadow-xs transition flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                  >
                    {isSyncing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileSpreadsheet className="w-3.5 h-3.5" />}
                    Sync Expenses to Sheets
                  </button>
                  <button
                    onClick={() => handleDownloadExcel('expenses')}
                    className="w-full py-1.5 px-3 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-semibold text-xs rounded-lg border border-emerald-200 transition flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <FileSpreadsheet className="w-3 h-3 text-emerald-600" />
                    Download Expenses Excel (.xlsx)
                  </button>
                  <button
                    onClick={() => handleDownloadCsv('expenses')}
                    className="w-full py-1.5 px-3 bg-slate-50 hover:bg-slate-100 text-slate-700 font-semibold text-xs rounded-lg border border-slate-200 transition flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3 h-3 text-slate-500" />
                    Download Expenses CSV Backup
                  </button>
                </div>
              </div>

              {/* Card 3: Complete Sync */}
              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between space-y-4">
                <div className="space-y-2">
                  <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
                    <Layers className="w-4 h-4" />
                  </div>
                  <h3 className="font-bold text-slate-800 text-sm">Complete Enterprise Synchronization</h3>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    One-click cloud update that syncs Daily Sales, Expense Ledgers, and active Menu item catalog prices and profit margins.
                  </p>
                </div>
                <div className="space-y-2 pt-2 border-t border-slate-100">
                  <button
                    onClick={() => handleTriggerSync('all', 'Complete Enterprise Sync')}
                    disabled={isSyncing}
                    className="w-full py-2.5 px-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-xs transition flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                  >
                    {isSyncing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileSpreadsheet className="w-3.5 h-3.5" />}
                    Sync All to Google Sheets
                  </button>
                  <button
                    onClick={() => handleDownloadExcel('menu')}
                    className="w-full py-1.5 px-3 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-semibold text-xs rounded-lg border border-emerald-200 transition flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <FileSpreadsheet className="w-3 h-3 text-emerald-600" />
                    Download Menu Catalog Excel (.xlsx)
                  </button>
                  <button
                    onClick={() => handleDownloadCsv('menu')}
                    className="w-full py-1.5 px-3 bg-slate-50 hover:bg-slate-100 text-slate-700 font-semibold text-xs rounded-lg border border-slate-200 transition flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3 h-3 text-slate-500" />
                    Download Menu Catalog CSV
                  </button>
                </div>
              </div>
            </div>

            {/* Recent Sync Audit History Table */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
              <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex justify-between items-center">
                <div>
                  <h3 className="font-bold text-xs text-slate-800 uppercase tracking-wider">
                    Recent Cloud Synchronization Audit History
                  </h3>
                  <p className="text-[11px] text-slate-500">Track all automated and manual spreadsheet export runs</p>
                </div>
                <span className="text-xs font-semibold text-slate-500">
                  {integrationStatus?.recent_syncs?.length || 0} Recorded Runs
                </span>
              </div>

              {!integrationStatus?.recent_syncs || integrationStatus.recent_syncs.length === 0 ? (
                <div className="p-12 text-center text-slate-400">
                  <Cloud className="w-10 h-10 mx-auto mb-2 text-slate-300" />
                  <p className="text-sm font-semibold text-slate-600">No sync events recorded yet</p>
                  <p className="text-xs text-slate-400 mt-1">Use the action buttons above to trigger your first export.</p>
                </div>
              ) : (
                <>
                  {/* Mobile Card List (<md) */}
                  <div className="md:hidden divide-y divide-slate-100">
                    {integrationStatus.recent_syncs.map((log) => (
                      <div key={log.id} className="p-4 space-y-2 text-xs">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-bold text-slate-900">{log.sync_type_display}</p>
                            <p className="text-[11px] text-slate-500">
                              {new Date(log.created_at).toLocaleDateString()}{' '}
                              {new Date(log.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} &bull; {log.synced_by_name}
                            </p>
                          </div>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                            log.status === 'SUCCESS'
                              ? 'bg-emerald-100 text-emerald-800'
                              : log.status === 'SIMULATED'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-rose-100 text-rose-800'
                          }`}>
                            {log.status_display}
                          </span>
                        </div>
                        <div className="flex justify-between text-[11px] text-slate-600 bg-slate-50 p-2 rounded-lg border border-slate-100">
                          <span className="font-mono truncate mr-2">{log.target_sheet_name || '-'}</span>
                          <span className="font-extrabold text-slate-900 shrink-0">{log.rows_synced} rows</span>
                        </div>
                        {(log.error_message || log.details) && (
                          <p className={`text-[11px] ${log.error_message ? 'text-rose-600 font-medium' : 'text-slate-500'}`}>
                            {log.error_message || log.details}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>

                  {/* Desktop Table (md+) */}
                  <div className="hidden md:block overflow-x-auto w-full">
                    <table className="w-full text-left text-xs text-slate-600 min-w-[700px]">
                      <thead className="bg-slate-50 border-b border-slate-200 text-slate-700 uppercase font-bold text-[10px]">
                        <tr>
                          <th className="px-4 py-3">Timestamp</th>
                          <th className="px-4 py-3">Dataset Type</th>
                          <th className="px-4 py-3">Status</th>
                          <th className="px-4 py-3 text-right">Rows Synced</th>
                          <th className="px-4 py-3">Target Worksheet</th>
                          <th className="px-4 py-3">Initiated By</th>
                          <th className="px-4 py-3">Details / Notes</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {integrationStatus.recent_syncs.map((log) => (
                          <tr key={log.id} className="hover:bg-slate-50/80 transition">
                            <td className="px-4 py-3 font-semibold text-slate-800">
                              {new Date(log.created_at).toLocaleDateString()}{' '}
                              {new Date(log.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </td>
                            <td className="px-4 py-3 font-bold text-slate-900">
                              {log.sync_type_display}
                            </td>
                            <td className="px-4 py-3">
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                log.status === 'SUCCESS'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : log.status === 'SIMULATED'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-rose-100 text-rose-800'
                              }`}>
                                {log.status_display}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-right font-extrabold text-slate-900">
                              {log.rows_synced}
                            </td>
                            <td className="px-4 py-3 font-mono text-[11px] text-slate-600">
                              {log.target_sheet_name || '-'}
                            </td>
                            <td className="px-4 py-3 text-slate-700">
                              {log.synced_by_name}
                            </td>
                            <td className="px-4 py-3 text-slate-500 max-w-xs truncate" title={log.details || log.error_message}>
                              {log.error_message ? (
                                <span className="text-rose-600 font-medium">{log.error_message}</span>
                              ) : (
                                log.details || '-'
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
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
