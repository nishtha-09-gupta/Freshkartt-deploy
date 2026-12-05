import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import axios from "axios";

axios.defaults.withCredentials = true;
axios.defaults.baseURL = import.meta.env.VITE_BACKEND_URL;

if (import.meta.env.DEV && !axios.__freshKartTimingInstalled) {
    axios.interceptors.request.use((config) => {
        config.metadata = { startedAt: performance.now() };
        return config;
    });
    axios.interceptors.response.use((response) => {
        const { config, status } = response;
        const elapsed = Math.round(performance.now() - config.metadata.startedAt);
        console.debug(`[api] ${config.method?.toUpperCase()} ${config.url} ${status} ${elapsed}ms`);
        return response;
    }, (error) => {
        const { config } = error;
        if (config?.metadata?.startedAt) {
            const elapsed = Math.round(performance.now() - config.metadata.startedAt);
            console.debug(`[api] ${config.method?.toUpperCase()} ${config.url} ${error.response?.status || 'ERR'} ${elapsed}ms`);
        }
        return Promise.reject(error);
    });
    axios.__freshKartTimingInstalled = true;
}

export const AppContext = createContext();

export const AppContextProvider = ({children})=>{

    const currency = import.meta.env.VITE_CURRENCY;

    const navigate = useNavigate();
    const [user, setUser] = useState(null)
    const [isSeller, setIsSeller] = useState(false)
    const [showUserLogin, setShowUserLogin] = useState(false)
    const [products, setProducts] = useState([])
    const [productsStatus, setProductsStatus] = useState('loading')
    const [productsError, setProductsError] = useState('')

    const [cartItems, setCartItems] = useState({})
    const [searchQuery, setSearchQuery] = useState('')
    const skipCartSyncRef = useRef(false)

    const setAuthenticatedSession = useCallback((authenticatedUser) => {
        skipCartSyncRef.current = true
        setUser(authenticatedUser)
        setCartItems(authenticatedUser.cartItems || {})
    }, [setUser, setCartItems])

    // Fetch User Auth Status , User Data and Cart Items
const fetchUser = useCallback(async ()=>{
    try {
        const {data} = await axios.get('api/user/is-auth');
        if (data.success){
            setAuthenticatedSession(data.user)
        }
    } catch {
        setUser(null)
    }
}, [setAuthenticatedSession])



    //all products 
    const fetchProducts = useCallback(async ()=>{
        setProductsStatus('loading')
        setProductsError('')
        try {
            const { data } = await axios.get('/api/product/list')
            if(data?.success && Array.isArray(data.products)){
                setProducts(data.products)
                setProductsStatus('success')
            }else{
                const message = data?.message || 'The product service returned an unexpected response.'
                setProductsError(message)
                setProductsStatus('error')
                toast.error(message)
            }
        } catch (error) {
            const message = error.response?.data?.message || error.message || 'Please try again.'
            setProductsError(message)
            setProductsStatus('error')
            toast.error(message)
        }
    }, [])


const addToCart = (itemId, quantity = 1)=>{
    const product = products.find((item) => item._id === itemId)
    const amount = Number(quantity)
    const currentQuantity = Number(cartItems[itemId] || 0)
    if (!product) return toast.error('This product is no longer available.')
    if (!product.inStock) return toast.error('This product is out of stock.')
    if (!Number.isInteger(amount) || amount < 1 || currentQuantity + amount > 99) return toast.error('Choose a valid quantity up to 99 items.')
    let cartData = structuredClone(cartItems);

    cartData[itemId] = currentQuantity + amount;
    setCartItems(cartData);
    toast.success(amount === 1 ? "Added to Cart" : `${amount} added to Cart`)
    return true
}

const addManyToCart = (items = [])=>{
    const additions = new Map()
    for (const item of items) {
        const product = products.find((entry) => entry._id === item.productId)
        const amount = Number(item.quantity)
        if (!product) return toast.error('A selected product is no longer available.')
        if (!product.inStock) return toast.error(`${product.name} is out of stock.`)
        if (!Number.isInteger(amount) || amount < 1) return toast.error('A selected product has an invalid quantity.')
        additions.set(item.productId, (additions.get(item.productId) || 0) + amount)
    }
    const cartData = structuredClone(cartItems)
    for (const [itemId, amount] of additions) {
        const total = Number(cartData[itemId] || 0) + amount
        if (total > 99) return toast.error('A cart item cannot exceed 99 units.')
        cartData[itemId] = total
    }
    if (!additions.size) return toast.error('This reminder has no products to add.')
    setCartItems(cartData)
    toast.success(`${additions.size} product${additions.size === 1 ? '' : 's'} added to Cart`)
    return true
}

  //updating quantity
  const updateCartItem = (itemId, quantity)=>{
    let cartData = structuredClone(cartItems);
    cartData[itemId] = quantity;
    setCartItems(cartData)
    toast.success("Cart Updated")
  }

// Remove from Cart
const removeFromCart = (itemId)=>{
    let cartData = structuredClone(cartItems);
    if(cartData[itemId]){
        cartData[itemId] -= 1;
        if(cartData[itemId] === 0){
            delete cartData[itemId];
        }
    }
    toast.success("Removed from Cart")
    setCartItems(cartData)
}

  //  Item Count
  const getCartCount = ()=>{
    let totalCount = 0;
    for(const item in cartItems){
        totalCount += cartItems[item];
    }
    return totalCount;
  }

// Total Amount
const getCartAmount = () =>{
    let totalAmount = 0;
    for (const items in cartItems){
        let itemInfo = products.find((product)=> product._id === items);
        if(cartItems[items] > 0){
            totalAmount += itemInfo.offerPrice * cartItems[items]
        }
    }
    return Math.floor(totalAmount * 100) / 100;
}


    useEffect(()=>{
        fetchUser()
        fetchProducts()
    },[fetchUser, fetchProducts])

    // Update Database Cart Items
    useEffect(()=>{
        const updateCart = async ()=>{
            try {
                const { data } = await axios.post('/api/cart/update', {cartItems})
                if (!data.success){
                    toast.error(data.message)
                }
            } catch (error) {
                toast.error(error.message)
            }
        }

        if(user){
            if (skipCartSyncRef.current) {
                skipCartSyncRef.current = false
                return
            }
            updateCart()
        }
    },[cartItems, user])

    const value = {navigate, user, setUser, setAuthenticatedSession, setIsSeller, isSeller,
        showUserLogin, setShowUserLogin, products, productsStatus, productsError, currency, addToCart, addManyToCart, updateCartItem, removeFromCart, cartItems, searchQuery, setSearchQuery, getCartAmount, getCartCount, axios, fetchProducts, setCartItems
    }

    return <AppContext.Provider value={value}>
        {children}
    </AppContext.Provider>
}

export const useAppContext = ()=>{
    return useContext(AppContext)
}
