import express from 'express';
import { Order } from '../models/Order.js';
import { Product } from '../models/Product.js';
import { Customer } from '../models/Customer.js';
import { createPaymentIntent } from '../services/paymentService.js';
import { validate } from '../middleware/validation.js';
import { requireGDPRConsent } from '../middleware/gdpr.js';
import { body } from 'express-validator';

const router = express.Router();

// Validation for checkout
const validateCheckout = [
  body('customer_email').isEmail().withMessage('Valid email is required'),
  body('customer_name').trim().notEmpty().withMessage('Customer name is required'),
  body('customer_phone').optional().trim(),
  body('shipping_address').isObject().withMessage('Shipping address is required'),
  body('shipping_address.street').trim().notEmpty().withMessage('Street address is required'),
  body('shipping_address.city').trim().notEmpty().withMessage('City is required'),
  body('shipping_address.postal_code').trim().notEmpty().withMessage('Postal code is required'),
  body('shipping_address.country').trim().notEmpty().withMessage('Country is required'),
  body('billing_address').optional().isObject(),
  body('currency').isIn(['eur', 'usd', 'gbp', 'jpy']).withMessage('Currency must be EUR, USD, GBP, or JPY'),
  body('items').isArray({ min: 1 }).withMessage('At least one item is required'),
  body('items.*.product_id').isInt().withMessage('Valid product ID is required'),
  body('items.*.quantity').isInt({ min: 1 }).withMessage('Valid quantity is required'),
  body('items.*.is_digital').optional().isBoolean(),
  body('gdpr_consent')
    .custom((value) => value === true || value === 'true')
    .withMessage('GDPR consent is required'),
  body('marketing_consent').optional().isBoolean(),
];

// Checkout endpoint - Creates order and payment intent in one step
router.post('/', validate(validateCheckout), requireGDPRConsent, async (req, res) => {
  try {
    const {
      customer_email,
      customer_name,
      customer_phone,
      shipping_address,
      billing_address,
      currency,
      items,
      gdpr_consent,
      marketing_consent = false,
    } = req.body;
    
    // Link order to session if available
    const sessionId = req.sessionId || null;

    // Use billing address as shipping if not provided
    const finalBillingAddress = billing_address || shipping_address;

    // Validate and calculate order total
    let totalAmount = 0;
    const orderItems = [];

    for (const item of items) {
      // Get product details
      const product = await Product.findById(item.product_id);
      
      if (!product || !product.is_active) {
        return res.status(404).json({
          success: false,
          error: { message: `Product ${item.product_id} not found` },
        });
      }

      // Check stock for physical products
      if (!product.is_digital) {
        const hasStock = await Product.checkStock(item.product_id, item.quantity);
        if (!hasStock) {
          return res.status(400).json({
            success: false,
            error: { message: `Insufficient stock for ${product.name}` },
          });
        }
      }

      // Get price based on currency and digital/physical
      const isDigital = item.is_digital || product.is_digital;
      let unitPrice = await Product.getPrice(item.product_id, currency, isDigital);
      
      // If price not available for this currency, use EUR or USD as fallback
      if (!unitPrice || unitPrice === 0) {
        unitPrice = await Product.getPrice(item.product_id, 'eur', isDigital) || 
                   await Product.getPrice(item.product_id, 'usd', isDigital);
      }
      
      const itemTotal = unitPrice * item.quantity;
      totalAmount += itemTotal;

      orderItems.push({
        product_id: product.id,
        product_name: product.name,
        product_sku: product.sku,
        quantity: item.quantity,
        unit_price: unitPrice,
        total_price: itemTotal,
        is_digital: isDigital,
      });
    }

    // Create or update customer record
    await Customer.upsert({
      email: customer_email,
      name: customer_name,
      phone: customer_phone,
      address: shipping_address,
      gdpr_consent: gdpr_consent,
      marketing_consent: marketing_consent,
    });

    // Create order
    const createdOrder = await Order.create({
      customer_email,
      customer_name,
      customer_phone,
      shipping_address,
      billing_address: finalBillingAddress,
      currency,
      items: orderItems,
      total_amount: totalAmount,
      metadata: {
        gdpr_consent: gdpr_consent,
        marketing_consent: marketing_consent,
        session_id: sessionId, // Link order to session
      },
    });

    // Create payment intent
    const paymentIntent = await createPaymentIntent(createdOrder, currency);

    // Update order with payment intent ID
    await Order.updateStatus(createdOrder.id, 'processing', {
      payment_intent_id: paymentIntent.id,
    });

    // Return order and payment intent for frontend
    res.status(201).json({
      success: true,
      data: {
        order: {
          id: createdOrder.id,
          order_number: createdOrder.order_number,
          total_amount: createdOrder.total_amount,
          currency: createdOrder.currency,
          status: 'processing',
        },
        payment: {
          client_secret: paymentIntent.client_secret,
          payment_intent_id: paymentIntent.id,
          publishable_key: process.env.STRIPE_PUBLISHABLE_KEY,
        },
      },
    });
  } catch (error) {
    throw error;
  }
});

// Get checkout session by order ID (for returning customers)
router.get('/order/:orderId', async (req, res) => {
  try {
    const order = await Order.findById(req.params.orderId);
    
    if (!order) {
      return res.status(404).json({
        success: false,
        error: { message: 'Order not found' },
      });
    }

    // If order already has payment intent, return it
    if (order.payment_intent_id) {
      const { stripe } = await import('../config/stripe.js');
      const paymentIntent = await stripe.paymentIntents.retrieve(order.payment_intent_id);
      
      return res.json({
        success: true,
        data: {
          order: {
            id: order.id,
            order_number: order.order_number,
            total_amount: order.total_amount,
            currency: order.currency,
            status: order.status,
          },
          payment: {
            client_secret: paymentIntent.client_secret,
            payment_intent_id: paymentIntent.id,
            publishable_key: process.env.STRIPE_PUBLISHABLE_KEY,
          },
        },
      });
    }

    // Create new payment intent if order exists but no payment intent
    const { createPaymentIntent } = await import('../services/paymentService.js');
    const paymentIntent = await createPaymentIntent(order, order.currency);
    
    await Order.updateStatus(order.id, 'processing', {
      payment_intent_id: paymentIntent.id,
    });

    res.json({
      success: true,
      data: {
        order: {
          id: order.id,
          order_number: order.order_number,
          total_amount: order.total_amount,
          currency: order.currency,
          status: 'processing',
        },
        payment: {
          client_secret: paymentIntent.client_secret,
          payment_intent_id: paymentIntent.id,
          publishable_key: process.env.STRIPE_PUBLISHABLE_KEY,
        },
      },
    });
  } catch (error) {
    throw error;
  }
});

export default router;

