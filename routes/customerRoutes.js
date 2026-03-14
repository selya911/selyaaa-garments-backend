import express from 'express';
import { authCustomer, getCustomerProfile, getCustomers, registerCustomer } from '../controllers/customerController.js';
import { protectAdmin, protectCustomer } from '../middleware/authMiddleware.js';

const router = express.Router();

router.post('/login', authCustomer);
router.post('/register', registerCustomer);
router.get('/profile', protectCustomer, getCustomerProfile);
router.get('/', protectAdmin, getCustomers);

export default router;
