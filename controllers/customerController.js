import Customer from '../models/Customer.js';
import generateToken from '../utils/generateToken.js';
import Order from '../models/Order.js';

const DEFAULT_CUSTOMER = {
  name: 'Default Customer',
  email: 'customer@selyaa.com',
  password: 'customer123',
  phoneNumber: '9876543210',
  address: '12 Market Road, Chennai',
};

const buildCustomerResponse = (customer) => ({
  _id: customer._id,
  name: customer.name,
  email: customer.email,
  phoneNumber: customer.phoneNumber,
  address: customer.address,
  token: generateToken(customer._id, 'customer'),
});

export const registerCustomer = async (req, res) => {
  const { name, email, password, phoneNumber, address } = req.body;

  try {
    const customerExists = await Customer.findOne({ email: email?.toLowerCase() });

    if (customerExists) {
      return res.status(400).json({ message: 'Customer already exists' });
    }

    const customer = await Customer.create({
      name,
      email,
      password,
      phoneNumber,
      address,
    });

    return res.status(201).json(buildCustomerResponse(customer));
  } catch (error) {
    return res.status(500).json({ message: 'Server error' });
  }
};

export const authCustomer = async (req, res) => {
  const { email, password } = req.body;

  try {
    const normalizedEmail = email?.toLowerCase();
    let customer = await Customer.findOne({ email: normalizedEmail });

    // Bootstrap the default customer account if the DB was started before seeding was added.
    if (!customer && normalizedEmail === DEFAULT_CUSTOMER.email && password === DEFAULT_CUSTOMER.password) {
      customer = await Customer.create(DEFAULT_CUSTOMER);
    }

    if (!customer || !(await customer.matchPassword(password))) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    return res.json(buildCustomerResponse(customer));
  } catch (error) {
    return res.status(500).json({ message: 'Server error' });
  }
};

export const getCustomerProfile = async (req, res) => {
  if (!req.customer) {
    return res.status(404).json({ message: 'Customer not found' });
  }

  return res.json({
    _id: req.customer._id,
    name: req.customer.name,
    email: req.customer.email,
    phoneNumber: req.customer.phoneNumber,
    address: req.customer.address,
  });
};

export const getCustomers = async (req, res) => {
  try {
    const customers = await Customer.find({}).sort({ createdAt: -1 }).select('-password');
    const orders = await Order.find({});

    const customersWithMetrics = customers.map((customer) => {
      const customerOrders = orders.filter(
        (order) =>
          order.customerName?.trim().toLowerCase() === customer.name.trim().toLowerCase() &&
          order.phoneNumber?.trim() === customer.phoneNumber?.trim()
      );

      return {
        _id: customer._id,
        name: customer.name,
        email: customer.email,
        phoneNumber: customer.phoneNumber,
        address: customer.address,
        createdAt: customer.createdAt,
        ordersCount: customerOrders.length,
        totalSpent: customerOrders.reduce((sum, order) => sum + order.totalAmount, 0),
      };
    });

    return res.json(customersWithMetrics);
  } catch (error) {
    return res.status(500).json({ message: 'Server error' });
  }
};
