import Admin from '../models/Admin.js';
import generateToken from '../utils/generateToken.js';

const DEFAULT_ADMIN = {
  username: 'admin',
  password: 'password',
};

export const authAdmin = async (req, res) => {
  const { username, email, password } = req.body;
  const identifier = username || email;

  try {
    let admin = await Admin.findOne({ username: identifier });

    // Bootstrap the default admin account if the DB predates seeding changes.
    if (!admin && identifier === DEFAULT_ADMIN.username && password === DEFAULT_ADMIN.password) {
      admin = await Admin.create(DEFAULT_ADMIN);
    }

    if (admin && (await admin.matchPassword(password))) {
      res.json({
        _id: admin._id,
        username: admin.username,
        token: generateToken(admin._id, 'admin'),
      });
    } else {
      res.status(401).json({ message: 'Invalid admin ID or password' });
    }
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

export const registerAdmin = async (req, res) => {
  const { username, password } = req.body;

  try {
    const adminExists = await Admin.findOne({ username });

    if (adminExists) {
      return res.status(400).json({ message: 'Admin already exists' });
    }

    const admin = await Admin.create({
      username,
      password
    });

    if (admin) {
      res.status(201).json({
        _id: admin._id,
        username: admin.username,
        token: generateToken(admin._id, 'admin'),
      });
    } else {
      res.status(400).json({ message: 'Invalid admin data' });
    }
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
};

export const getAdminProfile = async (req, res) => {
  if (!req.admin) {
    return res.status(404).json({ message: 'Admin not found' });
  }

  return res.json({
    _id: req.admin._id,
    username: req.admin.username,
  });
};
