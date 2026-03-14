import express from 'express';
import { getVariantsByProduct, addVariant, updateVariant, deleteVariant } from '../controllers/variantController.js';
import { protect } from '../middleware/authMiddleware.js';
import { uploadProductImage } from '../middleware/uploadMiddleware.js';

const router = express.Router();

router.route('/')
  .post(protect, uploadProductImage.single('image'), addVariant);

router.route('/product/:productId')
  .get(getVariantsByProduct);

router.route('/:id')
  .put(protect, uploadProductImage.single('image'), updateVariant)
  .delete(protect, deleteVariant);

export default router;
