import mongoose from 'mongoose';

const orderItemSchema = new mongoose.Schema({
  product: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Product',
    required: true
  },
  variant: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'ProductVariant',
    required: true
  },
  quantity: {
    type: Number,
    required: true
  },
  price: {
    type: Number,
    required: true
  }
});

const orderSchema = new mongoose.Schema({
  customerName: {
    type: String,
    required: true
  },
  phoneNumber: {
    type: String,
    required: true
  },
  address: {
    type: String,
    required: true
  },
  items: [orderItemSchema],
  totalAmount: {
    type: Number,
    required: true
  },
  paymentMethod: {
    type: String,
    enum: ['Online'],
    default: 'Online'
  },
  paymentGateway: {
    type: String,
    default: 'Razorpay'
  },
  paymentStatus: {
    type: String,
    enum: ['Created', 'Paid', 'Failed'],
    default: 'Created'
  },
  paymentGatewayOrderId: {
    type: String
  },
  paymentGatewayPaymentId: {
    type: String
  },
  paymentGatewaySignature: {
    type: String
  },
  receiptId: {
    type: String
  },
  paymentStatusDetail: {
    type: String
  },
  paidAt: {
    type: Date
  },
  status: {
    type: String,
    required: true,
    enum: ['Pending', 'Packed', 'Shipped', 'Delivered', 'Cancelled'],
    default: 'Pending'
  }
}, { timestamps: true });

const Order = mongoose.model('Order', orderSchema);
export default Order;
