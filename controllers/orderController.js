import Order from '../models/Order.js';
import ProductVariant from '../models/ProductVariant.js';
import crypto from 'crypto';

const getRazorpayConfig = () => {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;

  if (!keyId || !keySecret) {
    return null;
  }

  return { keyId, keySecret };
};

const buildResolvedOrderInput = (req) => {
  const { customerName, phoneNumber, address, items, totalAmount } = req.body;

  return {
    customerName: req.customer?.name || customerName,
    phoneNumber: req.customer?.phoneNumber || phoneNumber,
    address: req.customer?.address || address,
    items,
    totalAmount,
  };
};

const validateOrderInput = ({ customerName, phoneNumber, address, items, totalAmount }) => {
  if (!Array.isArray(items) || items.length === 0) {
    return 'No order items';
  }

  if (!customerName || !phoneNumber || !address) {
    return 'Customer details are required';
  }

  if (!Number.isFinite(Number(totalAmount)) || Number(totalAmount) <= 0) {
    return 'A valid order total is required';
  }

  return null;
};

const findVariantForItem = async (item) => {
  if (item.variant) {
    const variantById = await ProductVariant.findById(item.variant);
    if (variantById) {
      return variantById;
    }
  }

  if (item.sku) {
    const variantBySku = await ProductVariant.findOne({ sku: item.sku });
    if (variantBySku) {
      return variantBySku;
    }
  }

  if (item.product && item.size && item.color) {
    const fallbackQuery = {
      product: item.product,
      size: item.size,
      color: item.color,
    };

    if (typeof item.option === 'string') {
      fallbackQuery.option = item.option;
    }

    const variantByAttributes = await ProductVariant.findOne(fallbackQuery);
    if (variantByAttributes) {
      return variantByAttributes;
    }
  }

  return null;
};

const verifyStockAvailability = async (items) => {
  const variants = [];
  const normalizedItems = [];

  for (const item of items) {
    const variant = await findVariantForItem(item);

    if (!variant) {
      const error = new Error(item.sku ? `Variant not found for SKU ${item.sku}` : 'Variant not found');
      error.statusCode = 404;
      throw error;
    }

    if (variant.stock < item.quantity) {
      const error = new Error(`Insufficient stock for SKU ${variant.sku}`);
      error.statusCode = 400;
      throw error;
    }

    variants.push(variant);
    normalizedItems.push({
      ...item,
      product: variant.product,
      variant: variant._id,
      sku: variant.sku,
      size: variant.size,
      option: variant.option,
      color: variant.color,
      price: Number(item.price) || variant.price,
    });
  }

  return { variants, normalizedItems };
};

const deductStock = async (variants, items) => {
  for (let index = 0; index < items.length; index += 1) {
    variants[index].stock -= items[index].quantity;
    await variants[index].save();
  }
};

