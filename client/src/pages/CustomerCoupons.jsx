import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, Copy, Tag } from 'lucide-react';
import { useAppContext } from '../context/AppContext';

const CustomerCoupons = () => {
  const { axios, currency, user, setShowUserLogin } = useAppContext();
  const [coupons, setCoupons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copiedCode, setCopiedCode] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    axios.get(user ? '/api/coupon/mine' : '/api/coupon')
      .then(({ data }) => {
        if (!data.success) throw new Error(data.message || 'Unable to load coupons.');
        if (active) setCoupons(data.coupons || []);
      })
      .catch(error => { if (active) setError(error.response?.data?.message || error.message || 'Unable to load coupons.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [axios, user]);

  const copyCode = async code => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      window.setTimeout(() => setCopiedCode(current => current === code ? '' : current), 1800);
    } catch {
      setError('Could not copy the code. Please select and copy it manually.');
    }
  };

  return <main className="py-8 md:py-12">
    <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="text-sm font-semibold uppercase tracking-[.14em] text-primary">FreshKartt savings</p>
        <h1 className="mt-1 text-3xl font-bold text-text-dark sm:text-4xl">{user ? 'My Coupons' : 'Coupons'}</h1>
        <p className="mt-2 max-w-xl text-sm text-gray-600">{user ? 'Coupons currently available for your account. Apply one at checkout to save on your order.' : 'Explore current coupons and sign in to see offers available for your account.'}</p>
      </div>
      <Link to="/offer" className="inline-flex items-center gap-2 rounded-lg border border-primary/20 px-4 py-2.5 text-sm font-semibold text-primary transition hover:bg-emerald-50">Browse deals <ArrowRight size={16}/></Link>
    </header>

    {loading ? <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{[0, 1, 2].map(item => <div key={item} className="h-52 animate-pulse rounded-xl border border-gray-200 bg-gray-50" />)}</div>
      : error ? <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-800">{error}<button onClick={() => user ? setShowUserLogin(true) : window.location.reload()} className="ml-2 font-semibold underline">{user ? 'Sign in' : 'Try again'}</button></div>
        : coupons.length ? <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {coupons.map(coupon => <article key={coupon._id} className="flex min-h-52 flex-col rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
            <div className="flex items-start justify-between gap-3"><div><span className="inline-flex items-center gap-1.5 rounded-md bg-emerald-50 px-2.5 py-1 text-xs font-bold tracking-wider text-primary"><Tag size={14}/>{coupon.code}</span><h2 className="mt-3 text-xl font-bold text-gray-900">{coupon.discountType === 'percentage' ? `${coupon.discountValue}% off` : `${currency}${coupon.discountValue} off`}</h2></div><span className="rounded-full bg-gray-50 px-2.5 py-1 text-[11px] font-medium text-gray-600">{coupon.isFirstOrderOnly ? 'First order' : 'Available'}</span></div>
            <p className="mt-2 flex-1 text-sm leading-5 text-gray-600">{coupon.description}</p>
            <div className="mt-4 space-y-1 border-t border-gray-100 pt-3 text-xs text-gray-500"><p>Minimum order: {currency}{coupon.minimumOrderValue || 0}{coupon.maximumDiscount ? ` · Maximum saving: ${currency}${coupon.maximumDiscount}` : ''}</p><p>Expires {new Date(coupon.expiryDate).toLocaleDateString('en-IN')}</p></div>
            <button type="button" onClick={() => copyCode(coupon.code)} className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-primary px-4 py-2.5 text-sm font-semibold text-primary transition hover:bg-emerald-50">{copiedCode === coupon.code ? <><Check size={16}/> Copied</> : <><Copy size={16}/> Copy code</>}</button>
          </article>)}
        </div> : <section className="rounded-2xl border border-dashed border-gray-300 bg-gray-50 px-5 py-12 text-center"><span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-primary"><Tag size={22}/></span><h2 className="mt-4 text-lg font-semibold text-gray-900">No coupons available right now</h2><p className="mt-2 text-sm text-gray-600">Check back soon or browse product deals in the meantime.</p><Link to="/offer" className="mt-4 inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary-light">Explore deals <ArrowRight size={16}/></Link></section>}
  </main>;
};

export default CustomerCoupons;
