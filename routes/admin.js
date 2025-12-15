import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { authenticate, isAdmin } from '../middleware/auth.js';
import { Order } from '../models/Order.js';
import { Customer } from '../models/Customer.js';
import { Product } from '../models/Product.js';
import { Invoice } from '../models/Invoice.js';
import { ProductCache, OrderCache, SessionCache } from '../config/redis.js';

const router = express.Router();

// Admin login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    // Simple admin authentication (in production, use proper user management)
    if (
      email === process.env.ADMIN_EMAIL &&
      password === process.env.ADMIN_PASSWORD
    ) {
      const token = jwt.sign(
        {
          email,
          isAdmin: true,
        },
        process.env.JWT_SECRET,
        { expiresIn: process.env.JWT_EXPIRE || '7d' }
      );

      res.json({
        success: true,
        data: {
          token,
          user: {
            email,
            isAdmin: true,
          },
        },
      });
    } else {
      res.status(401).json({
        success: false,
        error: { message: 'Invalid credentials' },
      });
    }
  } catch (error) {
    throw error;
  }
});

// Get dashboard statistics
router.get('/dashboard', authenticate, isAdmin, async (req, res) => {
  try {
    const startDate = req.query.start_date || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    const endDate = req.query.end_date || new Date().toISOString();

    // Get order statistics
    const orderStats = await Order.getStatistics(startDate, endDate);

    // Get recent orders
    const recentOrders = await Order.findAll(10, 0);

    // Get total customers
    const customersResult = await Customer.findAll(1, 0);
    // This is a simplified count - in production, add a COUNT query

    res.json({
      success: true,
      data: {
        statistics: orderStats,
        recent_orders: recentOrders,
        period: {
          start_date: startDate,
          end_date: endDate,
        },
      },
    });
  } catch (error) {
    throw error;
  }
});

// Get all customers
router.get('/customers', authenticate, isAdmin, async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 50;
    const offset = parseInt(req.query.offset) || 0;

    const customers = await Customer.findAll(limit, offset);
    res.json({
      success: true,
      data: customers,
      pagination: {
        limit,
        offset,
        count: customers.length,
      },
    });
  } catch (error) {
    throw error;
  }
});

// Get customer by email
router.get('/customers/:email', authenticate, isAdmin, async (req, res) => {
  try {
    const customer = await Customer.findByEmail(req.params.email);
    
    if (!customer) {
      return res.status(404).json({
        success: false,
        error: { message: 'Customer not found' },
      });
    }

    // Get customer orders
    const orders = await Order.findByCustomerEmail(customer.email);

    res.json({
      success: true,
      data: {
        customer,
        orders,
      },
    });
  } catch (error) {
    throw error;
  }
});

// Delete customer data (GDPR)
router.delete('/customers/:email', authenticate, isAdmin, async (req, res) => {
  try {
    const customer = await Customer.delete(req.params.email);
    res.json({
      success: true,
      message: 'Customer data deleted successfully',
    });
  } catch (error) {
    throw error;
  }
});

// ============================================
// PRODUCT MANAGEMENT ROUTES
// ============================================

// Get all products (admin view)
router.get('/products', authenticate, isAdmin, async (req, res) => {
  try {
    const products = await Product.findAll();
    res.json({
      success: true,
      data: products,
    });
  } catch (error) {
    throw error;
  }
});

// Create new product
router.post('/products', authenticate, isAdmin, async (req, res) => {
  try {
    const productData = req.body;
    
    // Validate required fields
    if (!productData.name || !productData.sku || !productData.type) {
      return res.status(400).json({
        success: false,
        error: { message: 'Missing required fields: name, sku, type' },
      });
    }

    if (!productData.price_eur || !productData.price_usd) {
      return res.status(400).json({
        success: false,
        error: { message: 'Missing required fields: price_eur, price_usd' },
      });
    }

    const product = await Product.create(productData);
    res.status(201).json({
      success: true,
      data: product,
    });
  } catch (error) {
    throw error;
  }
});

// Update product
router.put('/products/:id', authenticate, isAdmin, async (req, res) => {
  try {
    const productId = parseInt(req.params.id);
    const productData = req.body;

    const updatedProduct = await Product.update(productId, productData);
    
    if (!updatedProduct) {
      return res.status(404).json({
        success: false,
        error: { message: 'Product not found' },
      });
    }

    res.json({
      success: true,
      data: updatedProduct,
    });
  } catch (error) {
    throw error;
  }
});

// Delete product (soft delete)
router.delete('/products/:id', authenticate, isAdmin, async (req, res) => {
  try {
    const productId = parseInt(req.params.id);
    const product = await Product.delete(productId);
    
    if (!product) {
      return res.status(404).json({
        success: false,
        error: { message: 'Product not found' },
      });
    }

    res.json({
      success: true,
      message: 'Product deleted successfully',
      data: product,
    });
  } catch (error) {
    throw error;
  }
});

// Get product by ID (admin view)
router.get('/products/:id', authenticate, isAdmin, async (req, res) => {
  try {
    const productId = parseInt(req.params.id);
    const product = await Product.findById(productId);
    
    if (!product) {
      return res.status(404).json({
        success: false,
        error: { message: 'Product not found' },
      });
    }

    res.json({
      success: true,
      data: product,
    });
  } catch (error) {
    throw error;
  }
});

// Cache invalidation endpoint
router.post('/cache/invalidate', authenticate, isAdmin, async (req, res) => {
  try {
    const { cacheType } = req.body;
    
    let invalidated = [];
    
    // Invalidate based on cache type
    switch (cacheType) {
      case 'products':
        await ProductCache.invalidateAll();
        invalidated.push('products');
        break;
      
      case 'orders':
        await OrderCache.invalidateAll();
        invalidated.push('orders');
        break;
      
      case 'sessions':
        await SessionCache.invalidateAll();
        invalidated.push('sessions');
        break;
      
      case 'all':
        await ProductCache.invalidateAll();
        await OrderCache.invalidateAll();
        await SessionCache.invalidateAll();
        invalidated.push('products', 'orders', 'sessions');
        break;
      
      default:
        return res.status(400).json({
          success: false,
          error: { message: 'Invalid cache type. Use: products, orders, sessions, or all' },
        });
    }
    
    res.json({
      success: true,
      data: {
        message: 'Cache invalidated successfully',
        invalidated,
        timestamp: new Date().toISOString(),
      },
    });
  } catch (error) {
    console.error('Cache invalidation error:', error);
    res.status(500).json({
      success: false,
      error: { message: 'Failed to invalidate cache' },
    });
  }
});

export default router;


