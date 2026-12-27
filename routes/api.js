const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Product = require('../models/Product');
const Order = require('../models/Order');
const auth = require('../middleware/auth');
const router = express.Router();

router.post('/auth/register', async (req, res) => {
  try {
    const { name, email, password } = req.body;
    if (!name || !email || !password || password.length < 6)
      return res.status(400).json({ message: 'Enter name, email and a password of at least 6 characters.' });
    if (await User.findOne({ email })) return res.status(409).json({ message: 'Email is already registered.' });
    const user = await User.create({ name, email, password: await bcrypt.hash(password, 10) });
    const token = jwt.sign({ userId: user._id }, process.env.JWT_SECRET, { expiresIn: '7d' });
    res.status(201).json({ token, user: { id: user._id, name: user.name, email: user.email } });
  } catch (e) { res.status(500).json({ message: 'Could not create account.' }); }
});
router.post('/auth/login', async (req, res) => {
  const user = await User.findOne({ email: (req.body.email || '').toLowerCase() });
  if (!user || !(await bcrypt.compare(req.body.password || '', user.password)))
    return res.status(401).json({ message: 'Invalid email or password.' });
  const token = jwt.sign({ userId: user._id }, process.env.JWT_SECRET, { expiresIn: '7d' });
  res.json({ token, user: { id: user._id, name: user.name, email: user.email } });
});
router.get('/products', async (req, res) => {
  const filter = req.query.search ? { name: { $regex: req.query.search, $options: 'i' } } : {};
  res.json(await Product.find(filter).sort({ createdAt: -1 }));
});
router.get('/products/:id', async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) return res.status(404).json({ message: 'Product not found.' });
  res.json(product);
});
router.post('/products/seed', async (req, res) => {
  const count = await Product.countDocuments();
  if (count) return res.json({ message: 'Products already added.' });
  const samples = [
    { name:'Everyday Backpack', description:'A lightweight backpack for college and travel.', price:899, category:'Accessories', stock:15, image:'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=700' },
    { name:'Wireless Headphones', description:'Comfortable headphones for music and online classes.', price:1499, category:'Electronics', stock:12, image:'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=700' },
    { name:'Classic Watch', description:'A simple everyday wrist watch.', price:1199, category:'Accessories', stock:9, image:'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=700' },
    { name:'Desk Lamp', description:'Compact study lamp for your workspace.', price:699, category:'Home', stock:20, image:'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?w=700' }
  ];
  await Product.insertMany(samples);
  res.status(201).json({ message: 'Sample products added.' });
});
router.post('/orders', auth, async (req, res) => {
  const { items, address } = req.body;
  if (!Array.isArray(items) || !items.length || !address)
    return res.status(400).json({ message: 'Add products and a delivery address.' });
  let total = 0; const orderItems = [];
  for (const item of items) {
    const product = await Product.findById(item.productId);
    const quantity = Number(item.quantity);
    if (!product || !Number.isInteger(quantity) || quantity < 1 || product.stock < quantity)
      return res.status(400).json({ message: 'One or more products are unavailable or out of stock.' });
    total += product.price * quantity;
    orderItems.push({ product: product._id, name: product.name, price: product.price, quantity });
  }
  for (const item of orderItems) await Product.updateOne({ _id:item.product }, { $inc:{ stock:-item.quantity } });
  const order = await Order.create({ user:req.user._id, items:orderItems, address, total });
  res.status(201).json({ message:'Order placed successfully.', order });
});
router.get('/orders/mine', auth, async (req, res) => {
  res.json(await Order.find({ user:req.user._id }).sort({ createdAt:-1 }));
});
module.exports = router;
