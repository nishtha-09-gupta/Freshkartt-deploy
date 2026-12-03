import mongoose from 'mongoose';

const couponSchema = new mongoose.Schema({
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    description: { type: String, required: true, trim: true },
    discountType: { type: String, enum: ['percentage', 'flat'], required: true },
    discountValue: { type: Number, required: true, min: 0 },
    minimumOrderValue: { type: Number, default: 0, min: 0 },
    maximumDiscount: { type: Number, min: 0 },
    applicableProducts: [{ type: String }],
    applicableCategories: [{ type: String }],
    excludedProducts: [{ type: String }],
    startDate: { type: Date, default: Date.now },
    expiryDate: { type: Date, required: true },
    usageLimit: { type: Number, min: 1 },
    usageCount: { type: Number, default: 0, min: 0 },
    perUserLimit: { type: Number, default: 1, min: 1 },
    eligibleUsers: { type: [String], default: [] },
    isFirstOrderOnly: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
}, { timestamps: true });

const Coupon = mongoose.models.coupon || mongoose.model('coupon', couponSchema);
export default Coupon;
