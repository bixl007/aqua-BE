import express from 'express';
import { Order } from '../models/Order.js';
import { OrderCache, AnalyticsCache } from '../config/redis.js';
import { validate, validateOrder } from '../middleware/validation.js';
import { authenticate, isAdmin } from '../middleware/auth.js';
import { requireGDPRConsent } from '../middleware/gdpr.js';
import { sendOrderStatusUpdate } from '../services/emailService.js';

const router = express.Router();

// Create order (for direct API use, checkout endpoint is recommended)
router.post('/', validate(validateOrder), requireGDPRConsent, async (req, res) => {
  try {
    const order = await Order.create(req.body);
    
    // Cache the new order
    await OrderCache.set(order.id, order, 3600);
    if (order.order_number) {
      await OrderCache.setByNumber(order.order_number, order, 3600);
    }
    
    // Track order creation
    setImmediate(async () => {
      try {
        const today = new Date().toISOString().split('T')[0];
        await AnalyticsCache.increment(`orders:created:${today}`);
      } catch (err) {
        console.error('Analytics error:', err);
      }
    });
    
    res.status(201).json({
      success: true,
      data: order,
    });
  } catch (error) {
    throw error;
  }
});

// Get order by ID (with Redis caching)
router.get('/:id', async (req, res) => {
  try {
    const orderId = req.params.id;
    
    // Try Redis cache first
    let order = await OrderCache.get(orderId);
    let fromCache = false;
    
    if (!order) {
      // Not in cache, get from database
      order = await Order.findById(orderId);
      
      if (!order) {
        return res.status(404).json({
          success: false,
          error: { message: 'Order not found' },
        });
      }
      
      // Cache for 1 hour
      await OrderCache.set(orderId, order, 3600);
    } else {
      fromCache = true;
    }

    res.json({
      success: true,
      data: order,
      cached: fromCache,
    });
  } catch (error) {
    throw error;
  }
});

// Get order by order number (with Redis caching)
router.get('/number/:orderNumber', async (req, res) => {
  try {
    const orderNumber = req.params.orderNumber;
    
    // Try Redis cache first
    let order = await OrderCache.getByNumber(orderNumber);
    let fromCache = false;
    
    if (!order) {
      // Not in cache, get from database
      order = await Order.findByOrderNumber(orderNumber);
      
      if (!order) {
        return res.status(404).json({
          success: false,
          error: { message: 'Order not found' },
        });
      }
      
      // Cache for 1 hour
      await OrderCache.setByNumber(orderNumber, order, 3600);
      await OrderCache.set(order.id, order, 3600);
    } else {
      fromCache = true;
    }

    res.json({
      success: true,
      data: order,
      cached: fromCache,
    });
  } catch (error) {
    throw error;
  }
});

// Get orders by customer email (with Redis caching)
router.get('/customer/:email', async (req, res) => {
  try {
    const email = req.params.email;
    
    // Try Redis cache first
    let orders = await OrderCache.getCustomerOrders(email);
    let fromCache = false;
    
    if (!orders) {
      // Not in cache, get from database
      orders = await Order.findByCustomerEmail(email);
      
      // Cache for 30 minutes
      await OrderCache.setCustomerOrders(email, orders, 1800);
    } else {
      fromCache = true;
    }
    
    res.json({
      success: true,
      data: orders,
      cached: fromCache,
    });
  } catch (error) {
    throw error;
  }
});

// Get all orders (Admin only)
router.get('/', authenticate, isAdmin, async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 50;
    const offset = parseInt(req.query.offset) || 0;
    const filters = {
      status: req.query.status,
      customer_email: req.query.customer_email,
      date_from: req.query.date_from,
      date_to: req.query.date_to,
    };

    const orders = await Order.findAll(limit, offset, filters);
    res.json({
      success: true,
      data: orders,
      pagination: {
        limit,
        offset,
        count: orders.length,
      },
    });
  } catch (error) {
    throw error;
  }
});

// Update order status (Admin only)
router.patch('/:id/status', authenticate, isAdmin, async (req, res) => {
  try {
    const { status, metadata, notify_customer = true } = req.body;
    
    if (!status) {
      return res.status(400).json({
        success: false,
        error: { message: 'Status is required' },
      });
    }

    const order = await Order.updateStatus(req.params.id, status, metadata);
    
    // Send status update email if requested
    if (notify_customer && order.customer_email) {
      try {
        await sendOrderStatusUpdate(order.customer_email, order, status, metadata?.message);
      } catch (emailError) {
        console.error('Error sending status update email:', emailError);
        // Don't fail the request if email fails
      }
    }

    res.json({
      success: true,
      data: order,
    });
  } catch (error) {
    throw error;
  }
});

// Get order statistics (Admin only)
router.get('/admin/statistics', authenticate, isAdmin, async (req, res) => {
  try {
    const startDate = req.query.start_date || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    const endDate = req.query.end_date || new Date().toISOString();

    const statistics = await Order.getStatistics(startDate, endDate);
    res.json({
      success: true,
      data: statistics,
    });
  } catch (error) {
    throw error;
  }
});

export default router;
