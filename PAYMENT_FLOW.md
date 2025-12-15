# Payment Flow Documentation

## Complete Payment Flow After User Pays

### Step-by-Step Flow

```
1. User fills checkout form
   ↓
2. Frontend calls POST /api/checkout
   ↓
3. Backend creates order + payment intent
   ↓
4. Frontend receives payment intent (client_secret)
   ↓
5. User enters card details in Stripe Elements
   ↓
6. Frontend calls stripe.confirmCardPayment()
   ↓
7. Stripe processes payment
   ↓
8. Stripe sends webhook to backend (/api/webhooks/stripe)
   ↓
9. Backend webhook handler:
   - Updates order status to "completed"
   - Generates PDF invoice
   - Sends order confirmation email
   - Sends invoice email with PDF attachment
   ↓
10. Frontend receives payment result
   ↓
11. Frontend redirects to success page
   ↓
12. Success page shows order confirmation
```

## Detailed Flow

### 1. Checkout (Frontend)
- User fills form: name, email, address, etc.
- Frontend calls `POST /api/checkout`
- Receives: `{ order, payment: { client_secret, payment_intent_id, publishable_key } }`

### 2. Payment Processing (Frontend)
- Frontend loads Stripe.js with `publishable_key`
- User enters card details
- Frontend calls `stripe.confirmCardPayment(client_secret, { payment_method })`
- Stripe processes payment

### 3. Webhook (Backend - Automatic)
- Stripe sends `payment_intent.succeeded` event to `/api/webhooks/stripe`
- Backend handler:
  ```javascript
  - Updates order.status = 'completed'
  - Generates PDF invoice
  - Sends order confirmation email
  - Sends invoice email with PDF
  ```

### 4. Payment Result (Frontend)
- Stripe returns payment result:
  ```javascript
  {
    paymentIntent: {
      status: 'succeeded' | 'requires_action' | 'failed'
    }
  }
  ```

### 5. Success Page (Frontend)
- If `status === 'succeeded'`:
  - Redirect to `/order-success?order=ORDER_NUMBER`
  - Show order confirmation
  - Display order details
  - Show download invoice link

## Frontend Implementation

### Payment Page Flow
```javascript
// After checkout
const { order, payment } = await checkoutAPI.create(checkoutData);

// Initialize Stripe
const stripe = Stripe(payment.publishable_key);

// Confirm payment
const result = await stripe.confirmCardPayment(
  payment.client_secret,
  {
    payment_method: {
      card: cardElement,
      billing_details: {
        name: customerName,
        email: customerEmail
      }
    }
  }
);

// Handle result
if (result.paymentIntent.status === 'succeeded') {
  // Redirect to success page
  router.push(`/order-success?order=${order.order_number}`);
} else if (result.error) {
  // Show error
  setError(result.error.message);
}
```

### Success Page
- Fetch order by order number
- Display order details
- Show invoice download link
- Show email confirmation message

## Backend Webhook Events

### payment_intent.succeeded
- Order status → `completed`
- Generate invoice
- Send confirmation email
- Send invoice email

### payment_intent.payment_failed
- Order status → `failed`
- Log error

### charge.refunded
- Order status → `refunded`
- Send refund notification email

## Testing

### Test Cards (Stripe Test Mode)
- Success: `4242 4242 4242 4242`
- Decline: `4000 0000 0000 0002`
- 3D Secure: `4000 0025 0000 3155`

### Test Webhook Locally
```bash
stripe listen --forward-to localhost:5000/api/webhooks/stripe
```
