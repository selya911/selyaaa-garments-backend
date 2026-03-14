import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import dotenv from 'dotenv';
import fs from 'fs/promises';
import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '.env') });

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

import { MongoMemoryServer } from 'mongodb-memory-server';
import { seedDatabase } from './seeder.js';

let mongoUri = process.env.MONGO_URI;
const fallbackMongoPath = process.env.MONGO_FALLBACK_PATH || path.join(__dirname, '.mongodb-data');

mongoose.set('strictQuery', false);

const connectDB = async () => {
  try {
    await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 5000 });
    console.log(`MongoDB Connected successfully to ${mongoUri}`);
    // Optional seeding on real db
    await seedDatabase();
  } catch (error) {
    console.log(`MongoDB connection failed for ${mongoUri}. Starting persistent local fallback server...`);
    await fs.mkdir(fallbackMongoPath, { recursive: true });

    const mongoServer = await MongoMemoryServer.create({
      instance: {
        dbPath: fallbackMongoPath,
        storageEngine: 'wiredTiger',
      },
    });

    mongoUri = mongoServer.getUri();
    await mongoose.connect(mongoUri);
    console.log(`MongoDB Connected successfully to persistent fallback server: ${mongoUri}`);
    await seedDatabase();
  }
};

import adminRoutes from './routes/adminRoutes.js';
import customerRoutes from './routes/customerRoutes.js';
import productRoutes from './routes/productRoutes.js';
import variantRoutes from './routes/variantRoutes.js';
import orderRoutes from './routes/orderRoutes.js';
import reportRoutes from './routes/reportRoutes.js';

// Routes
app.use('/api/admin', adminRoutes);
app.use('/api/customers', customerRoutes);
app.use('/api/products', productRoutes);
app.use('/api/variants', variantRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/reports', reportRoutes);

app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ message: 'Image must be 5MB or smaller' });
    }

    return res.status(400).json({ message: err.message });
  }

  if (err) {
    return res.status(err.statusCode || 500).json({ message: err.message || 'Server error' });
  }

  return next();
});

app.get('/', (req, res) => {
  res.send('Selyaa Garments API is running...');
});

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  await connectDB();
  app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
};

startServer();
