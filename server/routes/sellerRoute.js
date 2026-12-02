import express from 'express';
import { getSellerDashboard, getSellerOrders, getSellerProducts, isSellerAuth, markOrderDelivered, sellerLogin, sellerLogout } from '../controllers/sellerController.js';
import authSeller from '../middlewares/authSeller.js';

const sellerRouter = express.Router();

sellerRouter.post('/login', sellerLogin);
sellerRouter.get('/is-auth', authSeller, isSellerAuth);
sellerRouter.get('/logout', sellerLogout);
sellerRouter.get('/dashboard', authSeller, getSellerDashboard);
sellerRouter.get('/products', authSeller, getSellerProducts);
sellerRouter.get('/orders', authSeller, getSellerOrders);
sellerRouter.patch('/orders/:id/delivered', authSeller, markOrderDelivered);

export default sellerRouter;
