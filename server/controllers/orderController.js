import Order from "../models/Order.js";
import Product from "../models/Product.js";
import stripe from "stripe"
import User from "../models/User.js"
import { getCouponForOrder } from './couponController.js';
import Coupon from '../models/Coupon.js';

// COD : /api/order/cod
export const placeOrderCOD = async (req, res)=>{
    try {
        const { userId, items, address, couponCode } = req.body;
        if(!address || !Array.isArray(items) || items.length === 0){
            return res.json({success: false, message: "Invalid data"})
        }
       
        const validatedCoupon = couponCode ? await getCouponForOrder({ code: couponCode, items, userId }) : null;
        const products = await Promise.all(items.map((item) => Product.findById(item.product).select('offerPrice inStock')))
        if (products.some((product) => !product || !product.inStock)) return res.status(400).json({ success: false, message: 'A product in your cart is unavailable.' });
        let amount = products.reduce((sum, product, index) => (
            sum + product.offerPrice * items[index].quantity
        ), 0)

        const couponDiscount = validatedCoupon?.discount || 0;
        amount = Math.max(0, amount - couponDiscount);
        amount += Math.floor(amount * 0.02);
        if (validatedCoupon) {
            const reservation = await Coupon.findOneAndUpdate({ _id: validatedCoupon.coupon._id, isActive: true, $or: [{ usageLimit: null }, { $expr: { $lt: ['$usageCount', '$usageLimit'] } }] }, { $inc: { usageCount: 1 } }, { new: true });
            if (!reservation) return res.status(409).json({ success: false, message: 'This coupon has reached its usage limit.' });
        }
        try { await Order.create({
            userId,
            items,
            amount,
            coupon: validatedCoupon?.coupon.code,
            couponDiscount,
            address,
            paymentType: "COD",
        }); } catch (error) {
            if (validatedCoupon) await Coupon.updateOne({ _id: validatedCoupon.coupon._id, usageCount: { $gt: 0 } }, { $inc: { usageCount: -1 } });
            throw error;
        }

        return res.json({success: true, message: "Order Placed Successfully" })
    } catch (error) {
        return res.json({ success: false, message: error.message });
    }
}

