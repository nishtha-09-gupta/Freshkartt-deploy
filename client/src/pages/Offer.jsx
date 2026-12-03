import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, Copy, Tag, Truck } from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import ProductCard from '../components/ProductCard';

const Offer = () => {
  const { products, productsStatus, currency, axios } = useAppContext();
  const [coupons, setCoupons] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('All Deals');
  const [sort, setSort] = useState('discount');
  const [copied, setCopied] = useState('');
  const categories = useMemo(() => ['All Deals', ...new Set(products.filter(product => product.price > product.offerPrice).map(product => product.category).filter(Boolean))], [products]);
  const deals = useMemo(() => products.filter(product => product.price > product.offerPrice && (selectedCategory === 'All Deals' || product.category === selectedCategory)).sort((a, b) => {
    if (sort === 'price-asc') return a.offerPrice - b.offerPrice;
    if (sort === 'price-desc') return b.offerPrice - a.offerPrice;
    return ((b.price - b.offerPrice) / b.price) - ((a.price - a.offerPrice) / a.price);
  }), [products, selectedCategory, sort]);

  useEffect(() => { axios.get('/api/coupon').then(({ data }) => { if (data.success) setCoupons(data.coupons); }).catch(() => setCoupons([])); }, [axios]);
  const copy = async code => {
    try { await navigator.clipboard.writeText(code); setCopied(code); window.setTimeout(() => setCopied(''), 1800); }
    catch { setCopied(''); }
  };

  return <main className="py-8 md:py-12">
    <header className="mb-8 text-center">
      <p className="mb-2 text-sm font-semibold uppercase tracking-[.16em] text-primary">Offers &amp; deals</p>
      <h1 className="text-3xl font-bold text-text-dark md:text-4xl">Fresh Deals. Fresh Savings.</h1>
      <p className="mt-3 text-gray-600">Discover amazing discounts on your everyday essentials.</p>
    </header>

    <section className="relative overflow-hidden rounded-2xl bg-[#09725C] px-6 py-8 text-white md:px-12 md:py-11">
      <div className="absolute -right-8 -top-12 h-48 w-48 rounded-full border-[24px] border-white/10" />
      <div className="relative max-w-2xl">
        <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-sm"><Tag size={15}/> Everyday value, picked fresh</span>
        <h2 className="mt-4 text-3xl font-bold md:text-4xl">Good groceries. Even better prices.</h2>
        <p className="mt-3 max-w-xl text-white/85">Save on real favourites from your FreshKartt basket, with new deals added as products go on offer.</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <a href="#popular-deals" className="inline-flex items-center gap-2 rounded-lg bg-accent px-5 py-3 font-semibold text-gray-900 hover:bg-amber-300">Shop all deals <ArrowRight size={17}/></a>
          <span className="inline-flex items-center gap-2 rounded-lg border border-white/25 px-4 py-3 text-sm"><Truck size={17}/> Free delivery on every deal</span>
        </div>
      </div>
    </section>

    <section className="mt-10" aria-labelledby="coupon-heading">
      <div className="mb-5 flex items-end justify-between gap-3"><div><p className="text-sm font-semibold uppercase tracking-wide text-primary">A little extra off</p><h2 id="coupon-heading" className="mt-1 text-2xl font-bold text-text-dark">Exclusive Coupons</h2></div><Link to="/cart" className="text-sm font-semibold text-primary hover:underline">Use at checkout</Link></div>
      {coupons.length ? <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{coupons.map(coupon => <article key={coupon._id} className="flex flex-col rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
        <div className="flex items-start justify-between gap-3"><div><span className="rounded-md bg-emerald-50 px-2.5 py-1 font-bold tracking-wider text-primary">{coupon.code}</span><h3 className="mt-3 text-lg font-bold text-text-dark">{coupon.discountType === 'percentage' ? `${coupon.discountValue}% off` : `${currency}${coupon.discountValue} off`}</h3></div><Tag className="text-primary" size={22}/></div>
        <p className="mt-2 flex-1 text-sm text-gray-600">{coupon.description}</p>
        <div className="mt-4 space-y-1 text-xs text-gray-500"><p>Minimum order: {currency}{coupon.minimumOrderValue || 0}{coupon.maximumDiscount ? ` · Up to ${currency}${coupon.maximumDiscount} off` : ''}</p><p>Valid until {new Date(coupon.expiryDate).toLocaleDateString('en-IN')} · {coupon.isFirstOrderOnly ? 'First order only' : coupon.eligibleUsers?.length ? 'Selected customers' : 'All customers'}</p></div>
        <button onClick={() => copy(coupon.code)} className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg border border-primary px-4 py-2.5 text-sm font-semibold text-primary transition hover:bg-emerald-50">{copied === coupon.code ? <><Check size={16}/> Copied</> : <><Copy size={16}/> Copy code</>}</button>
      </article>)}</div> : <p className="rounded-xl border border-dashed border-gray-300 bg-white p-6 text-center text-sm text-gray-500">Coupons will appear here when available.</p>}
    </section>

    <section id="popular-deals" className="mt-11 scroll-mt-6">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4"><div><p className="text-sm font-semibold uppercase tracking-wide text-primary">Fresh picks, lower prices</p><h2 className="mt-1 text-2xl font-bold text-text-dark">Popular Deals</h2></div><label className="text-sm text-gray-600">Sort by <select value={sort} onChange={e => setSort(e.target.value)} className="ml-2 rounded-lg border border-gray-300 bg-white px-3 py-2 text-gray-800"><option value="discount">Biggest discount</option><option value="price-asc">Price: low to high</option><option value="price-desc">Price: high to low</option></select></label></div>
      <div className="no-scrollbar mb-5 flex gap-2 overflow-x-auto pb-1">{categories.map(category => <button key={category} onClick={() => setSelectedCategory(category)} className={`shrink-0 rounded-full border px-4 py-2 text-sm font-medium ${selectedCategory === category ? 'border-primary bg-primary text-white' : 'border-gray-200 bg-white text-gray-700 hover:border-primary hover:text-primary'}`}>{category}</button>)}</div>
      {productsStatus === 'loading' ? <p className="py-10 text-center text-gray-500">Loading fresh deals…</p> : deals.length ? <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">{deals.map(product => <div key={product._id} className="relative"><span className="absolute left-2 top-2 z-[1] rounded-full bg-accent px-2 py-1 text-[11px] font-bold text-gray-900">{Math.round((product.price - product.offerPrice) / product.price * 100)}% off</span><span className={`absolute right-2 top-2 z-[1] rounded-full px-2 py-1 text-[10px] font-semibold ${product.inStock ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-100 text-gray-600'}`}>{product.inStock ? 'In stock' : 'Sold out'}</span><ProductCard product={product}/></div>)}</div> : <div className="rounded-xl border border-dashed border-gray-300 bg-gray-50 px-5 py-10 text-center text-gray-600">{productsStatus === 'error' ? 'Deals could not be loaded right now.' : 'No deals in this category right now. Check back soon.'}</div>}
    </section>
  </main>;
};

export default Offer;
