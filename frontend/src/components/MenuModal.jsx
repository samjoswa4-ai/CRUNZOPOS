import { useState, useEffect } from 'react'
import api from '../services/api'
import { X, Utensils, AlertCircle, Loader2 } from 'lucide-react'

const COMMON_CATEGORIES = ['Burgers', 'Sides', 'Beverages', 'Desserts', 'Snacks', 'Combos']

export default function MenuModal({ isOpen, onClose, onSuccess, initialItem = null }) {
  const [name, setName] = useState('')
  const [category, setCategory] = useState('Burgers')
  const [customCategory, setCustomCategory] = useState('')
  const [sellingPrice, setSellingPrice] = useState('')
  const [costPrice, setCostPrice] = useState('')
  const [isAvailable, setIsAvailable] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')

  const isEditing = Boolean(initialItem?.id)

  useEffect(() => {
    if (initialItem) {
      setName(initialItem.name || '')
      if (COMMON_CATEGORIES.includes(initialItem.category)) {
        setCategory(initialItem.category)
        setCustomCategory('')
      } else {
        setCategory('CUSTOM')
        setCustomCategory(initialItem.category || '')
      }
      setSellingPrice(initialItem.selling_price || '')
      setCostPrice(initialItem.cost_price || '')
      setIsAvailable(initialItem.is_available !== undefined ? initialItem.is_available : true)
    } else {
      setName('')
      setCategory('Burgers')
      setCustomCategory('')
      setSellingPrice('')
      setCostPrice('')
      setIsAvailable(true)
    }
    setError('')
  }, [initialItem, isOpen])

  if (!isOpen) return null

  const sPrice = parseFloat(sellingPrice) || 0
  const cPrice = parseFloat(costPrice) || 0
  const computedProfit = (sPrice - cPrice).toFixed(2)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    const finalCategory = category === 'CUSTOM' ? customCategory.trim() : category
    if (!finalCategory) {
      setError('Please specify a category.')
      return
    }

    if (sPrice < 0 || cPrice < 0) {
      setError('Prices cannot be negative.')
      return
    }

    setIsSubmitting(true)
    try {
      const payload = {
        name: name.trim(),
        category: finalCategory,
        selling_price: sPrice.toFixed(2),
        cost_price: cPrice.toFixed(2),
        is_available: isAvailable,
      }

      if (isEditing) {
        await api.patch(`/menu-items/${initialItem.id}/`, payload)
      } else {
        await api.post('/menu-items/', payload)
      }

      if (onSuccess) onSuccess()
      onClose()
    } catch (err) {
      setError(err.message || 'Failed to save menu item. Please check the inputs.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-xs p-0 sm:p-4">
      <div className="bg-white w-full max-w-md rounded-t-2xl sm:rounded-2xl shadow-xl border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95 duration-150 max-h-[92dvh] flex flex-col">
        <div className="px-5 sm:px-6 py-3.5 sm:py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center">
              <Utensils className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-slate-800 text-sm">
                {isEditing ? 'Edit Menu Item' : 'Add New Menu Item'}
              </h3>
              <p className="text-xs text-slate-500">Configure item pricing &amp; ingredient costs</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 p-2 rounded-lg hover:bg-slate-200/60 transition cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 sm:p-6 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-4 overflow-y-auto flex-1">
          {error && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Item Name</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Crispy Chicken Burger"
              className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 transition"
            />
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-700">Category</label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {COMMON_CATEGORIES.map((cat) => (
                <button
                  type="button"
                  key={cat}
                  onClick={() => setCategory(cat)}
                  className={`py-1.5 px-2 rounded-lg text-xs font-medium border text-center transition cursor-pointer truncate ${
                    category === cat
                      ? 'bg-blue-50 border-blue-600 text-blue-700 font-semibold'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
            {category === 'CUSTOM' && (
              <input
                type="text"
                required
                value={customCategory}
                onChange={(e) => setCustomCategory(e.target.value)}
                placeholder="Enter custom category name..."
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 transition mt-2"
              />
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Selling Price (₹)</label>
              <div className="relative">
                <span className="text-slate-400 text-sm absolute left-3 top-1/2 -translate-y-1/2 font-semibold">₹</span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={sellingPrice}
                  onChange={(e) => setSellingPrice(e.target.value)}
                  placeholder="0.00"
                  className="w-full pl-8 pr-3 py-2 text-sm bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 transition font-medium text-slate-800"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Cost Price (COGS ₹)</label>
              <div className="relative">
                <span className="text-slate-400 text-sm absolute left-3 top-1/2 -translate-y-1/2 font-semibold">₹</span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={costPrice}
                  onChange={(e) => setCostPrice(e.target.value)}
                  placeholder="0.00"
                  className="w-full pl-8 pr-3 py-2 text-sm bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 transition font-medium text-slate-800"
                />
              </div>
            </div>
          </div>

          {/* Real-time Profit Preview */}
          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-between text-xs">
            <span className="text-emerald-800 font-medium">Projected Unit Profit:</span>
            <span className="font-bold text-emerald-700 text-sm">
              ₹{computedProfit} {sPrice > 0 ? `(${((computedProfit / sPrice) * 100).toFixed(1)}%)` : ''}
            </span>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <input
              type="checkbox"
              id="isAvailable"
              checked={isAvailable}
              onChange={(e) => setIsAvailable(e.target.checked)}
              className="w-4 h-4 text-blue-600 rounded border-slate-300 focus:ring-blue-500 cursor-pointer"
            />
            <label htmlFor="isAvailable" className="text-xs font-medium text-slate-700 cursor-pointer">
              Item available for order entry in POS
            </label>
          </div>

          <div className="pt-2 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2.5 sm:py-2 text-xs font-semibold text-slate-600 bg-slate-100 sm:bg-transparent hover:bg-slate-200 sm:hover:bg-slate-100 rounded-xl sm:rounded-lg transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2.5 sm:py-2 text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white rounded-xl sm:rounded-lg flex items-center justify-center gap-1.5 shadow-xs transition disabled:opacity-50 cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Saving...
                </>
              ) : isEditing ? (
                'Update Item'
              ) : (
                'Create Item'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
