import express from 'express';
import { getProducts, getProductById, createProduct, updateProduct, deleteProduct } from '../controllers/productController.js';
import { protect } from '../middleware/authMiddleware.js';
import { uploadProductImage } from '../middleware/uploadMiddleware.js';

const router = express.Router();

router.route('/')
  .get(getProducts)
  .post(protect, uploadProductImage.single('image'), createProduct);

router.route('/:id')
  .get(getProductById)
  .put(protect, uploadProductImage.single('image'), updateProduct)
  .delete(protect, deleteProduct);

export default router;
