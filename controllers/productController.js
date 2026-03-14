import Product from '../models/Product.js';
import ProductVariant from '../models/ProductVariant.js';
import { deleteImageFromCloudinary, uploadImageToCloudinary } from '../utils/cloudinary.js';

const buildProductPayload = async (req, existingProduct = null) => {
  const { name, description, category } = req.body;
  const payload = {
    name,
    description,
    category,
  };

  if (req.file) {
    const uploadResult = await uploadImageToCloudinary({
      buffer: req.file.buffer,
      publicId: existingProduct?.imagePublicId || undefined,
    });

    payload.imageUrl = uploadResult.imageUrl;
    payload.imagePublicId = uploadResult.imagePublicId;
  }

  return payload;
};

export const getProducts = async (req, res) => {
  try {
    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    const count = await Product.countDocuments({});
    const products = await Product.find({}).skip(skip).limit(limit);

    res.json({
      products,
      page,
      pages: Math.ceil(count / limit),
      total: count
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

export const getProductById = async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }
    const variants = await ProductVariant.find({ product: product._id });
    res.json({ ...product._doc, variants });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

export const createProduct = async (req, res) => {
  try {
    const payload = await buildProductPayload(req);
    const product = new Product(payload);
    const createdProduct = await product.save();
    res.status(201).json(createdProduct);
  } catch (error) {
    res.status(error.statusCode || 500).json({ message: error.message || 'Server error' });
  }
};

export const updateProduct = async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);

    if (product) {
      const payload = await buildProductPayload(req, product);
      product.name = payload.name || product.name;
      product.description = payload.description || product.description;
      product.category = payload.category || product.category;
      product.imageUrl = payload.imageUrl || product.imageUrl;
      product.imagePublicId = payload.imagePublicId || product.imagePublicId;

      const updatedProduct = await product.save();
      res.json(updatedProduct);
    } else {
      res.status(404).json({ message: 'Product not found' });
    }
  } catch (error) {
    res.status(error.statusCode || 500).json({ message: error.message || 'Server error' });
  }
};

export const deleteProduct = async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (product) {
      await deleteImageFromCloudinary(product.imagePublicId);
      await ProductVariant.deleteMany({ product: product._id });
      await product.deleteOne();
      res.json({ message: 'Product removed' });
    } else {
      res.status(404).json({ message: 'Product not found' });
    }
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};
