import { useCallback, useEffect, useMemo, useState } from 'react';
import { BellRing, CalendarClock, Check, Clock3, PackagePlus, Pause, Pencil, Play, Plus, ShoppingCart, Trash2, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAppContext } from '../context/AppContext';
import { getProductImageUrl } from '../utils/productImage';

const intervals = [3, 7, 15, 30];
const formatDate = date => new Date(date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const frequencyText = days => `Every ${days} day${Number(days) === 1 ? '' : 's'}`;
const itemsForReminder = reminder => reminder.items?.length
  ? reminder.items.map(item => ({ product: item.productId, productId: item.productId?._id || item.productId, quantity: item.quantity }))
  : [{ product: reminder.productId, productId: reminder.productId?._id || reminder.productId, quantity: reminder.quantity }];
const itemsForNotification = notification => notification.items?.length
  ? notification.items.map(item => ({ productId: item.productId?._id || item.productId, productName: item.productName, quantity: item.quantity }))
  : [{ productId: notification.productId?._id || notification.productId, productName: notification.productName, quantity: notification.quantity }];

const RestockReminders = () => {
  const { axios, products, productsStatus, user, setShowUserLogin, addManyToCart, navigate } = useAppContext();
  const [reminders, setReminders] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [category, setCategory] = useState('upcoming');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [search, setSearch] = useState('');
  const [selectedItems, setSelectedItems] = useState([]);
  const [frequencyChoice, setFrequencyChoice] = useState('7');
  const [customFrequency, setCustomFrequency] = useState(14);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState('');

  const loadData = useCallback(async () => {
    if (!user) { setLoading(false); return; }
    setLoading(true); setError('');
    try {
      const [reminderResponse, notificationResponse] = await Promise.all([
        axios.get('/api/restock-reminders'),
        axios.get('/api/restock-reminders/notifications'),
      ]);
      if (!reminderResponse.data.success || !notificationResponse.data.success) throw new Error('Unable to load reminders right now.');
      setReminders(reminderResponse.data.reminders || []);
      setNotifications(notificationResponse.data.notifications || []);
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || 'Unable to load reminders right now.');
    } finally { setLoading(false); }
  }, [axios, user]);

  useEffect(() => { loadData(); }, [loadData]);

  const today = new Date();
  const endToday = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
  const groups = {
    upcoming: reminders.filter(reminder => reminder.isActive && reminder.nextReminderAt && new Date(reminder.nextReminderAt) >= endToday),
    due: reminders.filter(reminder => reminder.isActive && reminder.nextReminderAt && new Date(reminder.nextReminderAt) < endToday),
    paused: reminders.filter(reminder => !reminder.isActive),
  };
  const visibleReminders = groups[category] || [];
  const filteredProducts = useMemo(() => {
    const query = search.trim().toLowerCase();
    return products.filter(product => !query || `${product.name} ${product.category}`.toLowerCase().includes(query)).slice(0, 12);
  }, [products, search]);
  const selectedIds = new Set(selectedItems.map(item => item.productId));

  const openCreate = () => {
    setEditing(null); setSelectedItems([]); setFrequencyChoice('7'); setCustomFrequency(14); setSearch(''); setFormOpen(true);
  };
  const openEdit = reminder => {
    setEditing(reminder);
    setSelectedItems(itemsForReminder(reminder).map(item => ({ productId: item.productId, quantity: item.quantity, product: item.product })));
    setFrequencyChoice(intervals.includes(reminder.frequencyDays) ? String(reminder.frequencyDays) : 'custom');
    setCustomFrequency(reminder.frequencyDays); setSearch(''); setFormOpen(true);
  };

  const toggleProduct = product => {
    if (!selectedIds.has(product._id) && selectedItems.length >= 20) return toast.error('A reminder can include up to 20 products.');
    setSelectedItems(current => current.some(item => item.productId === product._id)
      ? current.filter(item => item.productId !== product._id)
      : [...current, { productId: product._id, quantity: 1, product }]);
  };

  const changeQuantity = (productId, quantity) => {
    setSelectedItems(current => current.map(item => item.productId === productId ? { ...item, quantity } : item));
  };

  const saveReminder = async event => {
    event.preventDefault();
    if (!selectedItems.length) return toast.error('Select at least one product for this reminder.');
    if (selectedItems.length > 20) return toast.error('A reminder can include up to 20 products.');
    if (selectedItems.some(item => !Number.isInteger(Number(item.quantity)) || Number(item.quantity) < 1 || Number(item.quantity) > 99)) return toast.error('Each product quantity must be between 1 and 99.');
    const frequencyDays = frequencyChoice === 'custom' ? Number(customFrequency) : Number(frequencyChoice);
    if (!Number.isInteger(frequencyDays) || frequencyDays < 1 || frequencyDays > 365) return toast.error('Set a reminder interval from 1 to 365 days.');
    setSaving(true);
    try {
      const payload = { items: selectedItems.map(item => ({ productId: item.productId, quantity: Number(item.quantity) })), frequencyDays, notificationPreference: 'inApp' };
      const { data } = editing
        ? await axios.put(`/api/restock-reminders/${editing._id}`, payload)
        : await axios.post('/api/restock-reminders', payload);
      if (!data.success) throw new Error(data.message || 'Unable to save reminder.');
      toast.success(data.message || 'Reminder saved.'); setFormOpen(false); await loadData();
    } catch (requestError) { toast.error(requestError.response?.data?.message || requestError.message || 'Unable to save reminder.'); }
    finally { setSaving(false); }
  };

  const toggleReminder = async reminder => {
    setBusyId(reminder._id);
    try {
      const { data } = await axios.patch(`/api/restock-reminders/${reminder._id}/toggle`);
      if (!data.success) throw new Error(data.message);
      toast.success(data.message); await loadData();
    } catch (requestError) { toast.error(requestError.response?.data?.message || requestError.message); }
    finally { setBusyId(''); }
  };

  const deleteReminder = async reminder => {
    const names = itemsForReminder(reminder).map(item => item.product?.name).filter(Boolean);
    const summary = names.length > 1 ? `${names.length} products` : names[0] || 'these products';
    if (!window.confirm(`Delete the restock reminder for ${summary}?`)) return;
    setBusyId(reminder._id);
    try {
      const { data } = await axios.delete(`/api/restock-reminders/${reminder._id}`);
      if (!data.success) throw new Error(data.message);
      toast.success(data.message); await loadData();
    } catch (requestError) { toast.error(requestError.response?.data?.message || requestError.message); }
    finally { setBusyId(''); }
  };

  const restockNow = items => {
    if (!items.length || items.some(item => !item.productId)) return toast.error('One or more products are no longer available.');
    if (addManyToCart(items.map(item => ({ productId: item.productId, quantity: item.quantity })))) navigate('/cart');
  };

  const dismissNotification = async notification => {
    try {
      const { data } = await axios.patch(`/api/restock-reminders/notifications/${notification._id}/read`);
      if (!data.success) throw new Error(data.message);
      setNotifications(current => current.filter(item => item._id !== notification._id));
    } catch (requestError) { toast.error(requestError.response?.data?.message || requestError.message); }
  };

  const tabs = [
    { id: 'upcoming', label: 'Upcoming', icon: CalendarClock },
    { id: 'due', label: 'Due today', icon: BellRing },
    { id: 'paused', label: 'Paused', icon: Pause },
  ];

  return <main className="py-8 md:py-12">
    <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="text-sm font-semibold uppercase tracking-[.14em] text-primary">Plan your next grocery run</p>
        <h1 className="mt-1 text-3xl font-bold text-text-dark sm:text-4xl">Restock Reminders</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-gray-600">Set a schedule for your regular groceries and get an in-app reminder when it’s time to restock.</p>
      </div>
      {user && <button onClick={openCreate} className="inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-3 text-sm font-semibold text-white transition hover:bg-primary-light"><Plus size={17}/> Create Reminder</button>}
    </header>

    {!user ? <section className="rounded-2xl border border-emerald-100 bg-emerald-50/60 px-5 py-10 text-center sm:py-14"><span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-white text-primary"><BellRing size={25}/></span><h2 className="mt-4 text-xl font-semibold text-gray-900">Keep your regulars on schedule</h2><p className="mx-auto mt-2 max-w-md text-sm leading-6 text-gray-600">Sign in to create reminders, manage your schedule, and add items straight to your cart.</p><button onClick={() => setShowUserLogin(true)} className="mt-5 rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-primary-light">Sign in to continue</button></section> : <>
      {error && <div role="alert" className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">{error}<button onClick={loadData} className="font-semibold underline">Try again</button></div>}

      {notifications.length > 0 && <section aria-labelledby="restock-alert-heading" className="mb-7 rounded-xl border border-amber-200 bg-amber-50 p-4 sm:p-5">
        <div className="mb-3 flex items-center gap-2"><BellRing size={18} className="text-amber-700"/><h2 id="restock-alert-heading" className="font-semibold text-amber-950">Restock time</h2><span className="rounded-full bg-amber-200 px-2 py-0.5 text-xs font-semibold text-amber-900">{notifications.length}</span></div>
        <div className="space-y-2">{notifications.map(notification => {
          const dueItems = itemsForNotification(notification);
          const dueNames = dueItems.map(item => item.productName).filter(Boolean);
          return <div key={notification._id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-white/80 px-3 py-3 text-sm">
            <p className="min-w-0 flex-1 text-gray-800"><strong>{dueNames.length > 1 ? `${dueNames.length} products` : dueNames[0] || notification.productName}</strong> {dueNames.length > 1 ? `(${dueNames.join(', ')}) are` : 'is'} due for restocking. Suggested quantities: {dueItems.map(item => `${item.productName || 'Product'} × ${item.quantity}`).join(', ')}.</p>
            <div className="flex items-center gap-3"><button onClick={() => restockNow(dueItems)} className="inline-flex items-center gap-1.5 font-semibold text-primary hover:underline"><ShoppingCart size={15}/> Add all to cart</button><button aria-label="Dismiss notification" onClick={() => dismissNotification(notification)} className="rounded-md p-1.5 text-gray-500 hover:bg-gray-100"><X size={16}/></button></div>
          </div>;
        })}</div>
      </section>}

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Reminder categories">{tabs.map(tab => <button key={tab.id} role="tab" aria-selected={category === tab.id} onClick={() => setCategory(tab.id)} className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition ${category === tab.id ? 'border-primary bg-primary text-white' : 'border-gray-200 bg-white text-gray-700 hover:border-primary hover:text-primary'}`}><tab.icon size={15}/>{tab.label}<span className={category === tab.id ? 'text-white/80' : 'text-gray-400'}>{groups[tab.id].length}</span></button>)}</div>
        <p className="inline-flex items-center gap-1.5 text-xs text-gray-500"><Check size={14} className="text-primary"/> In-app notifications enabled</p>
      </div>

      {loading ? <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{[0, 1, 2].map(item => <div key={item} className="h-64 animate-pulse rounded-xl border border-gray-200 bg-gray-50"/>)}</div>
        : visibleReminders.length ? <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{visibleReminders.map(reminder => {
          const reminderItems = itemsForReminder(reminder);
          return <article key={reminder._id} className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
            <div className="flex items-start justify-between gap-3 p-4 sm:p-5"><div><h2 className="font-semibold text-gray-900">{reminderItems.length === 1 ? reminderItems[0].product?.name || 'Product unavailable' : `${reminderItems.length} products`}</h2><p className="mt-1 text-sm text-gray-600">{frequencyText(reminder.frequencyDays)}</p><p className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-primary"><Clock3 size={14}/> Next: {formatDate(reminder.nextReminderAt)}</p></div><span className={`shrink-0 rounded-full px-2 py-1 text-[11px] font-medium ${reminder.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-100 text-gray-600'}`}>{reminder.isActive ? 'Active' : 'Paused'}</span></div>
            <div className="max-h-48 space-y-2 overflow-y-auto px-4 pb-4 sm:px-5">{reminderItems.map((item, index) => <div key={`${item.productId}-${index}`} className="flex items-center gap-3 rounded-lg bg-gray-50 px-2.5 py-2"><div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-md bg-white">{item.product?.image?.[0] ? <img src={getProductImageUrl(item.product.image[0])} alt={item.product.name} className="h-full w-full object-contain"/> : <PackagePlus size={20} className="text-gray-400"/>}</div><div className="min-w-0 flex-1"><p className="truncate text-sm font-medium text-gray-800">{item.product?.name || 'Product unavailable'}</p><p className="text-xs text-gray-500">{item.product?.inStock ? item.product.category : item.product ? 'Out of stock' : 'Unavailable'} · Qty {item.quantity}</p></div></div>)}</div>
            <div className="flex flex-wrap items-center gap-2 border-t border-gray-100 px-4 py-3 sm:px-5">
              <button disabled={reminderItems.some(item => !item.product?.inStock)} onClick={() => restockNow(reminderItems)} className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-white transition hover:bg-primary-light disabled:cursor-not-allowed disabled:bg-gray-300"><ShoppingCart size={14}/> Add all to cart</button>
              <button onClick={() => openEdit(reminder)} aria-label="Edit reminder" className="rounded-lg border border-gray-200 p-2 text-gray-600 hover:bg-gray-50"><Pencil size={15}/></button>
              <button disabled={busyId === reminder._id} onClick={() => toggleReminder(reminder)} aria-label={reminder.isActive ? 'Pause reminder' : 'Resume reminder'} className="rounded-lg border border-gray-200 p-2 text-gray-600 hover:bg-gray-50 disabled:opacity-50">{reminder.isActive ? <Pause size={15}/> : <Play size={15}/>}</button>
              <button disabled={busyId === reminder._id} onClick={() => deleteReminder(reminder)} aria-label="Delete reminder" className="rounded-lg border border-gray-200 p-2 text-red-600 hover:bg-red-50 disabled:opacity-50"><Trash2 size={15}/></button>
            </div>
          </article>;
        })}</div> : <section className="rounded-2xl border border-dashed border-gray-300 bg-gray-50 px-5 py-12 text-center"><span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-primary"><CalendarClock size={23}/></span><h2 className="mt-4 text-lg font-semibold text-gray-900">{category === 'paused' ? 'No paused reminders' : category === 'due' ? 'Nothing due today' : 'No restock reminders yet'}</h2><p className="mt-2 text-sm text-gray-600">{category === 'upcoming' ? 'Add products you buy regularly and choose when you’d like to be reminded.' : 'Your reminders will appear here when they match this category.'}</p>{category === 'upcoming' && <button onClick={openCreate} className="mt-5 inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-primary-light"><Plus size={16}/> Create your first reminder</button>}</section>}
    </>}

    {formOpen && <div className="fixed inset-0 z-[70] flex items-center justify-center overflow-y-auto bg-black/40 p-4" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setFormOpen(false); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="reminder-form-heading" className="my-6 max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl sm:p-6">
        <div className="flex items-start justify-between gap-3"><div><p className="text-sm font-medium text-primary">Regular grocery plan</p><h2 id="reminder-form-heading" className="mt-1 text-xl font-semibold text-gray-900">{editing ? 'Edit reminder' : 'Create a reminder'}</h2></div><button onClick={() => setFormOpen(false)} aria-label="Close reminder form" className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"><X size={19}/></button></div>
        <form onSubmit={saveReminder} className="mt-5 space-y-4">
          <div><label htmlFor="reminder-search" className="mb-1.5 block text-sm font-medium text-gray-700">Products <span className="font-normal text-gray-500">(select one or more)</span></label><input id="reminder-search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Search products by name or category" className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-primary"/>
            {productsStatus === 'loading' ? <p className="mt-2 text-sm text-gray-500">Loading products…</p> : <div className="mt-2 max-h-48 divide-y divide-gray-100 overflow-y-auto rounded-lg border border-gray-200">{filteredProducts.map(product => {
              const isSelected = selectedIds.has(product._id);
              return <button key={product._id} type="button" aria-pressed={isSelected} onClick={() => toggleProduct(product)} className={`flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-gray-50 ${isSelected ? 'bg-emerald-50' : ''}`}><div className="h-10 w-10 shrink-0 overflow-hidden rounded-md bg-white">{product.image?.[0] && <img src={getProductImageUrl(product.image[0])} alt="" className="h-full w-full object-contain"/>}</div><span className="min-w-0 flex-1 truncate text-sm font-medium text-gray-800">{product.name}</span><span className="text-xs text-gray-500">{product.category}</span><span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border ${isSelected ? 'border-primary bg-primary text-white' : 'border-gray-300 text-transparent'}`}><Check size={13}/></span></button>;
            })}{!filteredProducts.length && <p className="px-3 py-4 text-sm text-gray-500">No products match your search.</p>}</div>}
          </div>

          {selectedItems.length > 0 && <div className="space-y-2"><div className="flex items-center justify-between"><h3 className="text-sm font-semibold text-gray-800">Selected products</h3><span className="text-xs text-gray-500">{selectedItems.length} / 20</span></div><div className="max-h-44 space-y-2 overflow-y-auto">{selectedItems.map(item => {
            const product = products.find(entry => entry._id === item.productId) || item.product;
            return <div key={item.productId} className="flex items-center gap-3 rounded-lg border border-gray-200 p-2"><div className="h-10 w-10 shrink-0 overflow-hidden rounded-md bg-gray-50">{product?.image?.[0] && <img src={getProductImageUrl(product.image[0])} alt="" className="h-full w-full object-contain"/>}</div><span className="min-w-0 flex-1 truncate text-sm font-medium text-gray-800">{product?.name || 'Unavailable product'}</span><label className="flex items-center gap-1 text-xs text-gray-600">Qty<input type="number" min="1" max="99" required value={item.quantity} onChange={event => changeQuantity(item.productId, event.target.value)} className="w-16 rounded-md border border-gray-300 px-2 py-1.5 text-sm text-gray-800"/></label><button type="button" onClick={() => setSelectedItems(current => current.filter(selected => selected.productId !== item.productId))} aria-label={`Remove ${product?.name || 'product'}`} className="rounded-md p-1.5 text-gray-500 hover:bg-gray-100"><X size={16}/></button></div>;
          })}</div></div>}

          <label className="block text-sm font-medium text-gray-700">Reminder frequency<select value={frequencyChoice} onChange={event => setFrequencyChoice(event.target.value)} className="mt-1.5 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 outline-none focus:border-primary">{intervals.map(days => <option key={days} value={days}>{frequencyText(days)}</option>)}<option value="custom">Custom interval</option></select></label>
          {frequencyChoice === 'custom' && <label className="block text-sm font-medium text-gray-700">Custom interval (days)<input type="number" min="1" max="365" required value={customFrequency} onChange={event => setCustomFrequency(event.target.value)} className="mt-1.5 w-full rounded-lg border border-gray-300 px-3 py-2.5 outline-none focus:border-primary"/></label>}
          <div className="rounded-lg bg-gray-50 px-3 py-2.5 text-sm text-gray-600"><span className="font-medium text-gray-800">Notification method:</span> In-app notification</div>
          <p className="text-xs text-gray-500">All selected products share this schedule. Each product keeps its own suggested quantity. You can include up to 20 products.</p>
          <div className="flex justify-end gap-2 pt-1"><button type="button" onClick={() => setFormOpen(false)} className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50">Cancel</button><button type="submit" disabled={saving || !selectedItems.length || selectedItems.length > 20 || selectedItems.some(item => !Number.isInteger(Number(item.quantity)) || Number(item.quantity) < 1 || Number(item.quantity) > 99)} className="rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-primary-light disabled:cursor-not-allowed disabled:opacity-50">{saving ? 'Saving…' : editing ? 'Save changes' : 'Save reminder'}</button></div>
        </form>
      </section>
    </div>}
  </main>;
};

export default RestockReminders;
