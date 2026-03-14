import jwt from 'jsonwebtoken';
import Admin from '../models/Admin.js';
import Customer from '../models/Customer.js';

const getTokenFromRequest = (req) => {
  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    return req.headers.authorization.split(' ')[1];
  }

  return null;
};

const authorizeRole = (role) => async (req, res, next) => {
  let token;

  try {
    token = getTokenFromRequest(req);

    if (!token) {
      return res.status(401).json({ message: 'Not authorized, no token' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    if (decoded.role !== role) {
      return res.status(403).json({ message: 'Not authorized for this role' });
    }

    if (role === 'admin') {
      req.admin = await Admin.findById(decoded.id).select('-password');
      if (!req.admin) {
        return res.status(401).json({ message: 'Not authorized, admin not found' });
      }
    } else if (role === 'customer') {
      req.customer = await Customer.findById(decoded.id).select('-password');
      if (!req.customer) {
        return res.status(401).json({ message: 'Not authorized, customer not found' });
      }
    }

    return next();
  } catch (error) {
    console.error(error);
    return res.status(401).json({ message: 'Not authorized, token failed' });
  }
};

export const attachCustomerIfPresent = async (req, res, next) => {
  const token = getTokenFromRequest(req);

  if (!token) {
    return next();
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    if (decoded.role === 'customer') {
      req.customer = await Customer.findById(decoded.id).select('-password');
    }
  } catch (error) {
    console.error(error);
  }

  return next();
};

export const protectAdmin = authorizeRole('admin');
export const protectCustomer = authorizeRole('customer');
export const protect = protectAdmin;
