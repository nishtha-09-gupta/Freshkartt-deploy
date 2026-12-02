import { createElement, useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Activity, Boxes, CircleDollarSign, PackageCheck, PackageX, RefreshCw, ShoppingBag, Truck } from 'lucide-react'
import { useAppContext } from '../../context/AppContext'
import toast from 'react-hot-toast'

const money = (value, currency) => `${currency}${Number(value || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`
const dateLabel = (date, unit) => new Intl.DateTimeFormat('en-IN', unit === 'hour' ? { hour: 'numeric' } : unit === 'month' ? { month: 'short', year: '2-digit' } : { day: 'numeric', month: 'short' }).format(new Date(date))

const Card = ({ title, value, note, icon: Icon, tone = 'green' }) => (
    <article className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
        <div className="flex items-start justify-between gap-3">
            <div>
                <p className="text-sm font-medium text-gray-500">{title}</p>
                <p className="mt-2 text-2xl font-semibold text-gray-900">{value}</p>
            </div>
            <span className={`rounded-xl p-2.5 ${tone === 'yellow' ? 'bg-amber-50 text-amber-700' : tone === 'red' ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-primary'}`}>{createElement(Icon, { size: 20 })}</span>
        </div>
        {note && <p className="mt-3 text-xs text-gray-500">{note}</p>}
    </article>
)

const ChartPanel = ({ title, subtitle, children, className = '' }) => (
    <section className={`rounded-2xl border border-gray-200 bg-white p-5 shadow-sm ${className}`}>
        <h2 className="font-semibold text-gray-900">{title}</h2>
        {subtitle && <p className="mt-1 text-xs text-gray-500">{subtitle}</p>}
        <div className="mt-5">{children}</div>
    </section>
)

const Distribution = ({ rows = [], color = 'bg-primary' }) => {
    const max = Math.max(1, ...rows.map(row => row.value))
    if (!rows.length) return <p className="py-8 text-center text-sm text-gray-500">No records for this period yet.</p>
    return <div className="space-y-4">{rows.map(row => (
        <div key={row.label}>
            <div className="mb-1.5 flex justify-between gap-3 text-sm"><span className="truncate text-gray-600">{row.label}</span><span className="font-medium text-gray-900">{row.value}</span></div>
            <div className="h-2 overflow-hidden rounded-full bg-gray-100"><div className={`h-full rounded-full ${color}`} style={{ width: `${Math.max(2, row.value / max * 100)}%` }} /></div>
        </div>
    ))}</div>
}

