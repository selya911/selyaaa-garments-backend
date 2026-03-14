import ProductVariant from '../models/ProductVariant.js';
import { deleteImageFromCloudinary, uploadImageToCloudinary } from '../utils/cloudinary.js';

export const getVariantsByProduct = async (req, res) => {
  try {
    const variants = await ProductVariant.find({ product: req.params.productId });
    res.json(variants);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

export const addVariant = async (req, res) => {
  try {
    const { product, size, option, color, price, stock, sku } = req.body;
    const normalizedStock = Math.max(10, Number(stock));
    
    const variantExists = await ProductVariant.findOne({ sku });
    if (variantExists) {
      return res.status(400).json({ message: 'Variant with this SKU already exists' });
    }

    const payload = {
      product,
      size,
      option: option || '',
      color,
      price,
      stock: normalizedStock,
      sku,
    };

    if (req.file) {
      const uploadResult = await uploadImageToCloudinary({
        buffer: req.file.buffer,
        folder: 'selyaa/variants',
      });

      payload.imageUrl = uploadResult.imageUrl;
      payload.imagePublicId = uploadResult.imagePublicId;
    }

    const variant = new ProductVariant(payload);

    const createdVariant = await variant.save();
    res.status(201).json(createdVariant);
  } catch (error) {
    res.status(error.statusCode || 500).json({ message: error.message });
  }
};

export const updateVariant = async (req, res) => {
  try {
    const { size, option, color, price, stock, sku } = req.body;
    const variant = await ProductVariant.findById(req.params.id);

    if (variant) {
      variant.size = size || variant.size;
      variant.option = option !== undefined ? option : variant.option;
      variant.color = color || variant.color;
      variant.price = price !== undefined ? price : variant.price;
      variant.stock = stock !== undefined ? Math.max(10, Number(stock)) : variant.stock;
      variant.sku = sku || variant.sku;

      if (req.file) {
        const uploadResult = await uploadImageToCloudinary({
          buffer: req.file.buffer,
          folder: 'selyaa/variants',
          publicId: variant.imagePublicId || undefined,
        });

        variant.imageUrl = uploadResult.imageUrl;
        variant.imagePublicId = uploadResult.imagePublicId;
      }

      const updatedVariant = await variant.save();
      res.json(updatedVariant);
    } else {
      res.status(404).json({ message: 'Variant not found' });
    }
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

export const deleteVariant = async (req, res) => {
  try {
    const variant = await ProductVariant.findById(req.params.id);
    if (variant) {
      await deleteImageFromCloudinary(variant.imagePublicId);
      await variant.deleteOne();
      res.json({ message: 'Variant removed' });
    } else {
      res.status(404).json({ message: 'Variant not found' });
    }
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};
