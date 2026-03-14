import Order from '../models/Order.js';
import ProductVariant from '../models/ProductVariant.js';
import Product from '../models/Product.js';
import Customer from '../models/Customer.js';

export const getDashboardStats = async (req, res) => {
  try {
    const totalOrders = await Order.countDocuments({});
    
    const orders = await Order.find({});
    const totalRevenue = orders.reduce((acc, order) => acc + order.totalAmount, 0);

    const productsCount = await ProductVariant.countDocuments({});
    const catalogCount = await Product.countDocuments({});
    const customersCount = await Customer.countDocuments({});
    
    // Calculate low stock variants
    const lowStockVariants = await ProductVariant.find({ stock: { $lt: 10 } }).populate('product', 'name');

    res.json({
      totalOrders,
      totalRevenue,
      customersCount,
      catalogCount,
      productsCount,
      lowStockVariants
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

export const getInventoryReport = async (req, res) => {
  try {
    const variants = await ProductVariant.find({})
      .populate('product', 'name category')
      .sort({ stock: 1, createdAt: -1 });

    const totalUnits = variants.reduce((sum, variant) => sum + variant.stock, 0);
    const outOfStockCount = variants.filter((variant) => variant.stock === 0).length;
    const lowStockCount = variants.filter((variant) => variant.stock > 0 && variant.stock < 10).length;

    res.json({
      totalVariants: variants.length,
      totalUnits,
      outOfStockCount,
      lowStockCount,
      variants,
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};
