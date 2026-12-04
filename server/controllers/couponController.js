import mongoose from 'mongoose';
import Coupon from '../models/Coupon.js';
import Product from '../models/Product.js';
import Order from '../models/Order.js';

const validateCoupon = async ({ code, items, userId }, includeProducts = false) => {
    if (!code || !Array.isArray(items) || !items.length) throw new Error('Enter a coupon code and add items to your cart.');
    const coupon = await Coupon.findOne({ code: String(code).trim().toUpperCase() });
    if (!coupon) throw new Error('This coupon code is not valid.');
    const now = new Date();
    if (!coupon.isActive) throw new Error('This coupon is currently inactive.');
    if (coupon.startDate > now || coupon.expiryDate < now) throw new Error('This coupon has expired or is not active yet.');
    if (coupon.usageLimit && coupon.usageCount >= coupon.usageLimit) throw new Error('This coupon has reached its usage limit.');
    if (coupon.eligibleUsers.length && !coupon.eligibleUsers.includes(userId)) throw new Error('This coupon is not available for your account.');
    const usage = await Order.countDocuments({ userId, coupon: coupon.code });
    if (usage >= coupon.perUserLimit) throw new Error('You have already used this coupon the maximum number of times.');
    const orders = await Order.countDocuments({ userId });
    if (coupon.isFirstOrderOnly && orders > 0) throw new Error('This coupon is only available on your first order.');
    const ids = items.map(item => item.product);
    if (ids.some(id => !mongoose.isValidObjectId(id)) || items.some(item => !Number.isInteger(Number(item.quantity)) || Number(item.quantity) < 1)) throw new Error('Your cart contains invalid items.');
    const products = await Product.find({ _id: { $in: ids } }).select('offerPrice category inStock').lean();
    if (products.length !== new Set(ids).size) throw new Error('A product in your cart is no longer available.');
    const productById = new Map(products.map(product => [product._id.toString(), product]));
    const eligible = items.map(item => ({ item, product: productById.get(item.product) })).filter(({ item, product }) => product?.inStock && (!coupon.excludedProducts.includes(item.product)) && (!coupon.applicableProducts.length || coupon.applicableProducts.includes(item.product)) && (!coupon.applicableCategories.length || coupon.applicableCategories.includes(product.category)));
    const subtotal = items.reduce((sum, item) => sum + productById.get(item.product).offerPrice * Number(item.quantity), 0);
    if (subtotal < coupon.minimumOrderValue) throw new Error(`Add items worth ₹${coupon.minimumOrderValue} to use this coupon.`);
    const eligibleSubtotal = eligible.reduce((sum, { item, product }) => sum + product.offerPrice * Number(item.quantity), 0);
    if (eligibleSubtotal <= 0) throw new Error('This coupon does not apply to the products in your cart.');
    let discount = coupon.discountType === 'percentage' ? eligibleSubtotal * coupon.discountValue / 100 : coupon.discountValue;
    if (coupon.maximumDiscount != null) discount = Math.min(discount, coupon.maximumDiscount);
    discount = Math.min(Math.round(discount * 100) / 100, subtotal);
    return { coupon, products, subtotal, discount, includeProducts };
};

export const listCoupons = async (req, res) => {
    try {
        const now = new Date();
        const coupons = await Coupon.find({ isActive: true, startDate: { $lte: now }, expiryDate: { $gte: now }, eligibleUsers: { $size: 0 }, $or: [{ usageLimit: null }, { $expr: { $lt: ['$usageCount', '$usageLimit'] } }] }).select('-eligibleUsers -usageCount').sort({ expiryDate: 1 }).lean();
        return res.json({ success: true, coupons });
    } catch (error) { return res.status(500).json({ success: false, message: 'Unable to load coupons.' }); }
};

export const listMyCoupons = async (req, res) => {
    try {
        const now = new Date();
        const userId = req.body.userId;
        const [orders, usedOrders, coupons] = await Promise.all([
            Order.countDocuments({ userId }),
            Order.find({ userId, coupon: { $exists: true, $ne: null } }).select('coupon').lean(),
            Coupon.find({ isActive: true, startDate: { $lte: now }, expiryDate: { $gte: now }, $or: [{ eligibleUsers: { $size: 0 } }, { eligibleUsers: userId }], $and: [{ $or: [{ usageLimit: null }, { $expr: { $lt: ['$usageCount', '$usageLimit'] } }] }] }).select('-eligibleUsers -usageCount').sort({ expiryDate: 1 }).lean(),
        ]);
        const usedCounts = new Map();
        usedOrders.forEach(({ coupon }) => usedCounts.set(coupon, (usedCounts.get(coupon) || 0) + 1));
        const eligible = coupons.filter(coupon => (usedCounts.get(coupon.code) || 0) < coupon.perUserLimit && !(coupon.isFirstOrderOnly && orders > 0));
        return res.json({ success: true, coupons: eligible });
    } catch (error) { return res.status(500).json({ success: false, message: 'Unable to load your coupons.' }); }
};

export const validateCouponCode = async (req, res) => {
    try {
        const result = await validateCoupon({ ...req.body, userId: req.body.userId });
        return res.json({ success: true, coupon: { code: result.coupon.code, description: result.coupon.description }, discount: result.discount, subtotal: result.subtotal });
    } catch (error) { return res.status(400).json({ success: false, message: error.message }); }
};

export const manageCoupons = async (req, res) => {
    try {
        if (req.method === 'GET') {
            const coupons = await Coupon.find().sort({ createdAt: -1 }).lean();
            return res.json({ success: true, coupons });
        }
        if (req.method === 'POST') {
            const coupon = await Coupon.create({ ...req.body, code: String(req.body.code || '').trim().toUpperCase() });
            return res.status(201).json({ success: true, coupon });
        }
        const updates = { ...req.body };
        if (updates.code) updates.code = String(updates.code).trim().toUpperCase();
        const coupon = await Coupon.findByIdAndUpdate(req.params.id, updates, { new: true, runValidators: true });
        if (!coupon) return res.status(404).json({ success: false, message: 'Coupon not found.' });
        return res.json({ success: true, coupon });
    } catch (error) { return res.status(400).json({ success: false, message: error.code === 11000 ? 'That coupon code already exists.' : error.message }); }
};

export const getCouponForOrder = validateCoupon;
