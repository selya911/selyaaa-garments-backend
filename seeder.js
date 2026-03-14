import Admin from './models/Admin.js';
import Customer from './models/Customer.js';
import Product from './models/Product.js';
import ProductVariant from './models/ProductVariant.js';

const kidsColors = ['Sky Blue', 'Sunny Yellow', 'Mint Green', 'Lavender'];
const slipColors = [
  'Dark Pink / Magenta',
  'Skin / Nude (Beige)',
  'Black',
  'Red',
  'Light Pink',
  'Dark Blue / Navy Blue',
  'White',
  'Purple',
  'Teal / Sea Green',
  'Maroon / Wine',
];

const kidsOptions = [
  {
    option: 'Interlock - Sleeveless + Shorts',
    prices: { 'Zero Size': 64, 'S Size': 84, 'M Size': 84, 'L Size': 84 },
    skuBase: 'SELYAA-KIDS-INT-SLSH',
  },
  {
    option: 'Interlock - Half Sleeve + Shorts',
    prices: { 'Zero Size': 70, 'S Size': 90, 'M Size': 90, 'L Size': 90 },
    skuBase: 'SELYAA-KIDS-INT-HSSH',
  },
  {
    option: 'Interlock - Full Sleeve + Pant',
    prices: { 'Zero Size': 95, 'S Size': 125, 'M Size': 125, 'L Size': 125 },
    skuBase: 'SELYAA-KIDS-INT-FSP',
  },
  {
    option: 'Fine - Sleeveless + Shorts',
    prices: { 'Zero Size': 53, 'S Size': 65, 'M Size': 65, 'L Size': 65 },
    skuBase: 'SELYAA-KIDS-FINE-SLSH',
  },
  {
    option: 'Fine - Half Sleeve + Shorts',
    prices: { 'Zero Size': 58, 'S Size': 70, 'M Size': 70, 'L Size': 70 },
    skuBase: 'SELYAA-KIDS-FINE-HSSH',
  },
  {
    option: 'Fine - Full Sleeve + Pant',
    prices: { 'Zero Size': 75, 'S Size': 108, 'M Size': 108, 'L Size': 108 },
    skuBase: 'SELYAA-KIDS-FINE-FSP',
  },
];

const slipOptions = [
  {
    option: 'Adjustment',
    prices: { '75 CM': 53, '80 CM': 56, '85 CM': 56, '90 CM': 56, '95 CM': 60, '100 CM': 60 },
    skuBase: 'SELYAA-SLIPS-ADJ',
  },
  {
    option: 'Folding',
    prices: { '75 CM': 50, '80 CM': 53, '85 CM': 53, '90 CM': 53, '95 CM': 57, '100 CM': 57 },
    skuBase: 'SELYAA-SLIPS-FOLD',
  },
];

const makeSkuToken = (value) =>
  value
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

const buildVariants = (optionGroups, colors) =>
  optionGroups.flatMap((group) =>
    Object.entries(group.prices).flatMap(([size, price]) =>
      colors.map((color, colorIndex) => ({
        size,
        option: group.option,
        color,
        price,
        stock: 10 + (colorIndex % 3),
        sku: `${group.skuBase}-${makeSkuToken(size)}-${makeSkuToken(color)}`,
      }))
    )
  );

const catalog = [
  {
    name: 'Selyaa Kids Wear',
    description: 'Kids wear collection available in Interlock and Fine materials across sleeveless, half sleeve, and full sleeve sets.',
    category: 'Kids Wear',
    variants: buildVariants(kidsOptions, kidsColors),
  },
  {
    name: 'Selyaa Slips',
    description: 'Women camisole and slip collection available in Adjustment and Folding styles across multiple lengths.',
    category: 'Women Camisole/slip',
    variants: buildVariants(slipOptions, slipColors),
  },
];

export const seedDatabase = async () => {
  try {
    const adminExists = await Admin.findOne({ username: 'admin' });
    if (!adminExists) {
      console.log('Seeding default admin...');
      await Admin.create({ username: 'admin', password: 'password' });
    }

    const customerExists = await Customer.findOne({ email: 'customer@selyaa.com' });
    if (!customerExists) {
      console.log('Seeding default customer...');
      await Customer.create({
        name: 'Default Customer',
        email: 'customer@selyaa.com',
        password: 'customer123',
        phoneNumber: '9876543210',
        address: '12 Market Road, Chennai',
      });
    }

    console.log('Ensuring required product catalog...');

    const expectedProductNames = catalog.map((item) => item.name);

    for (const item of catalog) {
      let product = await Product.findOne({ name: item.name });

      if (!product) {
        product = await Product.create({
          name: item.name,
          description: item.description,
          category: item.category,
        });
      } else {
        product.description = item.description;
        product.category = item.category;
        await product.save();
      }

      const expectedSkus = [];

      for (const variantItem of item.variants) {
        const existingVariant = await ProductVariant.findOne({ sku: variantItem.sku });

        expectedSkus.push(variantItem.sku);

        if (!existingVariant) {
          await ProductVariant.create({
            product: product._id,
            size: variantItem.size,
            option: variantItem.option,
            color: variantItem.color,
            price: variantItem.price,
            stock: Math.max(10, variantItem.stock),
            sku: variantItem.sku,
          });
        } else {
          existingVariant.product = product._id;
          existingVariant.size = variantItem.size;
          existingVariant.option = variantItem.option;
          existingVariant.color = variantItem.color;
          existingVariant.price = variantItem.price;
          existingVariant.stock = Math.max(10, variantItem.stock);
          await existingVariant.save();
        }
      }

      await ProductVariant.deleteMany({
        product: product._id,
        sku: { $nin: expectedSkus },
      });
    }

    const staleProducts = await Product.find({ name: { $nin: expectedProductNames } });
    const staleProductIds = staleProducts.map((product) => product._id);

    if (staleProductIds.length > 0) {
      await ProductVariant.deleteMany({ product: { $in: staleProductIds } });
      await Product.deleteMany({ _id: { $in: staleProductIds } });
    }

    await ProductVariant.deleteMany({
      product: { $nin: (await Product.find({ name: { $in: expectedProductNames } }).select('_id')).map((product) => product._id) },
    });

    console.log('Database ready with Kids Wear and Women Camisole/slip catalog plus colors.');
  } catch (err) {
    console.error('Error seeding database:', err);
  }
};
