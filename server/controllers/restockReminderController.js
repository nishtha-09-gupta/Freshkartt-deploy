import mongoose from 'mongoose';
import Product from '../models/Product.js';
import RestockReminder from '../models/RestockReminder.js';
import RestockNotification from '../models/RestockNotification.js';

const addDays = (date, days) => new Date(date.getTime() + days * 24 * 60 * 60 * 1000);

const validateFields = async ({ items, productId, quantity, frequencyDays, notificationPreference }) => {
    const requestedItems = Array.isArray(items) && items.length
        ? items
        : productId ? [{ productId, quantity }] : [];
    if (!requestedItems.length || requestedItems.length > 20) return { error: 'Choose between 1 and 20 products.' };
    const normalizedItems = [];
    const seenProductIds = new Set();
    for (const item of requestedItems) {
        if (!mongoose.isValidObjectId(item.productId)) return { error: 'Choose valid products for this reminder.' };
        const itemProductId = item.productId.toString();
        if (seenProductIds.has(itemProductId)) return { error: 'Each product can only appear once in a reminder.' };
        seenProductIds.add(itemProductId);
        const parsedQuantity = Number(item.quantity);
        if (!Number.isInteger(parsedQuantity) || parsedQuantity < 1 || parsedQuantity > 99) return { error: 'Each product quantity must be between 1 and 99.' };
        normalizedItems.push({ productId: itemProductId, quantity: parsedQuantity });
    }
    const parsedFrequency = Number(frequencyDays);
    if (!Number.isInteger(parsedFrequency) || parsedFrequency < 1 || parsedFrequency > 365) return { error: 'Frequency must be between 1 and 365 days.' };
    if (notificationPreference && notificationPreference !== 'inApp') return { error: 'In-app notifications are currently supported.' };
    const products = await Product.find({ _id: { $in: normalizedItems.map(item => item.productId) } }).select('_id').lean();
    if (products.length !== normalizedItems.length) return { error: 'One or more selected products could not be found.' };
    return {
        fields: {
            items: normalizedItems,
            productId: normalizedItems[0].productId,
            quantity: normalizedItems[0].quantity,
            frequencyDays: parsedFrequency,
            notificationPreference: 'inApp',
        },
    };
};

export const listRestockReminders = async (req, res) => {
    try {
        const reminders = await RestockReminder.find({ userId: req.body.userId })
            .populate('productId', 'name image category inStock offerPrice')
            .populate('items.productId', 'name image category inStock offerPrice')
            .sort({ isActive: -1, nextReminderAt: 1 })
            .lean();
        return res.json({ success: true, reminders });
    } catch (error) {
        return res.status(500).json({ success: false, message: 'Unable to load restock reminders.' });
    }
};

export const createRestockReminder = async (req, res) => {
    try {
        const { fields, error } = await validateFields(req.body);
        if (error) return res.status(400).json({ success: false, message: error });
        const selectedIds = fields.items.map(item => new mongoose.Types.ObjectId(item.productId));
        if (!Array.isArray(req.body.items)) {
            const legacyReminder = await RestockReminder.findOne({ userId: req.body.userId, productId: fields.productId });
            if (legacyReminder) {
                if (legacyReminder.items?.length > 1) return res.status(409).json({ success: false, message: 'This product belongs to a multi-product reminder. Edit that reminder instead.' });
                legacyReminder.set({ ...fields, isActive: true, nextReminderAt: addDays(new Date(), fields.frequencyDays), processingToken: undefined, processingUntil: undefined });
                await legacyReminder.save();
                await legacyReminder.populate('productId', 'name image category inStock offerPrice');
                await legacyReminder.populate('items.productId', 'name image category inStock offerPrice');
                return res.status(200).json({ success: true, message: 'Restock reminder updated.', reminder: legacyReminder });
            }
        }
        const existing = await RestockReminder.findOne({
            userId: req.body.userId,
            $or: [{ productId: { $in: selectedIds } }, { 'items.productId': { $in: selectedIds } }],
        }).select('_id').lean();
        if (existing) return res.status(409).json({ success: false, message: 'One or more products already have a reminder. Edit that reminder to add products to its schedule.' });
        const nextReminderAt = addDays(new Date(), fields.frequencyDays);
        const reminder = await RestockReminder.create({ ...fields, userId: req.body.userId, isActive: true, nextReminderAt });
        await reminder.populate('productId', 'name image category inStock offerPrice');
        await reminder.populate('items.productId', 'name image category inStock offerPrice');
        return res.status(201).json({ success: true, message: 'Restock reminder saved.', reminder });
    } catch (error) {
        if (error.code === 11000) return res.status(409).json({ success: false, message: 'A reminder already exists for that product. Edit the existing reminder instead.' });
        return res.status(400).json({ success: false, message: error.message || 'Unable to save the reminder.' });
    }
};

