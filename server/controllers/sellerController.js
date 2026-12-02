import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import Product from '../models/Product.js';
import Order from '../models/Order.js';
import Address from '../models/Address.js';
import User from '../models/User.js';

const revenueEligible = {
    status: { $not: /cancel/i },
    $or: [{ paymentType: 'COD' }, { isPaid: true }],
};

const startOf = (date, unit) => {
    const value = new Date(date);
    if (unit === 'hour') value.setMinutes(0, 0, 0);
    if (unit === 'day') value.setHours(0, 0, 0, 0);
    if (unit === 'month') { value.setDate(1); value.setHours(0, 0, 0, 0); }
    return value;
};

const dateWindow = (period, from, to) => {
    const now = new Date();
    if (period === 'custom') {
        if (!from || !to) return null;
        const start = new Date(`${from}T00:00:00.000Z`);
        const end = new Date(`${to}T23:59:59.999Z`);
        if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start > end) return null;
        const duration = end.getTime() - start.getTime() + 1;
        return { start, end, previousStart: new Date(start.getTime() - duration), previousEnd: new Date(start.getTime() - 1), unit: duration <= 31 * 86400000 ? 'day' : 'month' };
    }
    if (period === 'day') {
        const start = new Date(now.getTime() - 24 * 60 * 60 * 1000);
        return { start, end: now, previousStart: new Date(start.getTime() - 86400000), previousEnd: start, unit: 'hour' };
    }
    if (period === 'month') {
        const start = new Date(now.getFullYear(), now.getMonth() - 11, 1);
        const previousStart = new Date(start.getFullYear(), start.getMonth() - 12, 1);
        return { start, end: now, previousStart, previousEnd: new Date(start.getTime() - 1), unit: 'month' };
    }
    const start = new Date(now.getTime() - 6 * 86400000);
    return { start: startOf(start, 'day'), end: now, previousStart: new Date(startOf(start, 'day').getTime() - 7 * 86400000), previousEnd: new Date(startOf(start, 'day').getTime() - 1), unit: 'day' };
};

const getRevenue = async (start, end) => {
    const [result] = await Order.aggregate([
        { $match: { ...revenueEligible, createdAt: { $gte: start, $lte: end } } },
        { $group: { _id: null, revenue: { $sum: '$amount' }, count: { $sum: 1 } } },
    ]);
    return { revenue: result?.revenue || 0, count: result?.count || 0 };
};