const createRazorpayOrder = async ({ amount, receipt, notes }) => {
  const config = getRazorpayConfig();

  if (!config) {
    const error = new Error('Payment gateway is not configured on the server');
    error.statusCode = 503;
    throw error;
  }

  const response = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      'Authorization': `Basic ${Buffer.from(`${config.keyId}:${config.keySecret}`).toString('base64')}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      amount,
      currency: 'INR',
      receipt,
      notes,
    }),
  });

  const payload = await response.json();

  if (!response.ok) {
    const error = new Error(payload?.error?.description || 'Failed to create payment order');
    error.statusCode = response.status;
    throw error;
  }

  return { ...payload, keyId: config.keyId };
};

const buildReceiptId = (orderId) => `selyaa_${String(orderId).slice(-12)}`;

export const createOrder = async (req, res) => {
  try {
    const resolvedInput = buildResolvedOrderInput(req);
    const validationError = validateOrderInput(resolvedInput);

    if (validationError) {
      return res.status(400).json({ message: validationError });
    }

    const { variants, normalizedItems } = await verifyStockAvailability(resolvedInput.items);
    await deductStock(variants, normalizedItems);

    const order = new Order({
      ...resolvedInput,
      items: normalizedItems,
      paymentStatus: 'Paid',
      paidAt: new Date(),
      paymentStatusDetail: 'Created through direct order placement',
    });

    const createdOrder = await order.save();
    res.status(201).json(createdOrder);
  } catch (error) {
    res.status(error.statusCode || 500).json({ message: error.message });
  }
};

export const createPaymentOrder = async (req, res) => {
  try {
    const resolvedInput = buildResolvedOrderInput(req);
    const validationError = validateOrderInput(resolvedInput);

    if (validationError) {
      return res.status(400).json({ message: validationError });
    }

    const { normalizedItems } = await verifyStockAvailability(resolvedInput.items);

    const order = new Order({
      ...resolvedInput,
      items: normalizedItems,
      paymentStatus: 'Created',
      paymentStatusDetail: 'Awaiting payment confirmation',
    });

    const receiptId = buildReceiptId(order._id);
    const razorpayOrder = await createRazorpayOrder({
      amount: Math.round(Number(resolvedInput.totalAmount) * 100),
      receipt: receiptId,
      notes: {
        internalOrderId: String(order._id),
        customerName: resolvedInput.customerName,
      },
    });

    order.receiptId = receiptId;
    order.paymentGatewayOrderId = razorpayOrder.id;
    await order.save();

    return res.status(201).json({
      internalOrderId: order._id,
      gatewayKeyId: razorpayOrder.keyId,
      gatewayOrderId: razorpayOrder.id,
      amount: razorpayOrder.amount,
      currency: razorpayOrder.currency,
    });
  } catch (error) {
    res.status(error.statusCode || 500).json({ message: error.message });
  }
};

export const verifyPaymentAndCreateOrder = async (req, res) => {
  try {
    const { internalOrderId, razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
    const config = getRazorpayConfig();

    if (!config) {
      return res.status(503).json({ message: 'Payment gateway is not configured on the server' });
    }

    if (!internalOrderId || !razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({ message: 'Incomplete payment confirmation received' });
    }

    const order = await Order.findById(internalOrderId);

    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }

    if (order.paymentStatus === 'Paid') {
      return res.json(order);
    }

    if (order.paymentGatewayOrderId !== razorpay_order_id) {
      order.paymentStatus = 'Failed';
      order.paymentStatusDetail = 'Gateway order ID mismatch during verification';
      await order.save();
      return res.status(400).json({ message: 'Payment verification failed' });
    }

    const generatedSignature = crypto
      .createHmac('sha256', config.keySecret)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest('hex');

    if (generatedSignature !== razorpay_signature) {
      order.paymentStatus = 'Failed';
      order.paymentGatewayPaymentId = razorpay_payment_id;
      order.paymentGatewaySignature = razorpay_signature;
      order.paymentStatusDetail = 'Invalid gateway signature';
      await order.save();
      return res.status(400).json({ message: 'Payment verification failed' });
    }

    order.paymentGatewayPaymentId = razorpay_payment_id;
    order.paymentGatewaySignature = razorpay_signature;
    order.paymentStatus = 'Paid';
    order.paidAt = new Date();
    order.paymentStatusDetail = 'Payment verified successfully';

    try {
      const { variants, normalizedItems } = await verifyStockAvailability(order.items);
      order.items = normalizedItems;
      await deductStock(variants, normalizedItems);
    } catch (stockError) {
      order.status = 'Cancelled';
      order.paymentStatusDetail = `Payment captured but stock could not be allocated: ${stockError.message}`;
      await order.save();
      return res.status(stockError.statusCode || 409).json({
        message: 'Payment was captured, but stock changed before fulfillment. Review this order in admin.',
      });
    }

    const updatedOrder = await order.save();
    return res.json(updatedOrder);
  } catch (error) {
    res.status(error.statusCode || 500).json({ message: error.message });
  }
};

export const getOrders = async (req, res) => {
  try {
    const orders = await Order.find({}).populate('items.product', 'name').populate('items.variant', 'sku size option color');
    res.json(orders);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

export const updateOrderStatus = async (req, res) => {
  try {
    const { status } = req.body;
    const order = await Order.findById(req.params.id);

    if (order) {
      order.status = status || order.status;
      const updatedOrder = await order.save();
      res.json(updatedOrder);
    } else {
      res.status(404).json({ message: 'Order not found' });
    }
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};