const Overview = () => {
    const { axios, currency } = useAppContext()
    const [period, setPeriod] = useState('week')
    const [from, setFrom] = useState('')
    const [to, setTo] = useState('')
    const [dashboard, setDashboard] = useState(null)
    const [recentOrders, setRecentOrders] = useState([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')
    const [updatingOrderId, setUpdatingOrderId] = useState('')

    const load = useCallback(async () => {
        setLoading(true); setError('')
        try {
            const params = { period }
            if (period === 'custom') { params.from = from; params.to = to }
            const [dashboardResponse, ordersResponse] = await Promise.all([
                axios.get('/api/seller/dashboard', { params }),
                axios.get('/api/seller/orders', { params: { page: 1, limit: 5, sort: 'newest' } }),
            ])
            if (!dashboardResponse.data.success || !ordersResponse.data.success) throw new Error('Unable to load seller dashboard data.')
            setDashboard(dashboardResponse.data)
            setRecentOrders(ordersResponse.data.orders || [])
        } catch (requestError) {
            setError(requestError.response?.data?.message || requestError.message || 'Please try again.')
        } finally { setLoading(false) }
    }, [axios, from, period, to])

    useEffect(() => { if (period !== 'custom' || (from && to)) load() }, [period, from, to, load])

    const markDelivered = async (order) => {
        setUpdatingOrderId(order._id)
        try {
            const { data } = await axios.patch(`/api/seller/orders/${order._id}/delivered`)
            if (!data.success) throw new Error(data.message || 'Unable to update order.')
            await load()
            toast.success(data.message)
        } catch (requestError) {
            toast.error(requestError.response?.data?.message || requestError.message || 'Unable to update order.')
        } finally { setUpdatingOrderId('') }
    }

    const overview = dashboard?.overview
    const analytics = dashboard?.analytics
    const revenuePoints = analytics?.revenue || []
    const ordersPoints = analytics?.orders || []
    const maxRevenue = Math.max(1, ...revenuePoints.map(point => point.value))
    const chartPoints = revenuePoints.map((point, index) => `${revenuePoints.length < 2 ? 300 : 24 + index * 552 / (revenuePoints.length - 1)},${156 - point.value / maxRevenue * 132}`).join(' ')

    const changeNote = (label, value) => value === null ? `No previous ${label} to compare` : `${value >= 0 ? '+' : ''}${value}% vs previous period`

    if (loading && !dashboard) return <div className="space-y-6"><div className="h-10 w-56 animate-pulse rounded bg-gray-200" /><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{Array.from({ length: 7 }, (_, index) => <div key={index} className="h-28 animate-pulse rounded-2xl bg-white" />)}</div><div className="h-72 animate-pulse rounded-2xl bg-white" /></div>

    return <div className="space-y-6 pb-10">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div><p className="text-sm font-medium text-primary">FreshKart store management</p><h1 className="mt-1 text-2xl font-semibold text-gray-900">Overview</h1><p className="mt-1 text-sm text-gray-500">A live view of store inventory, orders and revenue.</p></div>
            <div className="flex flex-wrap items-center gap-2">
                <label className="sr-only" htmlFor="dashboard-period">Analytics period</label>
                <select id="dashboard-period" value={period} onChange={event => setPeriod(event.target.value)} className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm">
                    <option value="day">Last 24 hours</option><option value="week">Last 7 days</option><option value="month">Last 12 months</option><option value="custom">Custom dates</option>
                </select>
                {period === 'custom' && <><input aria-label="From date" type="date" value={from} max={to || undefined} onChange={event => setFrom(event.target.value)} className="rounded-lg border border-gray-300 bg-white px-2 py-2 text-sm" /><input aria-label="To date" type="date" value={to} min={from || undefined} onChange={event => setTo(event.target.value)} className="rounded-lg border border-gray-300 bg-white px-2 py-2 text-sm" /></>}
                <button onClick={load} title="Refresh dashboard" className="rounded-lg border border-gray-300 bg-white p-2 text-gray-600 hover:text-primary"><RefreshCw size={17} /></button>
            </div>
        </div>

        {error && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800"><span>{error}</span><button onClick={load} className="font-semibold underline">Retry</button></div>}

        {overview && <>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <Card title="Total products" value={overview.total} note={`${overview.availabilityPercent}% currently available`} icon={Boxes} />
                <Card title="Total orders" value={overview.totalOrders} note={changeNote('orders', overview.orderChange)} icon={ShoppingBag} />
                <Card title="Total revenue" value={money(overview.totalRevenue, currency)} note={`${money(overview.periodRevenue, currency)} in selected period · ${changeNote('revenue', overview.revenueChange)}`} icon={CircleDollarSign} />
                <Card title="Pending orders" value={overview.pending} note={overview.pending ? 'Orders marked Pending' : 'No order records marked Pending'} icon={Activity} tone="yellow" />
                <Card title="Delivered orders" value={overview.delivered} note={overview.delivered ? 'Orders marked Delivered' : 'No order records marked Delivered'} icon={PackageCheck} />
                <Card title="In-stock products" value={overview.inStock} note="Availability flag is on" icon={PackageCheck} />
                <Card title="Out of stock" value={overview.outOfStock} note="Availability flag is off" icon={PackageX} tone="red" />
            </div>

            <div className="grid gap-5 xl:grid-cols-3">
                <ChartPanel title="Revenue" subtitle="Recognized order revenue · excludes cancelled orders and unpaid online orders" className="xl:col-span-2">
                    {revenuePoints.length ? <><div className="mb-2 text-2xl font-semibold text-gray-900">{money(overview.periodRevenue, currency)}</div><svg viewBox="0 0 600 185" role="img" aria-label="Revenue trend chart" className="h-52 w-full overflow-visible"><line x1="24" y1="156" x2="576" y2="156" stroke="#e5e7eb" /><line x1="24" y1="90" x2="576" y2="90" stroke="#f1f5f9" /><line x1="24" y1="24" x2="576" y2="24" stroke="#f1f5f9" />{revenuePoints.length > 1 && <polygon points={`24,156 ${chartPoints} 576,156`} fill="#0DA585" fillOpacity=".09" />}<polyline points={chartPoints} fill="none" stroke="#09725C" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />{revenuePoints.map((point, index) => { const x = revenuePoints.length < 2 ? 300 : 24 + index * 552 / (revenuePoints.length - 1); const y = 156 - point.value / maxRevenue * 132; return <circle key={point.date} cx={x} cy={y} r="4" fill="#0DA585"><title>{dateLabel(point.date, dashboard.range.unit)}: {money(point.value, currency)}</title></circle> })}</svg><div className="flex justify-between text-xs text-gray-500"><span>{dateLabel(revenuePoints[0].date, dashboard.range.unit)}</span><span>{dateLabel(revenuePoints.at(-1).date, dashboard.range.unit)}</span></div></> : <p className="py-16 text-center text-sm text-gray-500">No revenue recorded for this period.</p>}
                </ChartPanel>
                <ChartPanel title="Orders over time" subtitle="All orders created in the selected period">
                    {ordersPoints.length ? <div className="space-y-3">{ordersPoints.map(point => <div key={point.date} className="flex items-center gap-3 text-xs"><span className="w-16 shrink-0 text-gray-500">{dateLabel(point.date, dashboard.range.unit)}</span><div className="h-2 flex-1 rounded bg-gray-100"><div className="h-2 rounded bg-primary-light" style={{ width: `${Math.max(2, point.value / Math.max(1, ...ordersPoints.map(item => item.value)) * 100)}%` }} /></div><span className="w-6 text-right font-medium">{point.value}</span></div>)}</div> : <p className="py-10 text-center text-sm text-gray-500">No orders in this period.</p>}
                </ChartPanel>
            </div>

            <div className="grid gap-5 lg:grid-cols-2 xl:grid-cols-4">
                <ChartPanel title="Order status"><Distribution rows={analytics.orderStatuses} /></ChartPanel>
                <ChartPanel title="Payment method"><Distribution rows={analytics.paymentMethods} color="bg-amber-400" /></ChartPanel>
                <ChartPanel title="Payment status"><Distribution rows={analytics.paymentStatuses} color="bg-teal-500" /></ChartPanel>
                <ChartPanel title="Product availability"><Distribution rows={analytics.availability} /></ChartPanel>
                <ChartPanel title="Top ordered products" subtitle="By ordered quantity in this period" className="lg:col-span-2"><Distribution rows={analytics.topProducts.map(product => ({ label: `${product.name} · ${product.category}`, value: product.quantity }))} color="bg-emerald-600" /></ChartPanel>
                <ChartPanel title="Products by category" className="lg:col-span-2"><Distribution rows={analytics.categories} color="bg-amber-400" /></ChartPanel>
            </div>

            <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 px-5 py-4"><div><h2 className="font-semibold text-gray-900">Recent orders</h2><p className="mt-1 text-xs text-gray-500">Latest customer orders</p></div><Link to="/seller/orders" className="text-sm font-semibold text-primary hover:underline">View all orders</Link></div>
                {recentOrders.length ? <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm"><thead className="bg-gray-50 text-xs uppercase text-gray-500"><tr><th className="px-5 py-3">Order</th><th className="px-5 py-3">Customer</th><th className="px-5 py-3">Products</th><th className="px-5 py-3">Amount</th><th className="px-5 py-3">Payment</th><th className="px-5 py-3">Date / status</th></tr></thead><tbody>{recentOrders.map(order => <tr key={order._id} className="border-t border-gray-100"><td className="px-5 py-4 font-medium text-gray-800">#{order._id.slice(-7).toUpperCase()}</td><td className="px-5 py-4">{[order.address?.firstName, order.address?.lastName].filter(Boolean).join(' ') || 'Customer'}</td><td className="max-w-56 px-5 py-4 text-gray-600">{order.items?.map(item => item.product?.name || 'Deleted product').join(', ') || 'No items'}</td><td className="px-5 py-4 font-medium">{money(order.amount, currency)}</td><td className="px-5 py-4">{order.paymentType === 'COD' ? 'COD' : `${order.paymentType} · ${order.isPaid ? 'Paid' : 'Unpaid'}`}</td><td className="px-5 py-4"><span>{new Date(order.createdAt).toLocaleDateString()}</span><span className="ml-2 rounded-full bg-emerald-50 px-2 py-1 text-xs text-primary">{order.status || 'Order Placed'}</span>{order.status === 'Order Placed' && (order.paymentType === 'COD' || order.isPaid) && <button disabled={updatingOrderId === order._id} onClick={() => markDelivered(order)} className="ml-2 text-xs font-semibold text-primary underline disabled:opacity-50">{updatingOrderId === order._id ? 'Updating…' : 'Mark delivered'}</button>}</td></tr>)}</tbody></table></div> : <div className="px-5 py-12 text-center text-sm text-gray-500"><Truck className="mx-auto mb-2 text-gray-400" size={22} />No orders yet. New orders will appear here.</div>}
            </section>
        </>}
    </div>
}

export default Overview
