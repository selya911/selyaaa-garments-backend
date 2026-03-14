import express from 'express';
import {
  createOrder,
  createPaymentOrder,
  getOrders,
  updateOrderStatus,
  verifyPaymentAndCreateOrder,
} from '../controllers/orderController.js';
import { attachCustomerIfPresent, protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.post('/create-payment', attachCustomerIfPresent, createPaymentOrder);
router.post('/verify-payment', attachCustomerIfPresent, verifyPaymentAndCreateOrder);

router.route('/')
  .post(attachCustomerIfPresent, createOrder)
  .get(protect, getOrders);

router.route('/:id/status')
  .put(protect, updateOrderStatus);

export default router;
