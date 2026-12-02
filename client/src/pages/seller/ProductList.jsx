import { useCallback, useEffect, useState } from 'react'
import { Search, SlidersHorizontal } from 'lucide-react'
import { useAppContext } from '../../context/AppContext'
import toast from 'react-hot-toast'
import { getProductImageUrl } from '../../utils/productImage'

const ProductList = () => {
    const { currency, axios, fetchProducts } = useAppContext()
    const [products, setProducts] = useState([])
    const [categories, setCategories] = useState([])
    const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 })
    const [search, setSearch] = useState('')
    const [category, setCategory] = useState('')
    const [stock, setStock] = useState('')
    const [sort, setSort] = useState('newest')
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')

    const loadProducts = useCallback(async (page) => {
        setLoading(true); setError('')
        try {
            const { data } = await axios.get('/api/seller/products', { params: { page, limit: 12, search, category, stock, sort } })
            if (!data.success) throw new Error(data.message || 'Unable to load products.')
            setProducts(data.products || []); setCategories(data.categories || []); setPagination(data.pagination || { page, pages: 1, total: 0 })
        } catch (requestError) {
            setError(requestError.response?.data?.message || requestError.message || 'Unable to load products.')
        } finally { setLoading(false) }
    }, [axios, category, search, sort, stock])

    useEffect(() => {
        const timer = setTimeout(() => loadProducts(1), search ? 300 : 0)
        return () => clearTimeout(timer)
    }, [loadProducts, search])

    const toggleStock = async (product) => {
        const nextStock = !product.inStock
        setProducts(current => current.map(item => item._id === product._id ? { ...item, inStock: nextStock } : item))
        try {
            const { data } = await axios.post('/api/product/stock', { id: product._id, inStock: nextStock })
            if (!data.success) throw new Error(data.message || 'Stock could not be updated.')
            toast.success(data.message || 'Stock updated')
            fetchProducts()
        } catch (requestError) {
            setProducts(current => current.map(item => item._id === product._id ? { ...item, inStock: product.inStock } : item))
            toast.error(requestError.response?.data?.message || requestError.message)
        }
    }

    return <div className="space-y-5 pb-8">
        <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-sm font-medium text-primary">Inventory</p><h1 className="mt-1 text-2xl font-semibold text-gray-900">Product list</h1><p className="mt-1 text-sm text-gray-500">{pagination.total} products in the store catalog</p></div><div className="flex items-center gap-2 text-sm text-gray-500"><SlidersHorizontal size={17} /> Manage availability and pricing</div></div>
        <div className="grid gap-3 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:grid-cols-2 xl:grid-cols-4">
            <label className="relative"><span className="sr-only">Search product name</span><Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" /><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search product name" className="w-full rounded-lg border border-gray-300 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-primary" /></label>
            <label><span className="sr-only">Category</span><select value={category} onChange={event => setCategory(event.target.value)} className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm"><option value="">All categories</option>{categories.map(value => <option key={value}>{value}</option>)}</select></label>
            <label><span className="sr-only">Availability</span><select value={stock} onChange={event => setStock(event.target.value)} className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm"><option value="">All availability</option><option value="in">In stock</option><option value="out">Out of stock</option></select></label>
            <label><span className="sr-only">Sort products</span><select value={sort} onChange={event => setSort(event.target.value)} className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm"><option value="newest">Newest first</option><option value="name">Name A–Z</option><option value="price-asc">Offer price: low to high</option><option value="price-desc">Offer price: high to low</option></select></label>
        </div>
        {error && <div role="alert" className="flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{error}<button onClick={() => loadProducts()} className="font-semibold underline">Retry</button></div>}
        <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
            <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-sm"><thead className="bg-gray-50 text-xs uppercase text-gray-500"><tr><th className="px-5 py-3">Product</th><th className="px-5 py-3">Category</th><th className="px-5 py-3">Original price</th><th className="px-5 py-3">Offer price</th><th className="px-5 py-3">Availability</th></tr></thead><tbody>
                {loading && !products.length && Array.from({ length: 5 }, (_, index) => <tr key={index}><td colSpan="5" className="px-5 py-4"><div className="h-10 animate-pulse rounded bg-gray-100" /></td></tr>)}
                {!loading && !error && !products.length && <tr><td colSpan="5" className="px-5 py-16 text-center text-gray-500">No products match these filters.</td></tr>}
                {products.map(product => <tr key={product._id} className="border-t border-gray-100 hover:bg-gray-50/70"><td className="px-5 py-3"><div className="flex items-center gap-3"><img src={getProductImageUrl(product.image?.[0])} alt={product.name} loading="lazy" className="h-12 w-12 rounded-lg border border-gray-200 object-cover" /><span className="font-medium text-gray-900">{product.name}</span></div></td><td className="px-5 py-3 text-gray-600">{product.category}</td><td className="px-5 py-3 text-gray-500 line-through">{currency}{Number(product.price).toLocaleString('en-IN')}</td><td className="px-5 py-3 font-semibold text-gray-900">{currency}{Number(product.offerPrice).toLocaleString('en-IN')}</td><td className="px-5 py-3"><label className="flex w-fit cursor-pointer items-center gap-3"><input type="checkbox" checked={Boolean(product.inStock)} onChange={() => toggleStock(product)} className="h-4 w-4 accent-[#09725C]" /><span className={`rounded-full px-2.5 py-1 text-xs font-medium ${product.inStock ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>{product.inStock ? 'In stock' : 'Out of stock'}</span><span className="sr-only">Toggle stock for {product.name}</span></label></td></tr>)}
            </tbody></table></div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 px-5 py-4 text-sm"><span className="text-gray-500">Page {pagination.page} of {Math.max(1, pagination.pages)}</span><div className="flex gap-2"><button disabled={pagination.page <= 1 || loading} onClick={() => loadProducts(pagination.page - 1)} className="rounded-lg border border-gray-300 px-3 py-1.5 disabled:opacity-40">Previous</button><button disabled={pagination.page >= pagination.pages || loading} onClick={() => loadProducts(pagination.page + 1)} className="rounded-lg border border-gray-300 px-3 py-1.5 disabled:opacity-40">Next</button></div></div>
        </div>
    </div>
}

export default ProductList