export const getSellerDashboard = async (req, res) => {
    try {
        const window = dateWindow(req.query.period, req.query.from, req.query.to);
        if (!window) return res.status(400).json({ success: false, message: 'Choose a valid start and end date.' });
        const { start, end, previousStart, previousEnd, unit } = window;
        const [productCounts, orderCounts, lifetimeRevenue, currentPeriod, previousPeriod, revenueSeries, orderSeries, statusDistribution, paymentDistribution, paymentStatus, topProducts, categoryDistribution] = await Promise.all([
            Product.aggregate([{ $group: { _id: null, total: { $sum: 1 }, inStock: { $sum: { $cond: ['$inStock', 1, 0] } }, outOfStock: { $sum: { $cond: ['$inStock', 0, 1] } } } }]),
            Order.aggregate([{ $group: { _id: null, total: { $sum: 1 }, pending: { $sum: { $cond: [{ $regexMatch: { input: { $ifNull: ['$status', ''] }, regex: '^pending$', options: 'i' } }, 1, 0] } }, delivered: { $sum: { $cond: [{ $regexMatch: { input: { $ifNull: ['$status', ''] }, regex: '^delivered$', options: 'i' } }, 1, 0] } } } }]),
            getRevenue(new Date(0), new Date('9999-12-31')),
            getRevenue(start, end),
            getRevenue(previousStart, previousEnd),
            Order.aggregate([
                { $match: { ...revenueEligible, createdAt: { $gte: start, $lte: end } } },
                { $group: { _id: { $dateTrunc: { date: '$createdAt', unit } }, revenue: { $sum: '$amount' } } },
                { $sort: { _id: 1 } },
            ]),
            Order.aggregate([
                { $match: { createdAt: { $gte: start, $lte: end } } },
                { $group: { _id: { $dateTrunc: { date: '$createdAt', unit } }, orders: { $sum: 1 } } },
                { $sort: { _id: 1 } },
            ]),
            Order.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }, { $sort: { count: -1 } }]),
            Order.aggregate([{ $group: { _id: '$paymentType', count: { $sum: 1 } } }, { $sort: { count: -1 } }]),
            Order.aggregate([{ $match: { paymentType: { $ne: 'COD' } } }, { $group: { _id: { $cond: ['$isPaid', 'Paid', 'Unpaid online'] }, count: { $sum: 1 } } }]),
            Order.aggregate([
                { $match: { ...revenueEligible, createdAt: { $gte: start, $lte: end } } },
                { $unwind: '$items' },
                { $group: { _id: '$items.product', quantity: { $sum: '$items.quantity' } } },
                { $sort: { quantity: -1 } }, { $limit: 8 },
                { $lookup: { from: 'products', let: { productId: '$_id' }, pipeline: [{ $match: { $expr: { $eq: [{ $toString: '$_id' }, '$$productId'] } } }, { $project: { name: 1, category: 1 } }], as: 'product' } },
                { $unwind: { path: '$product', preserveNullAndEmptyArrays: true } },
                { $project: { _id: 0, productId: '$_id', name: { $ifNull: ['$product.name', 'Deleted product'] }, category: { $ifNull: ['$product.category', 'Unknown'] }, quantity: 1 } },
            ]),
            Product.aggregate([{ $group: { _id: '$category', count: { $sum: 1 } } }, { $sort: { count: -1 } }]),
        ]);
        const totalProducts = productCounts[0] || { total: 0, inStock: 0, outOfStock: 0 };
        const totalOrders = orderCounts[0] || { total: 0, pending: 0, delivered: 0 };
        const change = (current, previous) => previous === 0 ? (current === 0 ? 0 : null) : Math.round(((current - previous) / previous) * 1000) / 10;
        res.json({
            success: true,
            range: { start, end, unit },
            overview: { total: totalProducts.total, inStock: totalProducts.inStock, outOfStock: totalProducts.outOfStock, totalOrders: totalOrders.total, pending: totalOrders.pending, delivered: totalOrders.delivered, totalRevenue: lifetimeRevenue.revenue, periodRevenue: currentPeriod.revenue, periodOrders: currentPeriod.count, revenueChange: change(currentPeriod.revenue, previousPeriod.revenue), orderChange: change(currentPeriod.count, previousPeriod.count), availabilityPercent: totalProducts.total ? Math.round(totalProducts.inStock / totalProducts.total * 1000) / 10 : 0 },
            analytics: { revenue: revenueSeries.map(({ _id, revenue }) => ({ date: _id, value: revenue })), orders: orderSeries.map(({ _id, orders }) => ({ date: _id, value: orders })), orderStatuses: statusDistribution.map(({ _id, count }) => ({ label: _id || 'Unknown', value: count })), paymentMethods: paymentDistribution.map(({ _id, count }) => ({ label: _id || 'Unknown', value: count })), paymentStatuses: paymentStatus.map(({ _id, count }) => ({ label: _id, value: count })), topProducts, categories: categoryDistribution.map(({ _id, count }) => ({ label: _id || 'Uncategorized', value: count })), availability: [{ label: 'In stock', value: totalProducts.inStock }, { label: 'Out of stock', value: totalProducts.outOfStock }] },
        });
    } catch (error) {
        console.error(`Seller dashboard query failed: ${error.message}`);
        res.status(500).json({ success: false, message: 'Unable to load dashboard data.' });
    }
};