export const updateRestockReminder = async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: 'Invalid reminder ID.' });
        const current = await RestockReminder.findOne({ _id: req.params.id, userId: req.body.userId }).lean();
        if (!current) return res.status(404).json({ success: false, message: 'Reminder not found.' });
        const currentItems = current.items?.length
            ? current.items.map(item => ({ productId: item.productId.toString(), quantity: item.quantity }))
            : [{ productId: current.productId.toString(), quantity: current.quantity }];
        const candidate = {
            items: req.body.items ?? (req.body.productId ? [{ productId: req.body.productId, quantity: req.body.quantity ?? current.quantity }] : currentItems),
            frequencyDays: req.body.frequencyDays ?? current.frequencyDays,
            notificationPreference: req.body.notificationPreference || current.notificationPreference,
        };
        const { fields, error } = await validateFields(candidate);
        if (error) return res.status(400).json({ success: false, message: error });
        const selectedIds = fields.items.map(item => new mongoose.Types.ObjectId(item.productId));
        const conflict = await RestockReminder.findOne({
            _id: { $ne: current._id },
            userId: req.body.userId,
            $or: [{ productId: { $in: selectedIds } }, { 'items.productId': { $in: selectedIds } }],
        }).select('_id').lean();
        if (conflict) return res.status(409).json({ success: false, message: 'One or more products already belong to another reminder.' });
        const reminder = await RestockReminder.findOneAndUpdate(
            { _id: req.params.id, userId: req.body.userId },
            { $set: { ...fields, nextReminderAt: addDays(new Date(), fields.frequencyDays) }, $unset: { processingToken: 1, processingUntil: 1 } },
            { new: true, runValidators: true },
        ).populate('productId', 'name image category inStock offerPrice').populate('items.productId', 'name image category inStock offerPrice');
        return res.json({ success: true, message: 'Reminder updated.', reminder });
    } catch (error) {
        if (error.code === 11000) return res.status(409).json({ success: false, message: 'You already have a reminder for that product.' });
        return res.status(400).json({ success: false, message: error.message || 'Unable to update the reminder.' });
    }
};

export const toggleRestockReminder = async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: 'Invalid reminder ID.' });
        const current = await RestockReminder.findOne({ _id: req.params.id, userId: req.body.userId }).lean();
        if (!current) return res.status(404).json({ success: false, message: 'Reminder not found.' });
        const isActive = !current.isActive;
        const reminder = await RestockReminder.findOneAndUpdate(
            { _id: req.params.id, userId: req.body.userId, isActive: current.isActive },
            { $set: { isActive, ...(isActive ? { nextReminderAt: addDays(new Date(), current.frequencyDays) } : {}) }, $unset: { processingToken: 1, processingUntil: 1 } },
            { new: true },
        ).populate('productId', 'name image category inStock offerPrice');
        if (!reminder) return res.status(409).json({ success: false, message: 'This reminder changed. Refresh and try again.' });
        return res.json({ success: true, message: isActive ? 'Reminder resumed.' : 'Reminder paused.', reminder });
    } catch (error) {
        return res.status(500).json({ success: false, message: 'Unable to change the reminder status.' });
    }
};

export const deleteRestockReminder = async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: 'Invalid reminder ID.' });
        const reminder = await RestockReminder.findOneAndDelete({ _id: req.params.id, userId: req.body.userId });
        if (!reminder) return res.status(404).json({ success: false, message: 'Reminder not found.' });
        await RestockNotification.deleteMany({ reminderId: reminder._id, readAt: null });
        return res.json({ success: true, message: 'Reminder deleted.' });
    } catch (error) {
        return res.status(500).json({ success: false, message: 'Unable to delete the reminder.' });
    }
};

export const listRestockNotifications = async (req, res) => {
    try {
        const userId = req.body.userId;
        const [notifications, unreadCount] = await Promise.all([
            RestockNotification.find({ userId, readAt: null }).sort({ createdAt: -1 }).limit(30).lean(),
            RestockNotification.countDocuments({ userId, readAt: null }),
        ]);
        return res.json({ success: true, notifications, unreadCount });
    } catch (error) {
        return res.status(500).json({ success: false, message: 'Unable to load notifications.' });
    }
};

export const markRestockNotificationRead = async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: 'Invalid notification ID.' });
        const notification = await RestockNotification.findOneAndUpdate(
            { _id: req.params.id, userId: req.body.userId, readAt: null },
            { $set: { readAt: new Date() } },
            { new: true },
        );
        if (!notification) return res.status(404).json({ success: false, message: 'Notification not found.' });
        return res.json({ success: true, message: 'Notification dismissed.' });
    } catch (error) {
        return res.status(500).json({ success: false, message: 'Unable to dismiss the notification.' });
    }
};
