import { useCallback, useEffect, useState } from 'react'
import { Filter, Search, X } from 'lucide-react'
import { useAppContext } from '../../context/AppContext'
import toast from 'react-hot-toast'

const Orders = () => {
    const { currency, axios } = useAppContext()
    const [orders, setOrders] = useState([])
    const [statuses, setStatuses] = useState([])
    const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 })
    const [filters, setFilters] = useState({ search: '', status: '', paymentType: '', paymentStatus: '', amountRange: '', from: '', to: '', sort: 'newest' })
    const [selectedOrder, setSelectedOrder] = useState(null)
    const [showFilter, setShowFilter] = useState(false)
    const [updatingOrderId, setUpdatingOrderId] = useState('')
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')

    const loadOrders = useCallback(async (page) => {
        setLoading(true); setError('')
        try {
            const { data } = await axios.get('/api/seller/orders', { params: { ...filters, page, limit: 10 } })
            if (!data.success) throw new Error(data.message || 'Unable to load orders.')
            setOrders(data.orders || []); setStatuses(data.statuses || []); setPagination(data.pagination || { page, pages: 1, total: 0 })
        } catch (requestError) {
            setError(requestError.response?.data?.message || requestError.message || 'Unable to load orders.')
        } finally { setLoading(false) }
    }, [axios, filters])

    useEffect(() => {
        const timer = setTimeout(() => loadOrders(1), filters.search ? 300 : 0)
        return () => clearTimeout(timer)
    }, [filters.search, loadOrders])

    const updateFilter = (key, value) => setFilters(current => ({ ...current, [key]: value }))
    const fullName = order => [order.address?.firstName, order.address?.lastName].filter(Boolean).join(' ') || 'Customer'
    const idLabel = order => `#${order._id.slice(-8).toUpperCase()}`
    const paymentLabel = order => order.paymentType === 'COD' ? 'COD' : `${order.paymentType} · ${order.isPaid ? 'Paid' : 'Unpaid'}`

    const markDelivered = async (order) => {
        setUpdatingOrderId(order._id)
        try {
            const { data } = await axios.patch(`/api/seller/orders/${order._id}/delivered`)
            if (!data.success) throw new Error(data.message || 'Unable to update order.')
            setOrders(current => current.map(item => item._id === order._id ? { ...item, status: data.status } : item))
            setStatuses(current => current.includes('Delivered') ? current : [...current, 'Delivered'].sort())
            setSelectedOrder(current => current?._id === order._id ? { ...current, status: data.status } : current)
            toast.success(data.message)
        } catch (requestError) {
            toast.error(requestError.response?.data?.message || requestError.message || 'Unable to update order.')
        } finally { setUpdatingOrderId('') }
    }

    return <div className="space-y-5 pb-10">
        <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-sm font-medium text-primary">Store fulfilment</p><h1 className="mt-1 text-2xl font-semibold text-gray-900">Orders</h1><p className="mt-1 text-sm text-gray-500">Search and review {pagination.total} matching orders.</p></div><div className="relative flex items-center gap-3"><span className="text-xs text-gray-500">Only paid online or COD orders can be marked delivered.</span><button type="button" aria-expanded={showFilter} onClick={() => setShowFilter(value => !value)} className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium ${filters.amountRange ? 'border-primary bg-emerald-50 text-primary' : 'border-gray-300 bg-white text-gray-700 hover:text-primary'}`}><Filter size={16} />Filter{filters.amountRange && <span className="h-2 w-2 rounded-full bg-primary" />}</button>{showFilter && <div className="absolute right-0 top-12 z-20 w-64 rounded-xl border border-gray-200 bg-white p-4 shadow-lg"><p className="mb-3 text-sm font-semibold text-gray-900">Order value</p><select value={filters.amountRange} onChange={event => { updateFilter('amountRange', event.target.value); setShowFilter(false) }} className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm"><option value="">All orders</option><option value="LOW">Low value (≤ ₹500)</option><option value="MID">Medium value (₹501–₹2,000)</option><option value="HIGH">High value (₹2,001–₹5,000)</option><option value="PREMIUM">Premium (&gt; ₹5,000)</option></select>{filters.amountRange && <button type="button" onClick={() => { updateFilter('amountRange', ''); setShowFilter(false) }} className="mt-3 text-sm font-medium text-primary">Clear order value filter</button>}</div>}</div></div>
        <div className="grid gap-3 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:grid-cols-2 xl:grid-cols-4">
            <label className="relative sm:col-span-2"><span className="sr-only">Search order ID or customer</span><Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" /><input value={filters.search} onChange={event => updateFilter('search', event.target.value)} placeholder="Search order ID or customer" className="w-full rounded-lg border border-gray-300 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-primary" /></label>
            <label><span className="sr-only">Order status</span><select value={filters.status} onChange={event => updateFilter('status', event.target.value)} className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm"><option value="">All statuses</option>{statuses.map(status => <option key={status}>{status}</option>)}</select></label>
            <label><span className="sr-only">Payment method</span><select value={filters.paymentType} onChange={event => updateFilter('paymentType', event.target.value)} className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm"><option value="">All payment methods</option><option value="COD">Cash on delivery</option><option value="Online">Online</option></select></label>
            <label><span className="sr-only">Payment status</span><select value={filters.paymentStatus} onChange={event => updateFilter('paymentStatus', event.target.value)} className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm"><option value="">All payment statuses</option><option value="paid">Paid</option><option value="unpaid">Unpaid online</option></select></label>
            <label><span className="sr-only">From date</span><input aria-label="From date" type="date" value={filters.from} onChange={event => updateFilter('from', event.target.value)} className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm" /></label>
            <label><span className="sr-only">To date</span><input aria-label="To date" type="date" value={filters.to} onChange={event => updateFilter('to', event.target.value)} className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm" /></label>
            <label><span className="sr-only">Sort by date</span><select value={filters.sort} onChange={event => updateFilter('sort', event.target.value)} className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm"><option value="newest">Newest first</option><option value="oldest">Oldest first</option></select></label>
        </div>
        {error && <div role="alert" className="flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{error}<button onClick={() => loadOrders()} className="font-semibold underline">Retry</button></div>}
        <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
            <div className="overflow-x-auto"><table className="w-full min-w-[1000px] text-left text-sm"><thead className="bg-gray-50 text-xs uppercase text-gray-500"><tr><th className="px-5 py-3">Order</th><th className="px-5 py-3">Customer</th><th className="px-5 py-3">Items</th><th className="px-5 py-3">Amount</th><th className="px-5 py-3">Payment</th><th className="px-5 py-3">Order status</th><th className="px-5 py-3">Date</th><th className="px-5 py-3">Details</th></tr></thead><tbody>
                {loading && !orders.length && Array.from({ length: 5 }, (_, index) => <tr key={index}><td colSpan="8" className="px-5 py-4"><div className="h-10 animate-pulse rounded bg-gray-100" /></td></tr>)}
                {!loading && !error && !orders.length && <tr><td colSpan="8" className="px-5 py-16 text-center text-gray-500">No orders match these filters.</td></tr>}
                {orders.map(order => <tr key={order._id} className="border-t border-gray-100"><td className="px-5 py-4 font-semibold text-gray-900" title={order._id}>{idLabel(order)}</td><td className="px-5 py-4">{fullName(order)}</td><td className="max-w-52 truncate px-5 py-4 text-gray-600">{order.items?.map(item => `${item.product?.name || 'Deleted product'} ×${item.quantity}`).join(', ') || 'No items'}</td><td className="px-5 py-4 font-semibold">{currency}{Number(order.amount || 0).toLocaleString('en-IN')}</td><td className="px-5 py-4">{paymentLabel(order)}</td><td className="px-5 py-4"><span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs text-primary">{order.status || 'Order Placed'}</span>{order.status === 'Order Placed' && (order.paymentType === 'COD' || order.isPaid) && <button disabled={updatingOrderId === order._id} onClick={() => markDelivered(order)} className="mt-2 block whitespace-nowrap text-xs font-semibold text-primary underline disabled:opacity-50">{updatingOrderId === order._id ? 'Updating…' : 'Mark delivered'}</button>}</td><td className="px-5 py-4 text-gray-600">{new Date(order.createdAt).toLocaleDateString()}</td><td className="px-5 py-4"><button onClick={() => setSelectedOrder(order)} className="font-medium text-primary hover:underline">View</button></td></tr>)}
            </tbody></table></div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 px-5 py-4 text-sm"><span className="text-gray-500">Page {pagination.page} of {Math.max(1, pagination.pages)}</span><div className="flex gap-2"><button disabled={pagination.page <= 1 || loading} onClick={() => loadOrders(pagination.page - 1)} className="rounded-lg border border-gray-300 px-3 py-1.5 disabled:opacity-40">Previous</button><button disabled={pagination.page >= pagination.pages || loading} onClick={() => loadOrders(pagination.page + 1)} className="rounded-lg border border-gray-300 px-3 py-1.5 disabled:opacity-40">Next</button></div></div>
        </div>

        {selectedOrder && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="presentation" onClick={event => { if (event.target === event.currentTarget) setSelectedOrder(null) }}><section role="dialog" aria-modal="true" aria-labelledby="order-detail-title" className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl"><div className="flex items-start justify-between gap-3"><div><p className="text-sm text-primary">Order details</p><h2 id="order-detail-title" className="mt-1 text-xl font-semibold text-gray-900">{idLabel(selectedOrder)}</h2></div><button aria-label="Close order details" onClick={() => setSelectedOrder(null)} className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"><X size={20} /></button></div><div className="mt-5 grid gap-5 sm:grid-cols-2"><div><h3 className="text-sm font-semibold text-gray-900">Customer</h3><p className="mt-2 text-sm text-gray-600">{fullName(selectedOrder)}</p><p className="text-sm text-gray-600">{selectedOrder.address?.email}</p><p className="text-sm text-gray-600">{selectedOrder.address?.phone}</p></div><div><h3 className="text-sm font-semibold text-gray-900">Delivery address</h3><p className="mt-2 text-sm text-gray-600">{selectedOrder.address?.street}</p><p className="text-sm text-gray-600">{[selectedOrder.address?.city, selectedOrder.address?.state, selectedOrder.address?.zipcode].filter(Boolean).join(', ')}</p><p className="text-sm text-gray-600">{selectedOrder.address?.country}</p></div></div><div className="mt-5"><h3 className="text-sm font-semibold text-gray-900">Items</h3><div className="mt-2 divide-y divide-gray-100 rounded-xl border border-gray-200">{selectedOrder.items?.map((item, index) => <div key={`${item.product?._id || 'removed'}-${index}`} className="flex justify-between gap-3 px-4 py-3 text-sm"><span>{item.product?.name || 'Deleted product'}</span><span className="text-gray-500">Qty {item.quantity}</span></div>)}</div></div><div className="mt-5 flex flex-wrap justify-between gap-4 rounded-xl bg-gray-50 p-4 text-sm"><span>Payment: <strong>{paymentLabel(selectedOrder)}</strong></span><span>Status: <strong>{selectedOrder.status || 'Order Placed'}</strong></span><span>Total: <strong>{currency}{Number(selectedOrder.amount || 0).toLocaleString('en-IN')}</strong></span></div><p className="mt-3 text-xs text-gray-500">Placed {new Date(selectedOrder.createdAt).toLocaleString()}</p></section></div>}
    </div>
}

export default Orders
