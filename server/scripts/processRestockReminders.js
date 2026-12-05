import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import connectDB from '../configs/db.js';
import RestockReminder from '../models/RestockReminder.js';
import RestockNotification from '../models/RestockNotification.js';

const LEASE_MS = 10 * 60 * 1000;
const MAX_PER_RUN = 500;
const addDays = (date, days) => new Date(date.getTime() + days * 24 * 60 * 60 * 1000);

const processDueReminders = async () => {
    let processed = 0;
    let failed = 0;

    while (processed + failed < MAX_PER_RUN) {
        const now = new Date();
        const token = randomUUID();
        const reminder = await RestockReminder.findOneAndUpdate(
            {
                isActive: true,
                nextReminderAt: { $lte: now },
                $or: [{ processingUntil: { $exists: false } }, { processingUntil: null }, { processingUntil: { $lt: now } }],
            },
            { $set: { processingToken: token, processingUntil: new Date(now.getTime() + LEASE_MS) } },
            { new: true, sort: { nextReminderAt: 1 } },
        ).populate('productId', 'name').populate('items.productId', 'name');

        if (!reminder) break;
        const dueItems = reminder.items?.length
            ? reminder.items.filter(item => item.productId).map(item => ({ productId: item.productId._id, productName: item.productId.name, quantity: item.quantity }))
            : reminder.productId ? [{ productId: reminder.productId._id, productName: reminder.productId.name, quantity: reminder.quantity }] : [];
        if (!dueItems.length) {
            await RestockReminder.updateOne({ _id: reminder._id, processingToken: token }, { $set: { isActive: false }, $unset: { processingToken: 1, processingUntil: 1 } });
            console.warn(`[restock] Deactivated reminder ${reminder._id}: product no longer exists.`);
            processed += 1;
            continue;
        }

        try {
            const stillClaimed = await RestockReminder.exists({ _id: reminder._id, processingToken: token, isActive: true, nextReminderAt: reminder.nextReminderAt });
            if (!stillClaimed) continue;

            const dueAt = reminder.nextReminderAt;
            await RestockNotification.updateOne(
                { reminderId: reminder._id, dueAt },
                { $setOnInsert: {
                    userId: reminder.userId,
                    reminderId: reminder._id,
                    productId: dueItems[0].productId,
                    productName: dueItems.length === 1 ? dueItems[0].productName : `${dueItems.length} products`,
                    quantity: dueItems[0].quantity,
                    items: dueItems,
                    dueAt,
                } },
                { upsert: true, runValidators: true },
            );

            const nextReminderAt = addDays(new Date(Math.max(now.getTime(), dueAt.getTime())), reminder.frequencyDays);
            const result = await RestockReminder.updateOne(
                { _id: reminder._id, processingToken: token, isActive: true, nextReminderAt: dueAt },
                { $set: { lastNotifiedAt: now, nextReminderAt }, $unset: { processingToken: 1, processingUntil: 1 } },
            );
            if (result.modifiedCount) processed += 1;
        } catch (error) {
            failed += 1;
            console.error(`[restock] Failed reminder ${reminder._id}: ${error.message}`);
            // Keep the lease until it expires so another loop/run cannot immediately retry the same failing record.
        }
    }

    console.log(`[restock] Processed ${processed} reminder(s); ${failed} failed.`);
    return { processed, failed };
};

try {
    if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is required to process restock reminders.');
    await connectDB();
    const result = await processDueReminders();
    if (result.failed) process.exitCode = 1;
} catch (error) {
    console.error(`[restock] Worker failed: ${error.message}`);
    process.exitCode = 1;
} finally {
    if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
}
