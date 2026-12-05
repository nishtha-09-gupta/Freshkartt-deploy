import mongoose from 'mongoose';

const notificationItemSchema = new mongoose.Schema({
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'product', required: true },
    productName: { type: String, required: true },
    quantity: { type: Number, required: true, min: 1 },
}, { _id: false });

const restockNotificationSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'user', required: true },
    reminderId: { type: mongoose.Schema.Types.ObjectId, ref: 'restockReminder', required: true },
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'product', required: true },
    productName: { type: String, required: true },
    quantity: { type: Number, required: true, min: 1 },
    items: { type: [notificationItemSchema], default: undefined },
    dueAt: { type: Date, required: true },
    readAt: { type: Date },
}, { timestamps: true });

restockNotificationSchema.index({ reminderId: 1, dueAt: 1 }, { unique: true });
restockNotificationSchema.index({ userId: 1, readAt: 1, createdAt: -1 });

const RestockNotification = mongoose.models.restockNotification || mongoose.model('restockNotification', restockNotificationSchema);
export default RestockNotification;
