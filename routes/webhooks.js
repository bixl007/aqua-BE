import express from 'express';
import { stripe } from '../config/stripe.js';
import { Order } from '../models/Order.js';
import { generateInvoice } from '../services/invoiceService.js';
import { sendInvoiceEmail, sendOrderConfirmation } from '../services/emailService.js';

const router = express.Router();

// Stripe webhook endpoint
router.post('/stripe', express.raw({ type: 'application/json' }), async (req, res) => {
  const sig = req.headers['stripe-signature'];
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  let event;

  try {
    event = stripe.webhooks.constructEvent(req.body, sig, webhookSecret);
  } catch (err) {
    console.error('Webhook signature verification failed:', err.message);
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  try {
    // Handle the event
    switch (event.type) {
      case 'payment_intent.succeeded':
        await handlePaymentSuccess(event.data.object);
        break;

      case 'payment_intent.payment_failed':
        await handlePaymentFailed(event.data.object);
        break;

      case 'charge.refunded':
        await handleRefund(event.data.object);
        break;

      default:
        console.log(`Unhandled event type: ${event.type}`);
    }

    res.json({ received: true });
  } catch (error) {
    console.error('Webhook handler error:', error);
    res.status(500).json({ error: 'Webhook handler failed' });
  }
});

// Handle successful payment
async function handlePaymentSuccess(paymentIntent) {
  try {
    const order = await Order.findByPaymentIntentId(paymentIntent.id);
    
    if (!order) {
      console.error(`Order not found for payment intent: ${paymentIntent.id}`);
      return;
    }

    // Update order status
    await Order.updateStatus(order.id, 'completed', {
      payment_intent_id: paymentIntent.id,
      paid_at: new Date().toISOString(),
      stripe_charge_id: paymentIntent.latest_charge,
    });

    // Send order confirmation email
    await sendOrderConfirmation(order.customer_email, order);

    // Generate and send invoice
    const invoice = await generateInvoice(order);
    
    if (invoice && invoice.pdf_url) {
      await sendInvoiceEmail(order.customer_email, invoice, order);
    }

    console.log(`Order ${order.order_number} completed successfully`);
  } catch (error) {
    console.error('Error handling payment success:', error);
    throw error;
  }
}

// Handle failed payment
async function handlePaymentFailed(paymentIntent) {
  try {
    const order = await Order.findByPaymentIntentId(paymentIntent.id);
    
    if (!order) {
      console.error(`Order not found for payment intent: ${paymentIntent.id}`);
      return;
    }

    await Order.updateStatus(order.id, 'failed', {
      payment_intent_id: paymentIntent.id,
      failure_reason: paymentIntent.last_payment_error?.message || 'Payment failed',
    });

    console.log(`Order ${order.order_number} payment failed`);
  } catch (error) {
    console.error('Error handling payment failure:', error);
    throw error;
  }
}

// Handle refund
async function handleRefund(charge) {
  try {
    const paymentIntentId = charge.payment_intent;
    const order = await Order.findByPaymentIntentId(paymentIntentId);
    
    if (!order) {
      console.error(`Order not found for payment intent: ${paymentIntentId}`);
      return;
    }

    await Order.updateStatus(order.id, 'refunded', {
      refund_id: charge.id,
      refund_amount: charge.amount_refunded,
      refunded_at: new Date().toISOString(),
    });

    console.log(`Order ${order.order_number} refunded`);
  } catch (error) {
    console.error('Error handling refund:', error);
    throw error;
  }
}

export default router;

