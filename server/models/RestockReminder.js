import mongoose from 'mongoose';

const reminderItemSchema = new mongoose.Schema({
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'product', required: true },
    quantity: { type: Number, required: true, min: 1, max: 99 },
}, { _id: false });

const restockReminderSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'user', required: true },
    // productId and quantity are retained as a legacy mirror for existing single-product reminders.
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'product', required: true },
    quantity: { type: Number, required: true, min: 1, max: 99 },
    items: { type: [reminderItemSchema], default: undefined },
    frequencyDays: { type: Number, required: true, min: 1, max: 365 },
    nextReminderAt: { type: Date, required: true },
    notificationPreference: { type: String, enum: ['inApp'], default: 'inApp', required: true },
    isActive: { type: Boolean, default: true },
    lastNotifiedAt: { type: Date },
    processingToken: { type: String, select: false },
    processingUntil: { type: Date, select: false },
}, { timestamps: true });

restockReminderSchema.index({ userId: 1, productId: 1 }, { unique: true });
restockReminderSchema.index({ isActive: 1, nextReminderAt: 1, processingUntil: 1 });

const RestockReminder = mongoose.models.restockReminder || mongoose.model('restockReminder', restockReminderSchema);
export default RestockReminder;
