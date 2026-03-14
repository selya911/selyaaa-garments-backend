import express from 'express';
import { getDashboardStats, getInventoryReport } from '../controllers/reportController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.route('/dashboard')
  .get(protect, getDashboardStats);

router.route('/inventory')
  .get(protect, getInventoryReport);

export default router;
