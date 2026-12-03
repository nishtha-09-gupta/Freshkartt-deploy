import mongoose from "mongoose";

const orderSchema = new mongoose.Schema({
    userId: {type: String, required: true, ref: 'user'},
    items: [{
        product: {type: String, required: true, ref: 'product'},
        quantity: {type: Number, required: true}
    }],
    amount: {type: Number, required: true},
    coupon: {type: String},
    couponDiscount: {type: Number, default: 0},
    address: {type: String, required: true, ref: 'address'},
    status: {type: String, default: 'Order Placed'},
    paymentType: {type: String, required: true},
    isPaid: {type: Boolean, required: true, default: false},
},{ timestamps: true })

orderSchema.index({userId: 1, createdAt: -1})
orderSchema.index({createdAt: -1})

const Order = mongoose.models.order || mongoose.model('order', orderSchema)

export default Order
