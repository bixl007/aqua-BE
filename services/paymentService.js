import { stripe, convertToCents } from '../config/stripe.js';

export async function createPaymentIntent(order, currency) {
  try {
    const amountInCents = convertToCents(order.total_amount, currency);

    const paymentIntent = await stripe.paymentIntents.create({
      amount: amountInCents,
      currency: currency.toLowerCase(),
      metadata: {
        order_id: order.id.toString(),
        order_number: order.order_number,
        customer_email: order.customer_email,
      },
      automatic_payment_methods: {
        enabled: true,
      },
      description: `Order ${order.order_number} - International Association for the Defense of Flowers`,
    });

    return paymentIntent;
  } catch (error) {
    console.error('Error creating payment intent:', error);
    throw error;
  }
}

export async function createRefund(paymentIntentId, amount = null) {
  try {
    const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId);
    
    const refundParams = {
      payment_intent: paymentIntentId,
    };

    if (amount) {
      refundParams.amount = convertToCents(amount, paymentIntent.currency);
    }

    const refund = await stripe.refunds.create(refundParams);
    return refund;
  } catch (error) {
    console.error('Error creating refund:', error);
    throw error;
  }
}


