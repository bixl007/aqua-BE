# API Flow Documentation

## Customer Checkout Flow (No Authentication Required)

This document describes the complete checkout flow for customers without requiring login/authentication.

## Flow Overview

```
1. Browse Products → 2. Add to Cart → 3. Checkout Form → 4. Payment → 5. Confirmation
```

## Step-by-Step API Flow

### Step 1: Browse Products

**Endpoint:** `GET /api/products`

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "id": 1,
      "name": "Nahiara & the Guardians of the Flowers - Volume I",
      "description": "...",
      "sku": "NAHIARA-BOOK-V1",
      "type": "book",
      "price_eur": 29.99,
      "price_usd": 34.99,
      "digital_price_eur": 19.99,
      "digital_price_usd": 24.99,
      "image_url": "/images/book-volume-1.jpg",
      "is_digital": false,
      "stock_quantity": 1000
    }
  ]
}
```

### Step 2: Add to Cart (Frontend Only)

Cart management is handled on the frontend. No API call needed at this stage.

**Cart Structure:**
```javascript
{
  items: [
    {
      product_id: 1,
      quantity: 1,
      is_digital: false  // or true for digital version
    }
  ],
  currency: "eur"  // or "usd"
}
```

### Step 3: Checkout - Create Order & Payment Intent

**Endpoint:** `POST /api/checkout`

**Request Body:**
```json
{
  "customer_email": "customer@example.com",
  "customer_name": "John Doe",
  "customer_phone": "+34 123 456 789",
  "shipping_address": {
    "street": "123 Main Street",
    "city": "Las Palmas",
    "postal_code": "35001",
    "country": "Spain",
    "state": "Canary Islands"
  },
  "billing_address": {
    "street": "123 Main Street",
    "city": "Las Palmas",
    "postal_code": "35001",
    "country": "Spain"
  },
  "currency": "eur",
  "items": [
    {
      "product_id": 1,
      "quantity": 1,
      "is_digital": false
    }
  ],
  "gdpr_consent": true,
  "marketing_consent": false
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "order": {
      "id": 123,
      "order_number": "NAHIARA-1234567890-ABC12345",
      "total_amount": 29.99,
      "currency": "eur",
      "status": "processing"
    },
    "payment": {
      "client_secret": "pi_xxxxx_secret_xxxxx",
      "payment_intent_id": "pi_xxxxx",
      "publishable_key": "pk_test_xxxxx"
    }
  }
}
```

### Step 4: Process Payment with Stripe

**Frontend Implementation:**

```javascript
// Using Stripe.js
const stripe = Stripe(response.data.payment.publishable_key);
const { error, paymentIntent } = await stripe.confirmCardPayment(
  response.data.payment.client_secret,
  {
    payment_method: {
      card: cardElement,
      billing_details: {
        name: customerName,
        email: customerEmail,
        address: billingAddress
      }
    }
  }
);

if (error) {
  // Handle error
} else if (paymentIntent.status === 'succeeded') {
  // Payment successful - webhook will update order
  // Redirect to success page
}
```

### Step 5: Payment Confirmation

**Option A: Webhook (Recommended)**
- Stripe sends webhook to `/api/webhooks/stripe`
- Backend automatically:
  - Updates order status to "completed"
  - Generates PDF invoice
  - Sends invoice email to customer

**Option B: Poll Payment Status**
**Endpoint:** `GET /api/payments/status/:order_id`

**Response:**
```json
{
  "success": true,
  "data": {
    "payment_status": "succeeded",
    "order_status": "completed",
    "amount": 2999,
    "currency": "eur"
  }
}
```

### Step 6: View Order & Invoice

**Get Order:**
**Endpoint:** `GET /api/orders/number/:orderNumber`

**Response:**
```json
{
  "success": true,
  "data": {
    "id": 123,
    "order_number": "NAHIARA-1234567890-ABC12345",
    "customer_email": "customer@example.com",
    "customer_name": "John Doe",
    "total_amount": 29.99,
    "currency": "eur",
    "status": "completed",
    "items": [...],
    "created_at": "2025-01-15T10:30:00Z"
  }
}
```

**Get Invoice:**
**Endpoint:** `GET /api/invoices/order/:orderId?email=customer@example.com`

**Response:** PDF file download

## Complete Frontend Flow Example

```javascript
// 1. Get products
const products = await fetch('/api/products').then(r => r.json());

// 2. User adds items to cart (frontend state)

// 3. User fills checkout form and submits
const checkoutData = {
  customer_email: formData.email,
  customer_name: formData.name,
  customer_phone: formData.phone,
  shipping_address: {
    street: formData.street,
    city: formData.city,
    postal_code: formData.postalCode,
    country: formData.country
  },
  billing_address: formData.billingAddress || formData.shippingAddress,
  currency: selectedCurrency, // "eur" or "usd"
  items: cartItems.map(item => ({
    product_id: item.product_id,
    quantity: item.quantity,
    is_digital: item.is_digital
  })),
  gdpr_consent: true,
  marketing_consent: formData.marketingConsent || false
};

// 4. Create checkout session
const response = await fetch('/api/checkout', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(checkoutData)
});

const { order, payment } = await response.json();

// 5. Process payment with Stripe
const stripe = Stripe(payment.publishable_key);
const { error, paymentIntent } = await stripe.confirmCardPayment(
  payment.client_secret,
  {
    payment_method: {
      card: cardElement,
      billing_details: {
        name: checkoutData.customer_name,
        email: checkoutData.customer_email
      }
    }
  }
);

if (paymentIntent.status === 'succeeded') {
  // Redirect to success page with order number
  window.location.href = `/order-success?order=${order.order_number}`;
}
```

## Error Handling

### Common Errors

**400 - Validation Error:**
```json
{
  "success": false,
  "error": {
    "message": "Validation error",
    "details": [
      {
        "field": "customer_email",
        "message": "Valid email is required"
      }
    ]
  }
}
```

**400 - Insufficient Stock:**
```json
{
  "success": false,
  "error": {
    "message": "Insufficient stock for Product Name"
  }
}
```

**404 - Product Not Found:**
```json
{
  "success": false,
  "error": {
    "message": "Product 123 not found"
  }
}
```

## Notes

- **No authentication required** for customers
- **GDPR consent is mandatory** - order will be rejected without it
- **Currency** must be either "eur" or "usd"
- **Payment intent** is created automatically during checkout
- **Invoice** is generated automatically after successful payment
- **Email** with invoice is sent automatically (if SMTP configured)

## Testing

### Test Cards (Stripe Test Mode)

- **Success:** `4242 4242 4242 4242`
- **Decline:** `4000 0000 0000 0002`
- **3D Secure:** `4000 0025 0000 3155`

### Test Flow

1. Get products: `curl http://localhost:5000/api/products`
2. Create checkout: `curl -X POST http://localhost:5000/api/checkout -H "Content-Type: application/json" -d @checkout.json`
3. Use Stripe test card in frontend
4. Verify webhook received order update



