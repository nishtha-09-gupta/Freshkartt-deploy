import express from 'express';
import authUser from '../middlewares/authUser.js';
import authSeller from '../middlewares/authSeller.js';
import { listCoupons, listMyCoupons, manageCoupons, validateCouponCode } from '../controllers/couponController.js';

const couponRouter = express.Router();
couponRouter.get('/', listCoupons);
couponRouter.get('/mine', authUser, listMyCoupons);
couponRouter.post('/validate', authUser, validateCouponCode);
couponRouter.get('/manage', authSeller, manageCoupons);
couponRouter.post('/manage', authSeller, manageCoupons);
couponRouter.put('/manage/:id', authSeller, manageCoupons);
export default couponRouter;
