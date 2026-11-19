import { useState, useEffect, useMemo, useCallback } from 'react'
import { useAuth } from '../context/AuthContext'
import { Link } from 'react-router-dom'
import api from '../services/api'
import ExpenseModal from '../components/ExpenseModal'
import {
  ShoppingBag,
  LogOut,
  Coffee,
  Clock,
  Plus,
  Minus,
  Trash2,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Search,
  Receipt,
  LayoutDashboard,
  Loader2,
  DollarSign,
  RefreshCw
} from 'lucide-react'

export default function StaffPos() {
  const { user, logout } = useAuth()

  // Navigation tab: 'pos' (Counter Cart), 'queue' (Live Order Queue), 'expenses' (Today's Expenses)
  const [activeTab, setActiveTab] = useState('pos')

  // Menu Items State
  const [menuItems, setMenuItems] = useState([])
  const [selectedCategory, setSelectedCategory] = useState('All')
  const [searchQuery, setSearchQuery] = useState('')
  const [isLoadingMenu, setIsLoadingMenu] = useState(true)

  // Active Order Cart State
  const [cart, setCart] = useState([])
  const [discount, setDiscount] = useState('')
  const [orderNotes, setOrderNotes] = useState('')
  const [isPlacingOrder, setIsPlacingOrder] = useState(false)
  const [orderSuccess, setOrderSuccess] = useState(null)
  const [orderError, setOrderError] = useState('')

  // Orders Queue State
  const [orders, setOrders] = useState([])
  const [queueFilter, setQueueFilter] = useState('PENDING')
  const [isLoadingOrders, setIsLoadingOrders] = useState(false)
  const [updatingOrderId, setUpdatingOrderId] = useState(null)

  // Expenses State
  const [todayExpenses, setTodayExpenses] = useState([])
  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false)
  const [isLoadingExpenses, setIsLoadingExpenses] = useState(false)

  // Fetch Menu Items
  const fetchMenu = useCallback(async () => {
    setIsLoadingMenu(true)
    try {
      const res = await api.get('/menu-items/')
      setMenuItems(res.data)
    } catch (err) {
      console.error('Failed to load menu items:', err)
    } finally {
      setIsLoadingMenu(false)
    }
  }, [])

  // Fetch Orders Queue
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

  // Fetch Today's Expenses
  const fetchExpenses = useCallback(async () => {
    setIsLoadingExpenses(true)
    try {
      const todayStr = new Date().toISOString().split('T')[0]
      const res = await api.get(`/expenses/?date=${todayStr}`)
      setTodayExpenses(res.data)
    } catch (err) {
      console.error('Failed to load expenses:', err)
    } finally {
      setIsLoadingExpenses(false)
    }
  }, [])

  useEffect(() => {
    fetchMenu()
    fetchOrders()
    fetchExpenses()
  }, [fetchMenu, fetchOrders, fetchExpenses])

  // Extract unique categories
  const categories = useMemo(() => {
    const cats = new Set(menuItems.map((item) => item.category))
    return ['All', ...Array.from(cats)]
  }, [menuItems])

  // Filtered Menu Items
  const filteredItems = useMemo(() => {
    return menuItems.filter((item) => {
      const matchesCat = selectedCategory === 'All' || item.category === selectedCategory
      const matchesSearch = item.name.toLowerCase().includes(searchQuery.toLowerCase())
      return matchesCat && matchesSearch
    })
  }, [menuItems, selectedCategory, searchQuery])

  // Cart Operations
  const addToCart = (item) => {
    setCart((prevCart) => {
      const existing = prevCart.find((ci) => ci.id === item.id)
      if (existing) {
        return prevCart.map((ci) =>
          ci.id === item.id ? { ...ci, quantity: ci.quantity + 1 } : ci
        )
      }
      return [...prevCart, { ...item, quantity: 1 }]
    })
    setOrderError('')
  }

  const updateQuantity = (itemId, delta) => {
    setCart((prevCart) => {
      return prevCart
        .map((ci) => {
          if (ci.id === itemId) {
            const newQty = ci.quantity + delta
            return newQty > 0 ? { ...ci, quantity: newQty } : null
          }
          return ci
        })
        .filter(Boolean)
    })
  }

  const removeFromCart = (itemId) => {
    setCart((prevCart) => prevCart.filter((ci) => ci.id !== itemId))
  }

  const clearCart = () => {
    setCart([])
    setDiscount('')
    setOrderNotes('')
    setOrderError('')
  }

  // Cart Totals
  const subtotal = useMemo(() => {
    return cart.reduce((sum, item) => sum + parseFloat(item.selling_price) * item.quantity, 0)
  }, [cart])

  const discountAmount = useMemo(() => {
    const num = parseFloat(discount)
    return isNaN(num) || num < 0 ? 0 : num
  }, [discount])

  const finalTotal = useMemo(() => {
    return Math.max(0, subtotal - discountAmount)
  }, [subtotal, discountAmount])

  // Handle Order Placement
  const handlePlaceOrder = async () => {
    if (cart.length === 0) {
      setOrderError('Cart is empty. Please select food items.')
      return
    }

    setIsPlacingOrder(true)
    setOrderError('')
    setOrderSuccess(null)

    try {
      const payload = {
        items: cart.map((item) => ({
          menu_item_id: item.id,
          quantity: item.quantity,
        })),
        discount: discountAmount.toFixed(2),
        notes: orderNotes.trim(),
      }

      const res = await api.post('/orders/', payload)
      setOrderSuccess(res.data)
      clearCart()
      fetchOrders() // Refresh queue
    } catch (err) {
      setOrderError(err.message || 'Failed to place order. Please try again.')
    } finally {
      setIsPlacingOrder(false)
    }
  }

  // Handle Status Update (Mark Delivered or Cancelled)
  const handleUpdateStatus = async (orderId, newStatus) => {
    setUpdatingOrderId(orderId)
    try {
      await api.patch(`/orders/${orderId}/status/`, { status: newStatus })
      fetchOrders()
    } catch (err) {
      alert(`Could not update order status: ${err.message}`)
    } finally {
      setUpdatingOrderId(null)
    }
  }

  // Pending count for badge
  const pendingOrdersCount = useMemo(() => {
    return orders.filter((o) => o.status === 'PENDING').length
  }, [orders])

  const filteredOrders = useMemo(() => {
    if (queueFilter === 'ALL') return orders
    return orders.filter((o) => o.status === queueFilter)
  }, [orders, queueFilter])

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col font-sans">
      {/* Top Header */}
      <header className="bg-white border-b border-slate-200 px-5 py-3.5 flex items-center justify-between sticky top-0 z-30 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white font-bold flex items-center justify-center text-lg shadow-xs">
            C
          </div>
          <div>
            <h1 className="text-base font-bold text-slate-800 leading-tight">
              CRUNZO POS Terminal
            </h1>
            <p className="text-xs text-slate-500">Live Counter Operations</p>
          </div>
        </div>

        {/* Tab Switcher */}
        <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs font-semibold">
          <button
            onClick={() => setActiveTab('pos')}
            className={`px-3 py-1.5 rounded-lg transition cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'pos'
                ? 'bg-white text-emerald-700 shadow-xs font-bold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            Counter POS
          </button>
          <button
            onClick={() => setActiveTab('queue')}
            className={`px-3 py-1.5 rounded-lg transition cursor-pointer flex items-center gap-1.5 relative ${
              activeTab === 'queue'
                ? 'bg-white text-emerald-700 shadow-xs font-bold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            Order Queue
            {pendingOrdersCount > 0 && (
              <span className="w-4.5 h-4.5 bg-amber-500 text-white rounded-full flex items-center justify-center text-[10px] font-bold">
                {pendingOrdersCount}
              </span>
            )}
          </button>
          <button
            onClick={() => setActiveTab('expenses')}
            className={`px-3 py-1.5 rounded-lg transition cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'expenses'
                ? 'bg-white text-emerald-700 shadow-xs font-bold'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Receipt className="w-3.5 h-3.5" />
            Shift Expenses
          </button>
        </div>

        {/* User Info & Actions */}
        <div className="flex items-center gap-3">
          <button
            onClick={() => setIsExpenseModalOpen(true)}
            className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-purple-50 text-purple-700 border border-purple-200 hover:bg-purple-100 flex items-center gap-1.5 transition cursor-pointer"
          >
            <DollarSign className="w-3.5 h-3.5" />
            Log Expense
          </button>

          {user?.is_admin && (
            <Link
              to="/admin"
              className="text-xs font-semibold px-3 py-1.5 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 flex items-center gap-1.5 transition"
            >
              <LayoutDashboard className="w-3.5 h-3.5" />
              Admin Portal
            </Link>
          )}

          <div className="text-right hidden sm:block">
            <p className="text-xs font-bold text-slate-800">{user?.full_name || 'Staff'}</p>
            <p className="text-[10px] text-slate-500">{user?.email}</p>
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

      {/* Main Work Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-5">
        {/* ================= TAB 1: COUNTER POS ================= */}
        {activeTab === 'pos' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 h-full">
            {/* Left 8 Cols: Food Items Catalog */}
            <div className="lg:col-span-8 flex flex-col space-y-4">
              {/* Category Pills & Search */}
              <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs space-y-3">
                <div className="flex flex-col sm:flex-row gap-2.5 justify-between items-center">
                  <div className="relative w-full sm:w-64">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      placeholder="Search menu..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600"
                    />
                  </div>

                  <button
                    onClick={fetchMenu}
                    className="text-xs text-slate-500 hover:text-slate-800 flex items-center gap-1 cursor-pointer self-end sm:self-auto"
                  >
                    <RefreshCw className="w-3.5 h-3.5" /> Refresh Menu
                  </button>
                </div>

                <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none">
                  {categories.map((cat) => (
                    <button
                      key={cat}
                      onClick={() => setSelectedCategory(cat)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                        selectedCategory === cat
                          ? 'bg-emerald-600 text-white shadow-xs'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              {/* Items Grid */}
              <div className="flex-1">
                {isLoadingMenu ? (
                  <div className="h-64 flex flex-col items-center justify-center text-slate-400">
                    <Loader2 className="w-8 h-8 animate-spin text-emerald-600 mb-2" />
                    <p className="text-xs">Loading delicious menu...</p>
                  </div>
                ) : filteredItems.length === 0 ? (
                  <div className="bg-white rounded-xl border border-slate-200 p-12 text-center text-slate-400">
                    <Coffee className="w-12 h-12 mx-auto mb-2 text-slate-300" />
                    <p className="text-sm font-semibold text-slate-600">No items found</p>
                    <p className="text-xs text-slate-400 mt-1">Try a different category or search query.</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3.5">
                    {filteredItems.map((item) => (
                      <div
                        key={item.id}
                        onClick={() => addToCart(item)}
                        className="bg-white rounded-xl border border-slate-200 p-3.5 shadow-xs hover:border-emerald-500 hover:shadow-md transition-all cursor-pointer flex flex-col justify-between group"
                      >
                        <div>
                          <div className="flex justify-between items-start mb-1.5">
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 uppercase tracking-wider">
                              {item.category}
                            </span>
                            <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                              ₹{item.selling_price}
                            </span>
                          </div>
                          <h3 className="font-bold text-slate-800 text-xs sm:text-sm line-clamp-2 group-hover:text-emerald-700 transition">
                            {item.name}
                          </h3>
                        </div>

                        <div className="pt-3 flex items-center justify-between text-xs text-slate-400 border-t border-slate-100 mt-2">
                          <span className="text-[11px]">Tap to add</span>
                          <span className="w-6 h-6 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center group-hover:bg-emerald-600 group-hover:text-white transition">
                            <Plus className="w-3.5 h-3.5" />
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Right 4 Cols: Active Order Cart */}
            <div className="lg:col-span-4 flex flex-col">
              <div className="bg-white rounded-xl border border-slate-200 shadow-xs flex flex-col h-full overflow-hidden">
                {/* Cart Header */}
                <div className="p-4 bg-slate-50 border-b border-slate-200 flex justify-between items-center">
                  <div className="flex items-center gap-2">
                    <ShoppingBag className="w-4 h-4 text-emerald-600" />
                    <h2 className="font-bold text-slate-800 text-sm">Active Order Cart</h2>
                  </div>
                  {cart.length > 0 && (
                    <button
                      onClick={clearCart}
                      className="text-[11px] text-rose-600 hover:underline font-semibold cursor-pointer"
                    >
                      Clear All
                    </button>
                  )}
                </div>

                {/* Cart Success Banner */}
                {orderSuccess && (
                  <div className="p-3 bg-emerald-50 border-b border-emerald-200 text-emerald-900 text-xs flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <div className="flex-1">
                      <p className="font-bold">Order Placed Successfully!</p>
                      <p className="text-[11px] mt-0.5 font-mono">
                        #{orderSuccess.order_number} &bull; Total: ₹{orderSuccess.total_amount}
                      </p>
                    </div>
                  </div>
                )}

                {/* Cart Error Banner */}
                {orderError && (
                  <div className="p-3 bg-rose-50 border-b border-rose-200 text-rose-800 text-xs flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                    <p className="font-medium">{orderError}</p>
                  </div>
                )}

                {/* Cart Items List */}
                <div className="p-4 flex-1 overflow-y-auto space-y-2.5 max-h-[380px]">
                  {cart.length === 0 ? (
                    <div className="h-48 flex flex-col items-center justify-center text-slate-400 text-center">
                      <ShoppingBag className="w-8 h-8 mb-1.5 opacity-40" />
                      <p className="text-xs font-semibold">Your cart is empty</p>
                      <p className="text-[11px] text-slate-400 mt-0.5">Select menu items on the left to start an order.</p>
                    </div>
                  ) : (
                    cart.map((item) => (
                      <div
                        key={item.id}
                        className="p-2.5 rounded-lg border border-slate-200 bg-slate-50 flex items-center justify-between text-xs"
                      >
                        <div className="flex-1 pr-2">
                          <p className="font-bold text-slate-800 leading-snug">{item.name}</p>
                          <p className="text-[11px] text-slate-500">₹{item.selling_price} each</p>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => updateQuantity(item.id, -1)}
                            className="w-6 h-6 rounded-md bg-white border border-slate-300 text-slate-700 flex items-center justify-center hover:bg-slate-100 transition cursor-pointer"
                          >
                            <Minus className="w-3 h-3" />
                          </button>

                          <span className="w-6 text-center font-bold text-slate-800 text-xs">
                            {item.quantity}
                          </span>

                          <button
                            onClick={() => updateQuantity(item.id, 1)}
                            className="w-6 h-6 rounded-md bg-white border border-slate-300 text-slate-700 flex items-center justify-center hover:bg-slate-100 transition cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                          </button>

                          <span className="w-16 text-right font-bold text-slate-800">
                            ₹{(parseFloat(item.selling_price) * item.quantity).toFixed(2)}
                          </span>

                          <button
                            onClick={() => removeFromCart(item.id)}
                            className="p-1 text-slate-400 hover:text-rose-600 ml-1 transition cursor-pointer"
                            title="Remove"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* Cart Calculations & Inputs */}
                {cart.length > 0 && (
                  <div className="p-4 bg-slate-50 border-t border-slate-200 space-y-3">
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">
                          Discount (₹)
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="1"
                          placeholder="0.00"
                          value={discount}
                          onChange={(e) => setDiscount(e.target.value)}
                          className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">
                          Notes / Table
                        </label>
                        <input
                          type="text"
                          placeholder="e.g. Table 3, No spicy"
                          value={orderNotes}
                          onChange={(e) => setOrderNotes(e.target.value)}
                          className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5 pt-1 text-xs text-slate-600">
                      <div className="flex justify-between">
                        <span>Items Subtotal:</span>
                        <span className="font-semibold text-slate-800">₹{subtotal.toFixed(2)}</span>
                      </div>
                      {discountAmount > 0 && (
                        <div className="flex justify-between text-rose-600">
                          <span>Discount Applied:</span>
                          <span className="font-semibold">-₹{discountAmount.toFixed(2)}</span>
                        </div>
                      )}
                      <div className="flex justify-between text-sm font-bold text-slate-900 pt-1.5 border-t border-slate-200">
                        <span>Total Payable:</span>
                        <span className="text-emerald-700 text-base font-extrabold">₹{finalTotal.toFixed(2)}</span>
                      </div>
                    </div>

                    <button
                      onClick={handlePlaceOrder}
                      disabled={isPlacingOrder}
                      className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-2 shadow-xs transition disabled:opacity-50 cursor-pointer"
                    >
                      {isPlacingOrder ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          Computing &amp; Submitting...
                        </>
                      ) : (
                        `Complete Order (₹${finalTotal.toFixed(2)})`
                      )}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ================= TAB 2: LIVE ORDER QUEUE ================= */}
        {activeTab === 'queue' && (
          <div className="space-y-4">
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
              <div>
                <h2 className="font-bold text-slate-800 text-sm">Live Order Queue &amp; Fulfillment</h2>
                <p className="text-xs text-slate-500">Track and update active counter orders</p>
              </div>

              <div className="flex items-center gap-2">
                {['PENDING', 'DELIVERED', 'CANCELLED', 'ALL'].map((st) => (
                  <button
                    key={st}
                    onClick={() => setQueueFilter(st)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                      queueFilter === st
                        ? 'bg-slate-800 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {st}
                  </button>
                ))}

                <button
                  onClick={fetchOrders}
                  disabled={isLoadingOrders}
                  className="p-1.5 text-slate-500 hover:text-slate-800 border border-slate-300 rounded-lg hover:bg-slate-50 transition cursor-pointer ml-1"
                  title="Refresh Queue"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isLoadingOrders ? 'animate-spin' : ''}`} />
                </button>
              </div>
            </div>

            {isLoadingOrders ? (
              <div className="h-64 flex flex-col items-center justify-center text-slate-400">
                <Loader2 className="w-8 h-8 animate-spin text-slate-600 mb-2" />
                <p className="text-xs">Fetching active orders...</p>
              </div>
            ) : filteredOrders.length === 0 ? (
              <div className="bg-white rounded-xl border border-slate-200 p-12 text-center text-slate-400">
                <Clock className="w-12 h-12 mx-auto mb-2 text-slate-300" />
                <p className="text-sm font-semibold text-slate-600">No {queueFilter.toLowerCase()} orders found</p>
                <p className="text-xs text-slate-400 mt-1">Orders placed at the counter will appear here in real-time.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredOrders.map((order) => {
                  const isPending = order.status === 'PENDING'
                  const isDelivered = order.status === 'DELIVERED'
                  const isCancelled = order.status === 'CANCELLED'

                  return (
                    <div
                      key={order.id}
                      className={`bg-white rounded-xl border p-4 shadow-xs flex flex-col justify-between transition ${
                        isPending
                          ? 'border-amber-300 ring-1 ring-amber-200'
                          : isDelivered
                          ? 'border-emerald-200'
                          : 'border-slate-200 opacity-70'
                      }`}
                    >
                      <div className="space-y-2.5">
                        <div className="flex justify-between items-start">
                          <div>
                            <span className="font-mono font-bold text-xs text-slate-800">
                              #{order.order_number}
                            </span>
                            <p className="text-[10px] text-slate-400">
                              {new Date(order.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} &bull; by {order.created_by_name}
                            </p>
                          </div>

                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                              isPending
                                ? 'bg-amber-100 text-amber-800'
                                : isDelivered
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {order.status}
                          </span>
                        </div>

                        {order.notes && (
                          <div className="p-2 rounded bg-amber-50/60 border border-amber-200/60 text-amber-900 text-[11px] italic">
                            &ldquo;{order.notes}&rdquo;
                          </div>
                        )}

                        {/* Line Items */}
                        <div className="border-t border-slate-100 pt-2 space-y-1">
                          {order.items?.map((item) => (
                            <div key={item.id} className="flex justify-between text-xs text-slate-600">
                              <span>
                                <strong className="text-slate-800">{item.quantity}x</strong> {item.menu_item_name}
                              </span>
                              <span className="font-medium">₹{item.subtotal_price}</span>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Footer & Actions */}
                      <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                        <div>
                          <p className="text-[10px] text-slate-400">Total Charged</p>
                          <p className="text-sm font-extrabold text-slate-800">₹{order.total_amount}</p>
                        </div>

                        {isPending && (
                          <div className="flex items-center gap-1.5">
                            <button
                              onClick={() => handleUpdateStatus(order.id, 'CANCELLED')}
                              disabled={updatingOrderId === order.id}
                              className="px-2.5 py-1 text-xs font-semibold text-rose-600 border border-rose-200 rounded-lg hover:bg-rose-50 transition cursor-pointer disabled:opacity-50"
                            >
                              Cancel
                            </button>
                            <button
                              onClick={() => handleUpdateStatus(order.id, 'DELIVERED')}
                              disabled={updatingOrderId === order.id}
                              className="px-3 py-1 text-xs font-semibold bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 shadow-xs transition cursor-pointer flex items-center gap-1 disabled:opacity-50"
                            >
                              {updatingOrderId === order.id ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : (
                                <CheckCircle2 className="w-3.5 h-3.5" />
                              )}
                              Delivered
                            </button>
                          </div>
                        )}

                        {isDelivered && (
                          <span className="text-[11px] text-emerald-700 font-semibold flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Fulfilled
                          </span>
                        )}

                        {isCancelled && (
                          <span className="text-[11px] text-rose-600 font-semibold flex items-center gap-1">
                            <XCircle className="w-3.5 h-3.5" /> Cancelled
                          </span>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        )}

        {/* ================= TAB 3: SHIFT EXPENSES ================= */}
        {activeTab === 'expenses' && (
          <div className="space-y-4">
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex justify-between items-center">
              <div>
                <h2 className="font-bold text-slate-800 text-sm">Today&apos;s Operational Expenses</h2>
                <p className="text-xs text-slate-500">Record shop supply purchases and cash outflows</p>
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
                <p className="text-xs">Loading shift expenses...</p>
              </div>
            ) : todayExpenses.length === 0 ? (
              <div className="bg-white rounded-xl border border-slate-200 p-12 text-center text-slate-400">
                <Receipt className="w-12 h-12 mx-auto mb-2 text-slate-300" />
                <p className="text-sm font-semibold text-slate-600">No expenses recorded today</p>
                <p className="text-xs text-slate-400 mt-1">Click &ldquo;Log New Expense&rdquo; to record shop purchases.</p>
              </div>
            ) : (
              <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
                <table className="w-full text-left text-xs text-slate-600">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-700 uppercase font-bold text-[10px]">
                    <tr>
                      <th className="px-4 py-3">Expense Title</th>
                      <th className="px-4 py-3">Category</th>
                      <th className="px-4 py-3">Recorded By</th>
                      <th className="px-4 py-3">Notes</th>
                      <th className="px-4 py-3 text-right">Amount (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {todayExpenses.map((exp) => (
                      <tr key={exp.id} className="hover:bg-slate-50/80 transition">
                        <td className="px-4 py-3 font-semibold text-slate-800">{exp.title}</td>
                        <td className="px-4 py-3">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-50 text-purple-700 border border-purple-200">
                            {exp.category_display || exp.category}
                          </span>
                        </td>
                        <td className="px-4 py-3">{exp.recorded_by_name}</td>
                        <td className="px-4 py-3 text-slate-400">{exp.notes || '-'}</td>
                        <td className="px-4 py-3 text-right font-bold text-slate-900">₹{exp.amount}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="bg-slate-50 border-t border-slate-200 font-bold text-slate-800 text-xs">
                    <tr>
                      <td colSpan="4" className="px-4 py-3">Today&apos;s Total Operational Outflow:</td>
                      <td className="px-4 py-3 text-right text-purple-700 text-sm">
                        ₹
                        {todayExpenses
                          .reduce((sum, e) => sum + parseFloat(e.amount), 0)
                          .toFixed(2)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Reusable Expense Modal */}
      <ExpenseModal
        isOpen={isExpenseModalOpen}
        onClose={() => setIsExpenseModalOpen(false)}
        onSuccess={fetchExpenses}
      />
    </div>
  )
}
