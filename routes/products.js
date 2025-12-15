import express from 'express';
import { Product } from '../models/Product.js';
import { ProductCache, AnalyticsCache } from '../config/redis.js';
import { validate, validateProduct } from '../middleware/validation.js';
import { authenticate, isAdmin } from '../middleware/auth.js';

const router = express.Router();

// Get all active products (with Redis caching)
router.get('/', async (req, res) => {
  try {
    // Try Redis cache first
    let products = await ProductCache.getAll();
    
    if (!products) {
      // Not in cache, get from database
      products = await Product.findAll();
      
      // Cache for 5 minutes
      await ProductCache.setAll(products, 300);
    }
    
    res.json({
      success: true,
      data: products,
      cached: products ? true : false,
    });
  } catch (error) {
    throw error;
  }
});

// Get product by ID (with Redis caching and analytics)
router.get('/:id', async (req, res) => {
  try {
    const productId = req.params.id;
    
    // Try Redis cache first
    let product = await ProductCache.get(productId);
    let fromCache = false;
    
    if (!product) {
      // Not in cache, get from database
      product = await Product.findById(productId);
      
      if (!product) {
        return res.status(404).json({
          success: false,
          error: { message: 'Product not found' },
        });
      }
      
      // Cache for 10 minutes
      await ProductCache.set(productId, product, 600);
    } else {
      fromCache = true;
    }
    
    // Track product view (async, don't wait)
    if (req.sessionId) {
      setImmediate(async () => {
        try {
          await AnalyticsCache.trackProductView(productId, req.sessionId);
        } catch (err) {
          console.error('Analytics error:', err);
        }
      });
    }

    res.json({
      success: true,
      data: product,
      cached: fromCache,
    });
  } catch (error) {
    throw error;
  }
});

// Create product (Admin only)
router.post('/', authenticate, isAdmin, validate(validateProduct), async (req, res) => {
  try {
    // Check if SKU already exists
    const existingProduct = await Product.findBySKU(req.body.sku);
    if (existingProduct) {
      return res.status(409).json({
        success: false,
        error: { message: 'Product with this SKU already exists' },
      });
    }

    const product = await Product.create(req.body);
    
    // Invalidate product list cache
    await ProductCache.invalidateAll();
    
    res.status(201).json({
      success: true,
      data: product,
    });
  } catch (error) {
    throw error;
  }
});

// Update product (Admin only)
router.put('/:id', authenticate, isAdmin, async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    
    if (!product) {
      return res.status(404).json({
        success: false,
        error: { message: 'Product not found' },
      });
    }

    const updatedProduct = await Product.update(req.params.id, req.body);
    
    // Invalidate cache for this product
    await ProductCache.invalidate(req.params.id);
    
    res.json({
      success: true,
      data: updatedProduct,
    });
  } catch (error) {
    throw error;
  }
});

// Delete product (Admin only - soft delete)
router.delete('/:id', authenticate, isAdmin, async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    
    if (!product) {
      return res.status(404).json({
        success: false,
        error: { message: 'Product not found' },
      });
    }

    await Product.delete(req.params.id);
    
    // Invalidate cache for this product
    await ProductCache.invalidate(req.params.id);
    
    res.json({
      success: true,
      message: 'Product deleted successfully',
    });
  } catch (error) {
    throw error;
  }
});

export default router;