export const getSellerProducts = async (req, res) => {
    try {
        const { search = '', category = '', stock = '', sort = 'newest' } = req.query;
        const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
        const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 12));
        const filter = {};
        if (search.trim()) filter.name = { $regex: search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
        if (category) filter.category = category;
        if (stock === 'in' || stock === 'out') filter.inStock = stock === 'in';
        const sortBy = sort === 'price-asc' ? { offerPrice: 1 } : sort === 'price-desc' ? { offerPrice: -1 } : sort === 'name' ? { name: 1 } : { createdAt: -1 };
        const [products, total, categories] = await Promise.all([
            Product.find(filter).sort(sortBy).skip((page - 1) * limit).limit(limit).lean(),
            Product.countDocuments(filter),
            Product.distinct('category'),
        ]);
        res.json({ success: true, products, categories: categories.filter(Boolean).sort(), pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
    } catch (error) {
        console.error(`Seller product query failed: ${error.message}`);
        res.status(500).json({ success: false, message: 'Unable to load products.' });
    }
};

export const getSellerOrders = async (req, res) => {
    try {
        const { search = '', status = '', paymentType = '', paymentStatus = '', amountRange = '', from = '', to = '', sort = 'newest' } = req.query;
        const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
        const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 10));
        const filter = {};
        if (status) filter.status = status;
        if (paymentType) filter.paymentType = paymentType;
        if (paymentStatus === 'paid') filter.isPaid = true;
        if (paymentStatus === 'unpaid') {
            filter.isPaid = false;
            if (paymentType === 'COD') filter._id = { $in: [] };
            else if (!paymentType) filter.paymentType = { $ne: 'COD' };
        }
        if (amountRange === 'LOW') filter.amount = { $lte: 500 };
        if (amountRange === 'MID') filter.amount = { $gt: 500, $lte: 2000 };
        if (amountRange === 'HIGH') filter.amount = { $gt: 2000, $lte: 5000 };
        if (amountRange === 'PREMIUM') filter.amount = { $gt: 5000 };
        const createdAt = {};
        if (from && !Number.isNaN(new Date(`${from}T00:00:00.000Z`).getTime())) createdAt.$gte = new Date(`${from}T00:00:00.000Z`);
        if (to && !Number.isNaN(new Date(`${to}T23:59:59.999Z`).getTime())) createdAt.$lte = new Date(`${to}T23:59:59.999Z`);
        if (Object.keys(createdAt).length) filter.createdAt = createdAt;
        if (search.trim()) {
            const query = search.trim().replace(/^#/, '');
            const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            const [matchingOrders, users, addresses] = await Promise.all([
                Order.aggregate([{ $match: { $expr: { $regexMatch: { input: { $toString: '$_id' }, regex: escaped, options: 'i' } } } }, { $project: { _id: 1 } }, { $limit: 100 }]),
                User.find({ name: { $regex: escaped, $options: 'i' } }).select('_id').lean(),
                Address.find({ $or: [{ firstName: { $regex: escaped, $options: 'i' } }, { lastName: { $regex: escaped, $options: 'i' } }, { email: { $regex: escaped, $options: 'i' } }] }).select('_id').lean(),
            ]);
            const matches = [];
            if (matchingOrders.length) matches.push({ _id: { $in: matchingOrders.map(({ _id }) => _id) } });
            if (users.length) matches.push({ userId: { $in: users.map(({ _id }) => _id.toString()) } });
            if (addresses.length) matches.push({ address: { $in: addresses.map(({ _id }) => _id.toString()) } });
            if (matches.length) filter.$or = matches;
            else filter._id = { $in: [] };
        }
        const sortBy = sort === 'oldest' ? { createdAt: 1 } : { createdAt: -1 };
        const [orders, total, statuses] = await Promise.all([
            Order.find(filter).populate('items.product address').sort(sortBy).skip((page - 1) * limit).limit(limit).lean(),
            Order.countDocuments(filter),
            Order.distinct('status'),
        ]);
        res.json({ success: true, orders, statuses: statuses.filter(Boolean).sort(), pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
    } catch (error) {
        console.error(`Seller order query failed: ${error.message}`);
        res.status(500).json({ success: false, message: 'Unable to load orders.' });
    }
};

export const markOrderDelivered = async (req, res) => {
    try {
        const { id } = req.params;
        if (!mongoose.isValidObjectId(id)) return res.status(400).json({ success: false, message: 'Invalid order ID.' });

        const order = await Order.findById(id).select('status paymentType isPaid').lean();
        if (!order) return res.status(404).json({ success: false, message: 'Order not found.' });
        if (order.status === 'Delivered') return res.json({ success: true, message: 'Order is already delivered.', status: order.status });
        if (order.status !== 'Order Placed') return res.status(409).json({ success: false, message: 'Only orders marked Order Placed can be marked delivered.' });
        if (order.paymentType === 'Online' && !order.isPaid) return res.status(409).json({ success: false, message: 'Online payment must be confirmed before marking the order delivered.' });

        const updated = await Order.findOneAndUpdate(
            { _id: id, status: 'Order Placed', $or: [{ paymentType: 'COD' }, { isPaid: true }] },
            { $set: { status: 'Delivered' } },
            { new: true, runValidators: true },
        ).select('status paymentType isPaid').lean();
        if (!updated) return res.status(409).json({ success: false, message: 'Order changed while updating. Refresh and try again.' });
        return res.json({ success: true, message: 'Order marked delivered.', status: updated.status });
    } catch (error) {
        console.error(`Order delivery status update failed: ${error.message}`);
        return res.status(500).json({ success: false, message: 'Unable to update order status.' });
    }
};

//  /api/seller/login

export const sellerLogin = async (req, res) =>{
    try {
        const { email, password } = req.body;

        if(password === process.env.SELLER_PASSWORD && email === process.env.SELLER_EMAIL){
            const token = jwt.sign({email}, process.env.JWT_SECRET, {expiresIn: '7d'});

            res.cookie('sellerToken', token, {
                httpOnly: true, 
                secure: process.env.NODE_ENV === 'production',
                sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'strict',
                maxAge: 7 * 24 * 60 * 60 * 1000,
            });

            return res.json({ success: true, message: "Logged In" });
        }else{
            return res.json({ success: false, message: "Invalid Credentials" });
        }
    } catch (error) {
        console.log(error.message);
        res.json({ success: false, message: error.message });
    }
}

// /api/seller/is-auth
export const isSellerAuth = async (req, res)=>{
    try {
        return res.json({success: true})
    } catch (error) {
        console.log(error.message);
        res.json({ success: false, message: error.message });
    }
}

//  /api/seller/logout

export const sellerLogout = async (req, res)=>{
    try {
        res.clearCookie('sellerToken', {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'strict',
        });
        return res.json({ success: true, message: "Logged Out" })
    } catch (error) {
        console.log(error.message);
        res.json({ success: false, message: error.message });
    }
}