// /api/order/stripe
export const placeOrderStripe = async (req, res)=>{
    try {
        const { userId, items, address, couponCode } = req.body;
        const {origin} = req.headers;

        if(!address || !Array.isArray(items) || items.length === 0){
            return res.json({success: false, message: "Invalid data"})
        }

        const validatedCoupon = couponCode ? await getCouponForOrder({ code: couponCode, items, userId }) : null;
        const products = await Promise.all(items.map((item) => Product.findById(item.product).select('name offerPrice inStock')))
        if (products.some((product) => !product || !product.inStock)) return res.status(400).json({ success: false, message: 'A product in your cart is unavailable.' });
        const productData = products.map((product, index) => ({
            name: product.name,
            price: product.offerPrice,
            quantity: items[index].quantity,
        }))
        let amount = productData.reduce((sum, item) => sum + item.price * item.quantity, 0)

        const couponDiscount = validatedCoupon?.discount || 0;
        amount = Math.max(0, amount - couponDiscount);
        amount += Math.floor(amount * 0.02);

        if (validatedCoupon) {
            const reservation = await Coupon.findOneAndUpdate({ _id: validatedCoupon.coupon._id, isActive: true, $or: [{ usageLimit: null }, { $expr: { $lt: ['$usageCount', '$usageLimit'] } }] }, { $inc: { usageCount: 1 } }, { new: true });
            if (!reservation) return res.status(409).json({ success: false, message: 'This coupon has reached its usage limit.' });
        }

       let order;
       try {
            order = await Order.create({ userId, items, amount, coupon: validatedCoupon?.coupon.code, couponDiscount, address, paymentType: "Online" });
       } catch (error) {
            if (validatedCoupon) await Coupon.updateOne({ _id: validatedCoupon.coupon._id, usageCount: { $gt: 0 } }, { $inc: { usageCount: -1 } });
            throw error;
       }

  
    const stripeInstance = new stripe(process.env.STRIPE_SECRET_KEY);


     const rawSubtotal = productData.reduce((sum, item) => sum + item.price * item.quantity, 0);
     let discountRemaining = couponDiscount;
     const line_items = productData.map((item, index)=>{
        const lineSubtotal = item.price * item.quantity;
        const allocatedDiscount = index === productData.length - 1 ? discountRemaining : Math.min(discountRemaining, rawSubtotal ? couponDiscount * lineSubtotal / rawSubtotal : 0);
        discountRemaining -= allocatedDiscount;
        const adjustedUnitAmount = Math.max(0, Math.round((item.price - allocatedDiscount / item.quantity) * 100));
        return {
            price_data: {
                currency: "usd",
                product_data:{
                    name: item.name,
                },
                unit_amount: Math.floor((adjustedUnitAmount / 100) * 1.02 * 100)
            },
            quantity: item.quantity,
        }
     })

     // session creation
     let session;
     try { session = await stripeInstance.checkout.sessions.create({
        line_items,
        mode: "payment",
        success_url: `${origin}/loader?next=my-orders`,
        cancel_url: `${origin}/cart`,
        metadata: {
            orderId: order._id.toString(),
            userId,
        }
     }) } catch (error) {
        if (validatedCoupon) await Coupon.updateOne({ _id: validatedCoupon.coupon._id, usageCount: { $gt: 0 } }, { $inc: { usageCount: -1 } });
        await Order.findByIdAndDelete(order._id);
        throw error;
     }

        return res.json({success: true, url: session.url });
    } catch (error) {
        return res.json({ success: false, message: error.message });
    }
}
//   /stripe
export const stripeWebhooks = async (request, response)=>{
    // Initialising Stripe Gateway 
    const stripeInstance = new stripe(process.env.STRIPE_SECRET_KEY);

    const sig = request.headers["stripe-signature"];
    let event;

    try {
        event = stripeInstance.webhooks.constructEvent(
            request.body,
            sig,
            process.env.STRIPE_WEBHOOK_SECRET
        );
    } catch (error) {
        response.status(400).send(`Webhook Error: ${error.message}`)
    }

  
    switch (event.type) {
        case "payment_intent.succeeded":{
            const paymentIntent = event.data.object;
            const paymentIntentId = paymentIntent.id;

            // Session Metadata
            const session = await stripeInstance.checkout.sessions.list({
                payment_intent: paymentIntentId,
            });

            const { orderId, userId } = session.data[0].metadata;
            
            await Order.findByIdAndUpdate(orderId, {isPaid: true})
            
            await User.findByIdAndUpdate(userId, {cartItems: {}});
            break;
        }
        case "payment_intent.payment_failed": {
            const paymentIntent = event.data.object;
            const paymentIntentId = paymentIntent.id;

            //  Session Metadata
            const session = await stripeInstance.checkout.sessions.list({
                payment_intent: paymentIntentId,
            });

            const { orderId } = session.data[0].metadata;
            const failedOrder = await Order.findByIdAndDelete(orderId).select('coupon');
            if (failedOrder?.coupon) await Coupon.updateOne({ code: failedOrder.coupon, usageCount: { $gt: 0 } }, { $inc: { usageCount: -1 } });
            break;
        }
            
    
        default:
            console.error(`Unhandled event type ${event.type}`)
            break;
    }
    response.json({received: true});
}


//  /api/order/user
export const getUserOrders = async (req, res)=>{
    try {
        const { userId } = req.body;
        const orders = await Order.find({
            userId,
            $or: [{paymentType: "COD"}, {isPaid: true}]
        }).populate("items.product address").sort({createdAt: -1});
        res.json({ success: true, orders });
    } catch (error) {
        res.json({ success: false, message: error.message });
    }
}


//  /api/order/seller
export const getAllOrders = async (req, res)=>{
    try {
        const orders = await Order.find({
            $or: [{paymentType: "COD"}, {isPaid: true}]
        }).populate("items.product address").sort({createdAt: -1});
        res.json({ success: true, orders });
    } catch (error) {
        res.json({ success: false, message: error.message });
    }
}
