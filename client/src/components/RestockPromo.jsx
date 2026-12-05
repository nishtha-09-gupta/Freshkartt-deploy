import { Link } from 'react-router-dom';
import { ArrowRight, BellRing, CalendarClock } from 'lucide-react';

const RestockPromo = () => <section className="mt-14 flex flex-col gap-5 rounded-2xl border border-emerald-100 bg-emerald-50/70 p-5 sm:mt-16 sm:flex-row sm:items-center sm:justify-between sm:p-7">
  <div className="flex items-start gap-4">
    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white text-primary shadow-sm"><CalendarClock size={23}/></span>
    <div><p className="text-xs font-semibold uppercase tracking-[.14em] text-primary">A little help with your shopping routine</p><h2 className="mt-1 text-xl font-semibold text-text-dark sm:text-2xl">Never Run Out of Your Essentials</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-gray-600">Set reminders for your everyday groceries and get notified when it’s time to restock.</p></div>
  </div>
  <Link to="/restock-reminders" className="inline-flex w-fit shrink-0 items-center gap-2 rounded-lg bg-primary px-5 py-3 text-sm font-semibold text-white transition hover:bg-primary-light">Set a Reminder <BellRing size={16}/><ArrowRight size={15}/></Link>
</section>;

export default RestockPromo;
