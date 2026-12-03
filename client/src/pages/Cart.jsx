import { useCallback, useEffect, useMemo, useState } from "react";
import { useAppContext } from "../context/AppContext";
import { assets } from "../assets/assets";
import toast from "react-hot-toast";
import { getProductImageUrl } from "../utils/productImage";
import { useLocation } from "react-router-dom";
import { ShoppingBasket, Tag, X } from "lucide-react";

const Cart = () => {
  const location = useLocation()
  const {
    products,
    currency,
    cartItems,
    removeFromCart,
    getCartCount,
    updateCartItem,
    navigate,
    getCartAmount,
    axios,
    user,
    isDemoCatalog,
    setCartItems,
    setShowUserLogin,
  } = useAppContext();

  const [addresses, setAddresses] = useState([]);
  const [showAddress, setShowAddress] = useState(false);
  const [selectedAddress, setSelectedAddress] = useState(location.state?.newAddress || null);
  const [paymentOption, setPaymentOption] = useState("COD");
  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [couponBusy, setCouponBusy] = useState(false);
  const [couponError, setCouponError] = useState("");
  const [availableCoupons, setAvailableCoupons] = useState([]);

  const applyCoupon = useCallback(async (code = couponInput) => {
    if (!user) { setShowUserLogin(true); setCouponError("Please sign in to use coupons."); return; }
    setCouponBusy(true); setCouponError("");
    try {
      const { data } = await axios.post('/api/coupon/validate', { code, items: Object.entries(cartItems || {}).filter(([, quantity]) => quantity > 0).map(([product, quantity]) => ({ product, quantity })) });
      if (!data.success) throw new Error(data.message || 'This coupon could not be applied.');
      setAppliedCoupon(data); setCouponInput(data.coupon.code); toast.success('Coupon applied');
    } catch (error) { setAppliedCoupon(null); setCouponError(error.response?.data?.message || error.message); }
    finally { setCouponBusy(false); }
  }, [axios, cartItems, couponInput, user, setShowUserLogin]);

  useEffect(() => {
    const code = appliedCoupon?.coupon?.code;
    if (!code) return;
    let current = true;
    axios.post('/api/coupon/validate', { code, items: Object.entries(cartItems || {}).filter(([, quantity]) => quantity > 0).map(([product, quantity]) => ({ product, quantity })) })
      .then(({ data }) => { if (current && data.success) { setAppliedCoupon(data); setCouponError(''); } else if (current) { setAppliedCoupon(null); setCouponError(data.message || 'This coupon no longer applies to your cart.'); } })
      .catch(error => { if (current) { setAppliedCoupon(null); setCouponError(error.response?.data?.message || 'This coupon no longer applies to your cart.'); } });
    return () => { current = false; };
  }, [cartItems, appliedCoupon?.coupon?.code, axios]);

  useEffect(() => {
    axios.get('/api/coupon').then(({ data }) => { if (data.success) setAvailableCoupons(data.coupons || []); }).catch(() => setAvailableCoupons([]));
  }, [axios]);

  const cartArray = useMemo(() => Object.entries(cartItems || {}).flatMap(([id, quantity]) => {
    const product = products.find((item) => item._id === id);
    return product && quantity > 0 ? [{ ...product, quantity }] : [];
  }), [products, cartItems]);

  const getUserAddress = useCallback(async () => {
    try {
      const { data } = await axios.get("/api/address/get");
      if (data.success) {
        setAddresses(data.addresses);
        if (data.addresses.length > 0) setSelectedAddress((current) => current || data.addresses[0]);
      } else {
        toast.error(data.message);
      }
    } catch (error) {
      toast.error(error.message);
    }
  }, [axios]);

  const placeOrder = async () => {
    try {
      if (!user) {
        setShowUserLogin(true);
        return toast.error("Please login to place an order");
      }

      if (isDemoCatalog) return toast.error("Checkout is unavailable for the development demo catalog.");

      if (!selectedAddress) return toast.error("Please select an address");

      const orderData = {
        userId: user._id,
        items: cartArray.map((item) => ({ product: item._id, quantity: item.quantity })),
        address: selectedAddress._id,
        ...(appliedCoupon?.coupon?.code ? { couponCode: appliedCoupon.coupon.code } : {}),
      };

      if (paymentOption === "COD") {
        const { data } = await axios.post("/api/order/cod", orderData);
        if (data.success) {
          toast.success(data.message);
          setCartItems({});
          navigate("/my-orders");
        } else toast.error(data.message);
      } else {
        const { data } = await axios.post("/api/order/stripe", orderData);
        if (data.success) window.location.replace(data.url);
        else toast.error(data.message);
      }
    } catch (error) {
      toast.error(error.message);
    }
  };

  useEffect(() => {
    if (user && !isDemoCatalog) getUserAddress();
  }, [user, isDemoCatalog, getUserAddress]);

  if (!products.length || !cartItems) return null;
  const subtotal = getCartAmount();
  const couponDiscount = Math.min(appliedCoupon?.discount || 0, subtotal);
  const taxableSubtotal = Math.max(0, subtotal - couponDiscount);
  const tax = Math.floor(taxableSubtotal * 0.02);
  const total = taxableSubtotal + tax;

  return (
    <div className="mx-auto mt-10 flex max-w-7xl flex-col gap-6 px-4 pb-12 sm:mt-12 md:flex-row md:px-6">

      <div className="min-w-0 max-w-4xl flex-1 space-y-4">
        <h1 className="mb-4 text-2xl font-bold text-[var(--color-text-dark)] sm:text-3xl">
          Shopping Cart{" "}
          <span className="text-base font-medium text-primary sm:text-lg">{getCartCount()} Items</span>
        </h1>

        {cartArray.length === 0 ? (
          <section className="flex min-h-64 flex-col items-center justify-center rounded-xl border border-gray-200 bg-gray-50 px-5 py-10 text-center sm:min-h-72">
            <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-primary"><ShoppingBasket size={27} strokeWidth={1.8} /></span>
            <h2 className="text-lg font-semibold text-gray-900 sm:text-xl">Your cart is empty</h2>
            <p className="mt-2 max-w-sm text-sm leading-6 text-gray-600">Browse fresh picks and add your everyday essentials to get started.</p>
            <button onClick={() => { navigate('/products'); scrollTo(0, 0); }} className="mt-5 rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-primary-light">Browse products</button>
          </section>
        ) : cartArray.map((product, index) => (
          <div
            key={index}
            className="flex flex-col md:flex-row items-center md:items-start justify-between gap-4 p-4 rounded-lg shadow-sm bg-white border border-gray-200"
          >
            <div className="flex items-center gap-4 md:gap-6 w-full md:flex-1">
              <div
                onClick={() => {
                  navigate(`/products/${product.category.toLowerCase()}/${product._id}`);
                  scrollTo(0, 0);
                }}
                className="cursor-pointer w-24 h-24 flex items-center justify-center border border-gray-300 rounded-lg overflow-hidden"
              >
                <img
                  src={getProductImageUrl(product.image[0])}
                  alt={product.name}
                  className="max-w-full h-full object-cover transition-transform hover:scale-105"
                />
              </div>

              <div className="flex-1">
                <p className="font-semibold text-[var(--color-text-dark)]">{product.name}</p>
                <div className="text-gray-500 text-sm mt-1">
                  <p>Weight: {product.weight || "N/A"}</p>
                  <div className="flex items-center gap-2 mt-1">
                    <span>Qty:</span>
                    <select
                      value={cartItems[product._id]}
                      onChange={(e) => updateCartItem(product._id, Number(e.target.value))}
                      className="border rounded px-2 py-1 outline-none text-sm"
                    >
                      {Array(cartItems[product._id] > 9 ? cartItems[product._id] : 9)
                        .fill("")
                        .map((_, i) => (
                          <option key={i} value={i + 1}>
                            {i + 1}
                          </option>
                        ))}
                    </select>
                  </div>
                </div>
              </div>
            </div>

            <p className="text-lg font-medium text-[var(--color-text-dark)]">
              {currency}
              {product.offerPrice * product.quantity}
            </p>

            <button onClick={() => removeFromCart(product._id)} className="p-2 rounded hover:bg-red-100 transition">
              <img src={assets.remove_icon} alt="remove" className="w-6 h-6" />
            </button>
          </div>
        ))}

        {cartArray.length > 0 && <button
          onClick={() => {
            navigate("/products");
            scrollTo(0, 0);
          }}
          className="flex items-center gap-2 text-primary font-medium mt-4 hover:underline"
        >
          <img src={assets.arrow_right_icon_colored} alt="arrow" className="w-5 h-5 transition-transform group-hover:translate-x-1" />
          Continue Shopping
        </button>}
      </div>
      {cartArray.length > 0 && <div className="w-full self-start rounded-xl border border-gray-200 bg-white p-5 shadow-sm md:max-w-[360px]">
        <h2 className="text-xl font-semibold text-[var(--color-text-dark)]">Order Summary</h2>
        <hr className="border-gray-300 my-4" />
        {isDemoCatalog ? (
          <p className="rounded-md bg-amber-50 p-3 text-sm text-amber-900">
            This sample cart is local only. Delivery details and payment are not used in demo mode.
          </p>
        ) : <div className="space-y-4">
          <div>
            <p className="text-sm font-medium uppercase text-gray-700">Delivery Address</p>
            <div className="relative mt-2">
              <p className="text-gray-500">
                {selectedAddress
                  ? `${selectedAddress.street}, ${selectedAddress.city}, ${selectedAddress.state}, ${selectedAddress.country}`
                  : "No address found"}
              </p>
              <button
                onClick={() => setShowAddress(!showAddress)}
                className="absolute right-0 text-primary hover:underline"
              >
                Change
              </button>

              {showAddress && (
                <div className="absolute top-8 left-0 w-full bg-white border border-gray-300 rounded shadow-sm text-sm z-10">
                  {addresses.map((address, idx) => (
                    <p
                      key={idx}
                      onClick={() => {
                        setSelectedAddress(address);
                        setShowAddress(false);
                      }}
                      className="p-2 hover:bg-gray-100 cursor-pointer"
                    >
                      {address.street}, {address.city}, {address.state}, {address.country}
                    </p>
                  ))}
                  <p
                    onClick={() => navigate("/add-address")}
                    className="p-2 text-primary cursor-pointer text-center hover:bg-primary/10"
                  >
                    Add address
                  </p>
                </div>
              )}
            </div>
          </div>

          <div>
            <p className="text-sm font-medium uppercase text-gray-700">Payment Method</p>
            <select
              value={paymentOption}
              onChange={(e) => setPaymentOption(e.target.value)}
              className="w-full border border-gray-300 rounded px-3 py-2 mt-2 outline-none"
            >
              <option value="COD">Cash On Delivery</option>
              <option value="Online">Online Payment</option>
            </select>
          </div>
        </div>}

        <hr className="border-gray-300 mt-4" />
        <div className="mt-4 text-gray-700 space-y-2">
          <div className="rounded-lg border border-gray-200 p-3">
            <label htmlFor="coupon-code" className="mb-2 flex items-center gap-2 text-sm font-medium text-gray-800"><Tag size={16} className="text-primary"/> Apply coupon</label>
            {appliedCoupon ? <div className="flex items-center justify-between gap-3 rounded-md bg-emerald-50 px-3 py-2 text-sm"><span><strong className="text-primary">{appliedCoupon.coupon.code}</strong> applied</span><button onClick={() => { setAppliedCoupon(null); setCouponError(''); }} className="inline-flex items-center gap-1 text-gray-500 hover:text-red-600"><X size={15}/> Remove</button></div> : <div className="flex gap-2"><input id="coupon-code" value={couponInput} onChange={e => setCouponInput(e.target.value.toUpperCase())} placeholder="Enter code" className="min-w-0 flex-1 rounded-md border border-gray-300 px-3 py-2 text-sm uppercase outline-none focus:border-primary"/><button onClick={() => applyCoupon()} disabled={couponBusy || !couponInput.trim()} className="rounded-md bg-primary px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">{couponBusy ? 'Checking…' : 'Apply'}</button></div>}
            {couponError && <p role="alert" className="mt-2 text-xs text-red-600">{couponError}</p>}
            {appliedCoupon && <p className="mt-2 text-xs text-emerald-700">{appliedCoupon.coupon.description}</p>}
            {!appliedCoupon && availableCoupons.length > 0 && <div className="mt-3 space-y-2">{availableCoupons.slice(0, 3).map(coupon => <button key={coupon._id} onClick={() => { setCouponInput(coupon.code); applyCoupon(coupon.code); }} className="flex w-full items-center justify-between rounded-md bg-gray-50 px-3 py-2 text-left text-xs hover:bg-emerald-50"><span><strong className="text-primary">{coupon.code}</strong><span className="ml-2 text-gray-600">{coupon.description}</span></span><span className="font-semibold text-primary">Use</span></button>)}</div>}
          </div>
          <p className="flex justify-between">
            <span>Subtotal</span>
            <span>
              {currency}
              {getCartAmount()}
            </span>
          </p>
          {couponDiscount > 0 && <p className="flex justify-between text-emerald-700"><span>Coupon discount</span><span>−{currency}{couponDiscount.toFixed(2)}</span></p>}
          <p className="flex justify-between">
            <span>Shipping Fee</span>
            <span className="text-green-600">Free</span>
          </p>
          <p className="flex justify-between">
            <span>Tax (2%)</span>
            <span>
              {currency}{tax}
            </span>
          </p>
          <p className="flex justify-between text-lg font-semibold">
            <span>Total Amount</span>
            <span>
              {currency}
              {total}
            </span>
          </p>
        </div>

        <button
          onClick={placeOrder}
          disabled={isDemoCatalog}
          className="w-full py-3 mt-4 bg-primary text-white font-semibold rounded-lg hover:bg-primary-dull transition disabled:cursor-not-allowed disabled:bg-gray-400"
        >
          {isDemoCatalog ? "Demo checkout unavailable" : paymentOption === "COD" ? "Place Order" : "Proceed to Checkout"}
        </button>
      </div>}
    </div>
  );
};

export default Cart;
