import express from 'express';
import { authAdmin, getAdminProfile, registerAdmin } from '../controllers/adminController.js';
import { protectAdmin } from '../middleware/authMiddleware.js';

const router = express.Router();

router.post('/login', authAdmin);
// This route is typically hidden or protected in a real app, keeping it open to create the first admin
router.post('/register', registerAdmin);
router.get('/profile', protectAdmin, getAdminProfile);

export default router;
