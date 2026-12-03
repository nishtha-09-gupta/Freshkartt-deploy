import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, Copy, Tag } from 'lucide-react';
import { useAppContext } from '../context/AppContext';

const HomeCoupons = () => {
  const { axios, currency } = useAppContext();
  const [coupons, setCoupons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [copiedCode, setCopiedCode] = useState('');

  useEffect(() => {
    let active = true;
    axios.get('/api/coupon')
      .then(({ data }) => { if (active && data.success) setCoupons(data.coupons || []); })
      .catch(() => { if (active) setCoupons([]); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [axios]);

  const copyCode = async code => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      window.setTimeout(() => setCopiedCode(current => current === code ? '' : current), 1800);
    } catch {
      setCopiedCode('');
    }
  };

  return <section className="mt-14 rounded-2xl border border-emerald-100 bg-emerald-50/60 p-5 sm:mt-16 sm:p-7" aria-labelledby="home-coupons-title">
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[.14em] text-primary">Extra savings for your basket</p>
        <h2 id="home-coupons-title" className="mt-1 text-2xl font-semibold text-text-dark sm:text-3xl">Coupons &amp; offers</h2>
      </div>
      <Link to="/offer" className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold text-primary transition hover:bg-white">
        View all deals <ArrowRight size={16} aria-hidden="true" />
      </Link>
    </div>

    {loading ? <div className="grid gap-3 sm:grid-cols-2">{[0, 1].map(item => <div key={item} className="h-32 animate-pulse rounded-xl border border-emerald-100 bg-white/80" />)}</div>
      : coupons.length ? <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {coupons.slice(0, 3).map(coupon => <article key={coupon._id} className="flex min-w-0 items-center justify-between gap-3 rounded-xl border border-emerald-100 bg-white p-4 shadow-sm">
          <div className="min-w-0">
            <div className="flex items-center gap-2"><Tag size={15} className="shrink-0 text-primary" aria-hidden="true"/><span className="truncate rounded bg-emerald-50 px-2 py-1 text-xs font-bold tracking-wider text-primary">{coupon.code}</span></div>
            <p className="mt-2 text-lg font-bold leading-tight text-gray-900">{coupon.discountType === 'percentage' ? `${coupon.discountValue}% off` : `${currency}${coupon.discountValue} off`}</p>
            <p className="mt-1 line-clamp-2 text-xs leading-5 text-gray-600">{coupon.description}</p>
            <p className="mt-1 text-[11px] text-gray-500">Min. order {currency}{coupon.minimumOrderValue || 0}{coupon.maximumDiscount ? ` · Max ${currency}${coupon.maximumDiscount}` : ''}</p>
          </div>
          <button type="button" onClick={() => copyCode(coupon.code)} aria-label={`${copiedCode === coupon.code ? 'Copied' : 'Copy'} coupon ${coupon.code}`} className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-primary/20 px-3 py-2 text-xs font-semibold text-primary transition hover:bg-emerald-50">
            {copiedCode === coupon.code ? <><Check size={14} aria-hidden="true"/> Copied</> : <><Copy size={14} aria-hidden="true"/> Copy</>}
          </button>
        </article>)}
      </div> : <div className="rounded-xl border border-dashed border-emerald-200 bg-white/70 px-4 py-5 text-sm text-gray-600">
        New coupons will show up here. Browse the deals page for current product savings.
      </div>}
  </section>;
};

export default HomeCoupons;
