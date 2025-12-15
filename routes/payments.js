import express from 'express';
import { Order } from '../models/Order.js';
import { Product } from '../models/Product.js';
import { Customer } from '../models/Customer.js';
import { stripe, isValidCurrency, convertToCents } from '../config/stripe.js';
import { validate, validatePayment } from '../middleware/validation.js';
import { createPaymentIntent } from '../services/paymentService.js';
import { generateInvoice } from '../services/invoiceService.js';

const router = express.Router();

// Create payment intent
router.post('/create-intent', async (req, res) => {
  try {
    const { order_id, currency } = req.body;

    if (!isValidCurrency(currency)) {
      return res.status(400).json({
        success: false,
        error: { message: 'Invalid currency. Supported: EUR, USD' },
      });
    }

    const order = await Order.findById(order_id);
    if (!order) {
      return res.status(404).json({
        success: false,
        error: { message: 'Order not found' },
      });
    }

    if (order.status !== 'pending') {
      return res.status(400).json({
        success: false,
        error: { message: 'Order is not in pending status' },
      });
    }

    const paymentIntent = await createPaymentIntent(order, currency);
    
    // Update order with payment intent ID
    await Order.updateStatus(order_id, 'processing', {
      payment_intent_id: paymentIntent.id,
    });

    res.json({
      success: true,
      data: {
        client_secret: paymentIntent.client_secret,
        payment_intent_id: paymentIntent.id,
      },
    });
  } catch (error) {
    throw error;
  }
});

// Confirm payment
router.post('/confirm', validate(validatePayment), async (req, res) => {
  try {
    const { order_id, payment_method_id } = req.body;

    const order = await Order.findById(order_id);
    if (!order) {
      return res.status(404).json({
        success: false,
        error: { message: 'Order not found' },
      });
    }

    if (!order.payment_intent_id) {
      return res.status(400).json({
        success: false,
        error: { message: 'Payment intent not found for this order' },
      });
    }

    // Confirm the payment intent
    const paymentIntent = await stripe.paymentIntents.confirm(
      order.payment_intent_id,
      {
        payment_method: payment_method_id,
      }
    );

    if (paymentIntent.status === 'succeeded') {
      // Update order status
      await Order.updateStatus(order_id, 'completed', {
        payment_intent_id: paymentIntent.id,
        payment_method_id: payment_method_id,
        paid_at: new Date().toISOString(),
      });

      // Update customer record
      await Customer.upsert({
        email: order.customer_email,
        name: order.customer_name,
        phone: order.customer_phone,
        address: order.shipping_address,
        gdpr_consent: order.metadata?.gdpr_consent || false,
        marketing_consent: order.metadata?.marketing_consent || false,
      });

      // Generate invoice
      const invoice = await generateInvoice(order);

      res.json({
        success: true,
        data: {
          order: await Order.findById(order_id),
          invoice,
          payment_intent: paymentIntent,
        },
      });
    } else {
      res.status(400).json({
        success: false,
        error: {
          message: 'Payment not completed',
          status: paymentIntent.status,
        },
      });
    }
  } catch (error) {
    throw error;
  }
});

// Get payment status
router.get('/status/:order_id', async (req, res) => {
  try {
    const order = await Order.findById(req.params.order_id);
    
    if (!order) {
      return res.status(404).json({
        success: false,
        error: { message: 'Order not found' },
      });
    }

    if (!order.payment_intent_id) {
      return res.json({
        success: true,
        data: {
          status: 'no_payment_intent',
          order_status: order.status,
        },
      });
    }

    const paymentIntent = await stripe.paymentIntents.retrieve(
      order.payment_intent_id
    );

    res.json({
      success: true,
      data: {
        payment_status: paymentIntent.status,
        order_status: order.status,
        amount: paymentIntent.amount,
        currency: paymentIntent.currency,
      },
    });
  } catch (error) {
    throw error;
  }
});

export default router;


