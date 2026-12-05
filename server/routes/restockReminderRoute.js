import express from 'express';
import authUser from '../middlewares/authUser.js';
import {
    createRestockReminder,
    deleteRestockReminder,
    listRestockNotifications,
    listRestockReminders,
    markRestockNotificationRead,
    toggleRestockReminder,
    updateRestockReminder,
} from '../controllers/restockReminderController.js';

const restockReminderRouter = express.Router();
restockReminderRouter.get('/notifications', authUser, listRestockNotifications);
restockReminderRouter.patch('/notifications/:id/read', authUser, markRestockNotificationRead);
restockReminderRouter.get('/', authUser, listRestockReminders);
restockReminderRouter.post('/', authUser, createRestockReminder);
restockReminderRouter.put('/:id', authUser, updateRestockReminder);
restockReminderRouter.patch('/:id/toggle', authUser, toggleRestockReminder);
restockReminderRouter.delete('/:id', authUser, deleteRestockReminder);

export default restockReminderRouter;
