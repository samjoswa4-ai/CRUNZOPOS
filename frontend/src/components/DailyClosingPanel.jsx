import { useState, useEffect, useCallback } from 'react'
import api from '../services/api'
import {
  Calendar,
  CheckCircle2,
  AlertCircle,
  Lock,
  Loader2,
  RefreshCw,
  Banknote,
  Smartphone,
  Receipt,
  TrendingUp,
  History,
  ShieldCheck
} from 'lucide-react'

const formatMoney = (val) => {
  const num = parseFloat(val)
  return isNaN(num) ? '0.00' : num.toFixed(2)
}

const renderDifferenceBadge = (diffVal) => {
  const diff = parseFloat(diffVal)
  if (isNaN(diff) || Math.abs(diff) < 0.005) {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
        ₹0.00 (Exact Match)
      </span>
    )
  }
  if (diff < 0) {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-100 text-rose-800 border border-rose-200">
        -₹{Math.abs(diff).toFixed(2)} (Shortage)
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-300">
      +₹{diff.toFixed(2)} (Excess)
    </span>
  )
}

export default function DailyClosingPanel() {
  const [businessDate, setBusinessDate] = useState(() => new Date().toISOString().split('T')[0])
  const [summaryData, setSummaryData] = useState(null)
  const [closingHistory, setClosingHistory] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [isLoadingHistory, setIsLoadingHistory] = useState(true)
  const [loadError, setLoadError] = useState('')

  // Form inputs for open closing date
  const [openingCash, setOpeningCash] = useState('')
  const [actualCashCounted, setActualCashCounted] = useState('')
  const [actualUpiReceived, setActualUpiReceived] = useState('')
  const [notes, setNotes] = useState('')

  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [submitSuccess, setSubmitSuccess] = useState('')

  const fetchClosingSummary = useCallback(async (targetDate) => {
    setIsLoading(true)
    setLoadError('')
    setSubmitError('')
    try {
      const res = await api.get(`/closings/summary/?date=${targetDate}`)
      setSummaryData(res.data)
      if (!res.data.is_closed) {
        setOpeningCash(res.data.suggested_opening_cash || '0.00')
        setActualCashCounted('')
        setActualUpiReceived('')
        setNotes('')
      }
    } catch (err) {
      setLoadError(err.message || 'Failed to load daily closing summary.')
      setSummaryData(null)
    } finally {
      setIsLoading(false)
    }
  }, [])

  const fetchClosingHistory = useCallback(async () => {
    setIsLoadingHistory(true)
    try {
      const res = await api.get('/closings/')
      setClosingHistory(res.data)
    } catch (err) {
      console.error('Failed to load closing history:', err)
    } finally {
      setIsLoadingHistory(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    const init = async () => {
      if (!active) return
      await Promise.all([fetchClosingSummary(businessDate), fetchClosingHistory()])
    }
    init()
    return () => {
      active = false
    }
  }, [businessDate, fetchClosingSummary, fetchClosingHistory])

  const handleDateChange = (newDate) => {
    setSubmitSuccess('')
    setSubmitError('')
    setBusinessDate(newDate)
  }

  const handleConfirmClosing = async (e) => {
    e.preventDefault()
    setSubmitError('')
    setSubmitSuccess('')

    const opCash = parseFloat(openingCash === '' ? '0' : openingCash)
    const actCash = parseFloat(actualCashCounted)
    const actUpi = parseFloat(actualUpiReceived)

    if (isNaN(opCash) || opCash < 0) {
      setSubmitError('Opening cash balance must be zero or a positive amount.')
      return
    }
    if (isNaN(actCash) || actCash < 0) {
      setSubmitError('Please enter a valid Actual Cash Counted amount (0 or greater).')
      return
    }
    if (isNaN(actUpi) || actUpi < 0) {
      setSubmitError('Please enter a valid Actual UPI Received amount (0 or greater).')
      return
    }

    if (
      !window.confirm(
        `Confirm Daily Closing for ${businessDate}? Confirmed closings are locked and cannot be overwritten.`
      )
    ) {
      return
    }

    setIsSubmitting(true)
    try {
      await api.post('/closings/', {
        business_date: businessDate,
        opening_cash: opCash.toFixed(2),
        actual_cash_counted: actCash.toFixed(2),
        actual_upi_received: actUpi.toFixed(2),
        notes: notes.trim(),
      })
      setSubmitSuccess(`Daily closing for ${businessDate} confirmed and locked successfully.`)
      await Promise.all([fetchClosingSummary(businessDate), fetchClosingHistory()])
    } catch (err) {
      setSubmitError(
        err.response?.data?.business_date?.[0] ||
          err.response?.data?.detail ||
          err.message ||
          'Failed to confirm daily closing.'
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  const isClosed = Boolean(summaryData?.is_closed && summaryData?.closing_record)
  const record = summaryData?.closing_record
  const live = summaryData?.live_metrics

  // Live preview calculations (backend stays authoritative on submit)
  const numericOpeningCash = Math.max(0, parseFloat(openingCash) || 0)
  const liveCashSales = parseFloat(live?.cash_sales || 0)
  const liveCashExpenses = parseFloat(live?.cash_expenses || 0)
  const liveUpiSales = parseFloat(live?.upi_sales || 0)
  const previewExpectedCash = numericOpeningCash + liveCashSales - liveCashExpenses

  const hasEnteredCash = actualCashCounted !== '' && !isNaN(parseFloat(actualCashCounted))
  const previewCashDiff = hasEnteredCash ? parseFloat(actualCashCounted) - previewExpectedCash : null

  const hasEnteredUpi = actualUpiReceived !== '' && !isNaN(parseFloat(actualUpiReceived))
  const previewUpiDiff = hasEnteredUpi ? parseFloat(actualUpiReceived) - liveUpiSales : null

  const reportSummary = isClosed
    ? {
        total_orders_delivered: record.total_orders_delivered,
        total_sales: record.total_sales,
        cash_sales: record.cash_sales,
        upi_sales: record.upi_sales,
        unspecified_sales: record.unspecified_sales,
        total_expenses: record.total_expenses,
        cash_expenses: record.cash_expenses,
        expected_cash_balance: record.expected_closing_cash,
        actual_cash_balance: record.actual_cash_counted,
        cash_difference: record.cash_difference,
        actual_upi_received: record.actual_upi_received,
        upi_difference: record.upi_difference,
        net_profit: record.net_profit,
      }
    : {
        total_orders_delivered: live?.total_orders_delivered ?? 0,
        total_sales: live?.total_sales ?? '0.00',
        cash_sales: live?.cash_sales ?? '0.00',
        upi_sales: live?.upi_sales ?? '0.00',
        unspecified_sales: live?.unspecified_sales ?? '0.00',
        total_expenses: live?.total_expenses ?? '0.00',
        cash_expenses: live?.cash_expenses ?? '0.00',
        expected_cash_balance: previewExpectedCash.toFixed(2),
        actual_cash_balance: hasEnteredCash ? parseFloat(actualCashCounted).toFixed(2) : null,
        cash_difference: previewCashDiff !== null ? previewCashDiff.toFixed(2) : null,
        actual_upi_received: hasEnteredUpi ? parseFloat(actualUpiReceived).toFixed(2) : null,
        upi_difference: previewUpiDiff !== null ? previewUpiDiff.toFixed(2) : null,
        net_profit: live?.net_profit ?? '0.00',
      }

  return (
    <div className="space-y-6">
      {/* Top CRUNZO Black/Yellow Header Bar & Date Picker */}
      <div className="bg-slate-950 text-white p-4 sm:p-5 rounded-2xl border border-slate-800 shadow-sm flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div className="flex items-start sm:items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-400 text-slate-950 font-black flex items-center justify-center shadow-xs shrink-0">
            <Banknote className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold text-white leading-tight">
                Daily Closing &amp; Cash/UPI Reconciliation
              </h2>
              {summaryData &&
                (isClosed ? (
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 inline-flex items-center gap-1">
                    <Lock className="w-3 h-3" /> Confirmed &amp; Locked
                  </span>
                ) : (
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-400/20 text-amber-300 border border-amber-400/40 inline-flex items-center gap-1">
                    <AlertCircle className="w-3 h-3" /> Open for Closing
                  </span>
                ))}
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Reconcile counter cash drawer, UPI receipts, shift expenses, and confirm daily books.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto justify-between md:justify-end">
          <div className="flex-1 md:flex-initial flex items-center justify-between sm:justify-start gap-2 bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 sm:py-1.5 min-w-0">
            <div className="flex items-center gap-2 shrink-0">
              <Calendar className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span className="text-xs font-semibold text-slate-300">Date:</span>
            </div>
            <input
              type="date"
              value={businessDate}
              onChange={(e) => handleDateChange(e.target.value)}
              className="bg-transparent text-xs font-bold text-amber-300 focus:outline-none cursor-pointer min-w-0"
            />
          </div>

          <button
            type="button"
            onClick={() => {
              fetchClosingSummary(businessDate)
              fetchClosingHistory()
            }}
            disabled={isLoading}
            className="p-2 text-slate-300 hover:text-amber-300 bg-slate-900 border border-slate-700 rounded-xl hover:bg-slate-800 transition cursor-pointer shrink-0"
            title="Refresh Closing Data"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Feedback Alerts */}
      {submitSuccess && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs flex items-center gap-2.5">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span className="font-semibold">{submitSuccess}</span>
        </div>
      )}

      {submitError && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-xs flex items-center gap-2.5">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          <span className="font-semibold">{submitError}</span>
        </div>
      )}

      {isLoading ? (
        <div className="h-64 flex flex-col items-center justify-center text-slate-400 bg-white rounded-2xl border border-slate-200">
          <Loader2 className="w-8 h-8 animate-spin text-amber-500 mb-2" />
          <p className="text-xs font-medium">Calculating {businessDate} closing figures...</p>
        </div>
      ) : loadError ? (
        <div className="bg-white rounded-2xl border border-rose-200 p-8 text-center text-rose-700 space-y-2">
          <AlertCircle className="w-8 h-8 mx-auto text-rose-500" />
          <p className="text-sm font-bold">{loadError}</p>
        </div>
      ) : (
        <>
          {/* Unspecified Payment Warning if older/untagged orders or expenses exist */}
          {((parseFloat(reportSummary.unspecified_sales) > 0) ||
            (parseFloat(live?.unspecified_expenses || 0) > 0 && !isClosed)) && (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <p className="font-bold">Unspecified Payment Mode Records Detected</p>
                <p className="text-[11px] text-amber-800">
                  Some records on {businessDate} have no Cash/UPI payment tag
                  {parseFloat(reportSummary.unspecified_sales) > 0 &&
                    ` (Unspecified Sales: ₹${formatMoney(reportSummary.unspecified_sales)})`}
                  {!isClosed &&
                    parseFloat(live?.unspecified_expenses || 0) > 0 &&
                    ` (Unspecified Expenses: ₹${formatMoney(live.unspecified_expenses)})`}
                  . In accordance with CRUNZO accounting safeguards, they are included in Total Sales/Expenses &amp; Net Profit, and are NOT assumed to be Cash or UPI.
                </p>
              </div>
            </div>
          )}

          {/* 5 Summary KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs space-y-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Delivered Sales
              </span>
              <p className="text-xl font-extrabold text-slate-900">
                ₹{formatMoney(reportSummary.total_sales)}
              </p>
              <p className="text-[10px] text-slate-500">
                {reportSummary.total_orders_delivered} Delivered Orders
              </p>
            </div>

            <div className="bg-white p-4 rounded-xl border border-amber-200 shadow-xs space-y-1">
              <div className="flex justify-between items-center">
                <span className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
                  Cash Sales
                </span>
                <Banknote className="w-3.5 h-3.5 text-amber-600" />
              </div>
              <p className="text-xl font-extrabold text-slate-900">
                ₹{formatMoney(reportSummary.cash_sales)}
              </p>
              <p className="text-[10px] text-slate-500">Received in cash drawer</p>
            </div>

            <div className="bg-white p-4 rounded-xl border border-blue-200 shadow-xs space-y-1">
              <div className="flex justify-between items-center">
                <span className="text-[11px] font-bold uppercase tracking-wider text-blue-700">
                  UPI Sales
                </span>
                <Smartphone className="w-3.5 h-3.5 text-blue-600" />
              </div>
              <p className="text-xl font-extrabold text-slate-900">
                ₹{formatMoney(reportSummary.upi_sales)}
              </p>
              <p className="text-[10px] text-slate-500">Digital / QR transfers</p>
            </div>

            <div className="bg-white p-4 rounded-xl border border-purple-200 shadow-xs space-y-1">
              <div className="flex justify-between items-center">
                <span className="text-[11px] font-bold uppercase tracking-wider text-purple-700">
                  Total Expenses
                </span>
                <Receipt className="w-3.5 h-3.5 text-purple-600" />
              </div>
              <p className="text-xl font-extrabold text-slate-900">
                ₹{formatMoney(reportSummary.total_expenses)}
              </p>
              <p className="text-[10px] text-slate-500">
                Cash Expenses: ₹{formatMoney(reportSummary.cash_expenses)}
              </p>
            </div>

            <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 shadow-xs space-y-1 text-white">
              <span className="text-[11px] font-bold uppercase tracking-wider text-amber-400">
                Expected Closing Cash
              </span>
              <p className="text-xl font-black text-amber-300">
                ₹{formatMoney(reportSummary.expected_cash_balance)}
              </p>
              <p className="text-[10px] text-slate-400">
                Opening + Cash Sales - Cash Exp.
              </p>
            </div>
          </div>

          {/* Main Grid: Left Reconciliation Form / Confirmed Badge, Right Full Daily Closing Report */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left 6 Cols: Cash & UPI Reconciliation Entry (or Locked Confirmed Notice) */}
            <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
              <div className="px-5 py-3.5 bg-slate-950 text-white flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-amber-400" />
                  <h3 className="text-xs font-bold uppercase tracking-wider">
                    {isClosed ? 'Confirmed Closing Snapshot' : 'Cash & UPI Count Entry'}
                  </h3>
                </div>
                <span className="text-[11px] font-mono text-amber-300">{businessDate}</span>
              </div>

              {isClosed ? (
                <div className="p-5 space-y-4">
                  <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 space-y-1.5">
                    <div className="flex items-center gap-2 font-bold text-sm">
                      <Lock className="w-4 h-4 text-emerald-700" />
                      Daily Closing Already Confirmed
                    </div>
                    <p className="text-xs text-emerald-800">
                      Confirmed by <strong>{record.closed_by_name}</strong> on{' '}
                      {new Date(record.confirmed_at).toLocaleString()}. Previously confirmed closings are locked to prevent accidental overwrites.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="text-[10px] font-bold uppercase text-slate-500">
                        Opening Cash
                      </span>
                      <p className="text-base font-extrabold text-slate-900 mt-0.5">
                        ₹{formatMoney(record.opening_cash)}
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="text-[10px] font-bold uppercase text-slate-500">
                        Actual Cash Counted
                      </span>
                      <p className="text-base font-extrabold text-slate-900 mt-0.5">
                        ₹{formatMoney(record.actual_cash_counted)}
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="text-[10px] font-bold uppercase text-slate-500">
                        Actual UPI Received
                      </span>
                      <p className="text-base font-extrabold text-slate-900 mt-0.5">
                        ₹{formatMoney(record.actual_upi_received)}
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="text-[10px] font-bold uppercase text-slate-500">
                        Cash Expenses Paid
                      </span>
                      <p className="text-base font-extrabold text-slate-900 mt-0.5">
                        ₹{formatMoney(record.cash_expenses)}
                      </p>
                    </div>
                  </div>

                  {record.notes && (
                    <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 text-xs text-amber-950">
                      <span className="font-bold uppercase text-[10px] block text-amber-800 mb-1">
                        Closing Notes
                      </span>
                      {record.notes}
                    </div>
                  )}
                </div>
              ) : (
                <form onSubmit={handleConfirmClosing} className="p-5 space-y-5">
                  {/* Cash Drawer Section */}
                  <div className="space-y-3">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5 border-b border-slate-100 pb-2">
                      <Banknote className="w-4 h-4 text-amber-600" />
                      1. Cash Drawer Calculation
                    </h4>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Opening Cash Balance (₹)
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          required
                          value={openingCash}
                          onChange={(e) => setOpeningCash(e.target.value)}
                          placeholder="0.00"
                          className="w-full px-3 py-2 text-sm font-semibold bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-slate-900"
                        />
                        {parseFloat(summaryData?.suggested_opening_cash || 0) > 0 && (
                          <p className="text-[10px] text-slate-500 mt-1">
                            Pre-filled from last closing: ₹{summaryData.suggested_opening_cash}
                          </p>
                        )}
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Actual Cash Counted (₹)
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          required
                          value={actualCashCounted}
                          onChange={(e) => setActualCashCounted(e.target.value)}
                          placeholder="Enter physical drawer cash"
                          className="w-full px-3 py-2 text-sm font-semibold bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-slate-900"
                        />
                      </div>
                    </div>

                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5 text-xs">
                      <div className="flex justify-between text-slate-600">
                        <span>Opening Cash:</span>
                        <span className="font-semibold">₹{numericOpeningCash.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between text-emerald-700">
                        <span>+ Cash Received from Sales:</span>
                        <span className="font-semibold">+₹{liveCashSales.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between text-rose-700">
                        <span>- Cash Expenses Paid:</span>
                        <span className="font-semibold">-₹{liveCashExpenses.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between font-bold text-slate-900 pt-1.5 border-t border-slate-200 text-sm">
                        <span>= Expected Closing Cash:</span>
                        <span>₹{previewExpectedCash.toFixed(2)}</span>
                      </div>
                      {previewCashDiff !== null && (
                        <div className="flex justify-between items-center pt-1">
                          <span className="font-semibold text-slate-700">Cash Difference:</span>
                          {renderDifferenceBadge(previewCashDiff)}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* UPI Section */}
                  <div className="space-y-3">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5 border-b border-slate-100 pb-2">
                      <Smartphone className="w-4 h-4 text-blue-600" />
                      2. UPI Reconciliation
                    </h4>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
                      <div className="p-3 rounded-xl bg-blue-50/60 border border-blue-200">
                        <span className="text-[10px] font-bold uppercase text-blue-700">
                          System UPI Sales
                        </span>
                        <p className="text-base font-extrabold text-slate-900 mt-0.5">
                          ₹{liveUpiSales.toFixed(2)}
                        </p>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Actual UPI Received (₹)
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          required
                          value={actualUpiReceived}
                          onChange={(e) => setActualUpiReceived(e.target.value)}
                          placeholder="Enter UPI bank total"
                          className="w-full px-3 py-2 text-sm font-semibold bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
                        />
                      </div>
                    </div>

                    {previewUpiDiff !== null && (
                      <div className="flex justify-between items-center px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs">
                        <span className="font-semibold text-slate-700">UPI Difference:</span>
                        {renderDifferenceBadge(previewUpiDiff)}
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Closing Notes / Remarks (Optional)
                    </label>
                    <textarea
                      rows="2"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Explain any cash drawer shortage/excess or UPI settlement delay..."
                      className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-slate-900"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full py-3 px-4 bg-slate-950 hover:bg-slate-800 text-amber-400 font-bold text-xs uppercase tracking-wider rounded-xl shadow-xs transition flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Validating &amp; Locking Closing...
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        Confirm Daily Closing ({businessDate})
                      </>
                    )}
                  </button>
                </form>
              )}
            </div>

            {/* Right 6 Cols: Complete Daily Closing Report */}
            <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden flex flex-col">
              <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-slate-800" />
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                    Daily Closing Report Summary
                  </h3>
                </div>
                <span className="text-[11px] font-semibold text-slate-500">
                  {isClosed ? 'Final Locked Report' : 'Live Preview'}
                </span>
              </div>

              <div className="p-5 flex-1 divide-y divide-slate-100 text-xs">
                <div className="py-2.5 flex justify-between items-center">
                  <span className="text-slate-600 font-medium">Total Orders Delivered</span>
                  <span className="font-extrabold text-slate-900 text-sm">
                    {reportSummary.total_orders_delivered}
                  </span>
                </div>
                <div className="py-2.5 flex justify-between items-center">
                  <span className="text-slate-600 font-medium">Total Delivered Sales</span>
                  <span className="font-extrabold text-slate-900 text-sm">
                    ₹{formatMoney(reportSummary.total_sales)}
                  </span>
                </div>
                <div className="py-2.5 flex justify-between items-center">
                  <span className="text-slate-600 font-medium">Cash Sales</span>
                  <span className="font-bold text-amber-700">
                    ₹{formatMoney(reportSummary.cash_sales)}
                  </span>
                </div>
                <div className="py-2.5 flex justify-between items-center">
                  <span className="text-slate-600 font-medium">UPI Sales</span>
                  <span className="font-bold text-blue-700">
                    ₹{formatMoney(reportSummary.upi_sales)}
                  </span>
                </div>
                <div className="py-2.5 flex justify-between items-center">
                  <span className="text-slate-600 font-medium">Total Operational Expenses</span>
                  <span className="font-bold text-purple-700">
                    ₹{formatMoney(reportSummary.total_expenses)}
                  </span>
                </div>
                <div className="py-2.5 flex justify-between items-center">
                  <span className="text-slate-600 font-medium">Expected Cash Balance</span>
                  <span className="font-bold text-slate-900">
                    ₹{formatMoney(reportSummary.expected_cash_balance)}
                  </span>
                </div>
                <div className="py-2.5 flex justify-between items-center">
                  <span className="text-slate-600 font-medium">Actual Cash Balance</span>
                  <span className="font-bold text-slate-900">
                    {reportSummary.actual_cash_balance !== null
                      ? `₹${formatMoney(reportSummary.actual_cash_balance)}`
                      : 'Pending entry'}
                  </span>
                </div>
                <div className="py-2.5 flex justify-between items-center">
                  <span className="text-slate-600 font-medium">Cash Difference</span>
                  {reportSummary.cash_difference !== null ? (
                    renderDifferenceBadge(reportSummary.cash_difference)
                  ) : (
                    <span className="text-slate-400 italic">Pending entry</span>
                  )}
                </div>
                <div className="py-2.5 flex justify-between items-center">
                  <span className="text-slate-600 font-medium">UPI Difference</span>
                  {reportSummary.upi_difference !== null ? (
                    renderDifferenceBadge(reportSummary.upi_difference)
                  ) : (
                    <span className="text-slate-400 italic">Pending entry</span>
                  )}
                </div>
                <div className="pt-3.5 mt-1 flex justify-between items-center">
                  <span className="text-sm font-bold text-slate-900">Net Profit (After COGS &amp; Expenses)</span>
                  <span
                    className={`text-lg font-black ${
                      parseFloat(reportSummary.net_profit) >= 0 ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                  >
                    ₹{formatMoney(reportSummary.net_profit)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Previous Confirmed Closing Records Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex justify-between items-center">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-slate-700" />
            <div>
              <h3 className="font-bold text-xs text-slate-800 uppercase tracking-wider">
                Previous Daily Closing Records
              </h3>
              <p className="text-[11px] text-slate-500">Click any record to inspect its full closing report</p>
            </div>
          </div>
          <span className="text-xs font-semibold text-slate-500">
            {closingHistory.length} Confirmed
          </span>
        </div>

        {isLoadingHistory ? (
          <div className="p-10 text-center text-slate-400">
            <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-amber-500" />
            <p className="text-xs">Loading previous closing records...</p>
          </div>
        ) : closingHistory.length === 0 ? (
          <div className="p-10 text-center text-slate-400">
            <Lock className="w-10 h-10 mx-auto mb-2 text-slate-300" />
            <p className="text-sm font-semibold text-slate-600">No confirmed daily closings yet</p>
            <p className="text-xs text-slate-400 mt-1">
              Complete the Cash &amp; UPI count above to lock your first day.
            </p>
          </div>
        ) : (
          <>
            {/* Mobile Cards (<md) */}
            <div className="md:hidden divide-y divide-slate-100">
              {closingHistory.map((item) => (
                <div
                  key={item.id}
                  onClick={() => handleDateChange(item.business_date)}
                  className={`p-4 space-y-2.5 cursor-pointer transition ${
                    item.business_date === businessDate ? 'bg-amber-50/70' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-bold text-sm text-slate-900">
                      {item.business_date}
                    </span>
                    <span
                      className={`text-sm font-black ${
                        parseFloat(item.net_profit) >= 0 ? 'text-emerald-700' : 'text-rose-700'
                      }`}
                    >
                      Net: ₹{item.net_profit}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="bg-slate-50 rounded-lg p-2 border border-slate-100">
                      <span className="text-[10px] text-slate-500 block">Sales ({item.total_orders_delivered} orders)</span>
                      <span className="font-bold text-slate-900">₹{item.total_sales}</span>
                    </div>
                    <div className="bg-slate-50 rounded-lg p-2 border border-slate-100">
                      <span className="text-[10px] text-slate-500 block">Expenses</span>
                      <span className="font-bold text-purple-700">₹{item.total_expenses}</span>
                    </div>
                    <div className="bg-slate-50 rounded-lg p-2 border border-slate-100">
                      <span className="text-[10px] text-slate-500 block">Cash / Diff</span>
                      <span className="font-bold text-amber-800">₹{item.cash_sales}</span>{' '}
                      <span className="text-[11px] font-bold text-slate-600">({item.cash_difference})</span>
                    </div>
                    <div className="bg-slate-50 rounded-lg p-2 border border-slate-100">
                      <span className="text-[10px] text-slate-500 block">UPI / Diff</span>
                      <span className="font-bold text-blue-700">₹{item.upi_sales}</span>{' '}
                      <span className="text-[11px] font-bold text-slate-600">({item.upi_difference})</span>
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-500">Confirmed by {item.closed_by_name}</p>
                </div>
              ))}
            </div>

            {/* Desktop Table (md+) */}
            <div className="hidden md:block overflow-x-auto w-full">
              <table className="w-full text-left text-xs text-slate-600 min-w-[850px]">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-700 uppercase font-bold text-[10px]">
                  <tr>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3 text-right">Orders</th>
                    <th className="px-4 py-3 text-right">Total Sales</th>
                    <th className="px-4 py-3 text-right">Cash Sales</th>
                    <th className="px-4 py-3 text-right">UPI Sales</th>
                    <th className="px-4 py-3 text-right">Expenses</th>
                    <th className="px-4 py-3 text-right">Cash Diff</th>
                    <th className="px-4 py-3 text-right">UPI Diff</th>
                    <th className="px-4 py-3 text-right">Net Profit</th>
                    <th className="px-4 py-3">Confirmed By</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {closingHistory.map((item) => (
                    <tr
                      key={item.id}
                      onClick={() => handleDateChange(item.business_date)}
                      className={`hover:bg-amber-50/50 transition cursor-pointer ${
                        item.business_date === businessDate ? 'bg-amber-50/70' : ''
                      }`}
                    >
                      <td className="px-4 py-3 font-mono font-bold text-slate-900">
                        {item.business_date}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold">
                        {item.total_orders_delivered}
                      </td>
                      <td className="px-4 py-3 text-right font-bold text-slate-900">
                        ₹{item.total_sales}
                      </td>
                      <td className="px-4 py-3 text-right text-amber-800 font-semibold">
                        ₹{item.cash_sales}
                      </td>
                      <td className="px-4 py-3 text-right text-blue-700 font-semibold">
                        ₹{item.upi_sales}
                      </td>
                      <td className="px-4 py-3 text-right text-purple-700">
                        ₹{item.total_expenses}
                      </td>
                      <td className="px-4 py-3 text-right font-bold">
                        <span
                          className={
                            parseFloat(item.cash_difference) < 0
                              ? 'text-rose-600'
                              : parseFloat(item.cash_difference) > 0
                              ? 'text-amber-700'
                              : 'text-emerald-700'
                          }
                        >
                          ₹{item.cash_difference}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-bold">
                        <span
                          className={
                            parseFloat(item.upi_difference) < 0
                              ? 'text-rose-600'
                              : parseFloat(item.upi_difference) > 0
                              ? 'text-amber-700'
                              : 'text-emerald-700'
                          }
                        >
                          ₹{item.upi_difference}
                        </span>
                      </td>
                      <td
                        className={`px-4 py-3 text-right font-extrabold ${
                          parseFloat(item.net_profit) >= 0 ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        ₹{item.net_profit}
                      </td>
                      <td className="px-4 py-3 text-slate-600">{item.closed_by_name}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
