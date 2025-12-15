# Nahiara Order & Payment Platform Backend

Backend API for the International Association for the Defense of Flowers - Order and Payment System.

## Features

- ✅ **Stripe Payment Integration** - Secure payment processing with multi-currency support (EUR, USD)
- ✅ **Order Management** - Complete order lifecycle management
- ✅ **PDF Invoice Generation** - Automatic invoice/receipt generation after transactions
- ✅ **GDPR Compliance** - Data protection and privacy compliance
- ✅ **Admin Dashboard API** - Order management and customer records
- ✅ **Product Catalog** - Book and Card Game products with digital/physical variants
- ✅ **Webhook Support** - Stripe webhook integration for payment events
- ✅ **Email Notifications** - Automatic invoice delivery via email

## Tech Stack

- **Node.js** with Express.js
- **PostgreSQL** database (AWS RDS compatible)
- **Stripe** for payment processing
- **PDFKit** for invoice generation
- **JWT** for authentication
- **Nodemailer** for email delivery

## Prerequisites

- Node.js >= 18.0.0
- PostgreSQL database
- Stripe account (test or live keys)
- SMTP email server (optional, for invoice emails)

## Installation

1. **Clone and navigate to backend directory:**
   ```bash
   cd backed
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Set up environment variables:**
   ```bash
   cp .env.example .env
   ```
   
   Edit `.env` with your configuration:
   - Database credentials
   - Stripe API keys
   - Email SMTP settings
   - JWT secret
   - Admin credentials

4. **Set up database:**
   ```bash
   # Create PostgreSQL database
   createdb nahiara_db
   
   # Run migrations
   npm run migrate
   
   # Seed initial products
   npm run seed
   ```

## Configuration

### Environment Variables

Key environment variables:

- `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` - Database configuration
- `STRIPE_SECRET_KEY`, `STRIPE_PUBLISHABLE_KEY` - Stripe API keys
- `STRIPE_WEBHOOK_SECRET` - Stripe webhook secret (for production)
- `JWT_SECRET` - Secret key for JWT tokens
- `ADMIN_EMAIL`, `ADMIN_PASSWORD` - Admin login credentials
- `SMTP_*` - Email server configuration
- `ALLOWED_ORIGINS` - CORS allowed origins (comma-separated)

### Stripe Setup

1. Create a Stripe account at https://stripe.com
2. Get your API keys from the Stripe Dashboard
3. For webhooks (production):
   - Set up webhook endpoint: `https://your-domain.com/api/webhooks/stripe`
   - Copy the webhook signing secret to `STRIPE_WEBHOOK_SECRET`

## Running the Server

### Development
```bash
npm run dev
```

### Production
```bash
npm start
```

Server runs on `http://localhost:5000` by default.

## API Endpoints

### Products
- `GET /api/products` - Get all products
- `GET /api/products/:id` - Get product by ID
- `POST /api/products` - Create product (Admin)
- `PUT /api/products/:id` - Update product (Admin)
- `DELETE /api/products/:id` - Delete product (Admin)

### Checkout (Recommended for Customer Flow)
- `POST /api/checkout` - Create order and payment intent (No auth required)
- `GET /api/checkout/order/:orderId` - Get checkout session by order ID

### Orders
- `POST /api/orders` - Create order (Direct API use)
- `GET /api/orders/:id` - Get order by ID
- `GET /api/orders/number/:orderNumber` - Get order by order number
- `GET /api/orders/customer/:email` - Get orders by customer email
- `GET /api/orders` - Get all orders (Admin)
- `PATCH /api/orders/:id/status` - Update order status (Admin)

### Payments
- `POST /api/payments/create-intent` - Create payment intent (Legacy)
- `POST /api/payments/confirm` - Confirm payment (Legacy)
- `GET /api/payments/status/:order_id` - Get payment status

### Invoices
- `GET /api/invoices/:invoiceNumber` - Download invoice PDF
- `GET /api/invoices/order/:orderId` - Get invoice by order ID

### Admin
- `POST /api/admin/login` - Admin login
- `GET /api/admin/dashboard` - Dashboard statistics
- `GET /api/admin/customers` - Get all customers
- `GET /api/admin/customers/:email` - Get customer details
- `DELETE /api/admin/customers/:email` - Delete customer (GDPR)

### Webhooks
- `POST /api/webhooks/stripe` - Stripe webhook endpoint

## Database Schema

### Products
- Book (Volume I) - Physical and Digital
- Card Game - Physical only

### Orders
- Order tracking with status: pending, processing, completed, cancelled, failed, refunded
- Multi-currency support (EUR, USD)
- Customer information and addresses

### Customers
- GDPR consent tracking
- Marketing consent
- Data deletion support (right to be forgotten)

### Invoices
- Automatic PDF generation
- Email delivery
- Access control

## Payment Flow (No Authentication Required)

1. **Browse Products** - `GET /api/products` - Customer views available products
2. **Add to Cart** - Frontend manages cart (no API call)
3. **Checkout** - `POST /api/checkout` - Customer provides:
   - Name, email, phone
   - Full shipping address
   - Billing address (optional, uses shipping if not provided)
   - GDPR consent (required)
   - Cart items
   - Returns: Order + Payment Intent
4. **Process Payment** - Frontend uses Stripe.js with payment intent
5. **Webhook Processing** - Stripe webhook automatically:
   - Updates order status to "completed"
   - Generates PDF invoice
   - Sends invoice email to customer
6. **View Order** - `GET /api/orders/number/:orderNumber` - Customer can view order details

See [API_FLOW.md](./API_FLOW.md) for detailed flow documentation.

## GDPR Compliance

- ✅ GDPR consent required for orders
- ✅ Customer data deletion (right to be forgotten)
- ✅ Data access logging
- ✅ Secure data handling
- ✅ SSL encryption (configured at server level)

## Security Features

- Helmet.js for security headers
- CORS configuration
- Rate limiting
- Input validation
- JWT authentication
- SQL injection protection (parameterized queries)
- XSS protection

## Testing

### Test Stripe Payments

Use Stripe test cards:
- Success: `4242 4242 4242 4242`
- Decline: `4000 0000 0000 0002`
- 3D Secure: `4000 0025 0000 3155`

### Test Webhooks Locally

Use Stripe CLI:
```bash
stripe listen --forward-to localhost:5000/api/webhooks/stripe
```

## Deployment (AWS)

### Recommended AWS Services

1. **EC2** or **Elastic Beanstalk** - Application hosting
2. **RDS PostgreSQL** - Database
3. **S3** - Invoice storage (optional)
4. **CloudFront** - CDN for static assets
5. **Route 53** - DNS
6. **ACM** - SSL certificates

### Environment Setup

1. Set up RDS PostgreSQL instance
2. Configure security groups
3. Set environment variables in deployment platform
4. Set up SSL certificates
5. Configure domain and DNS
6. Set up Stripe webhooks for production

## Support

For issues or questions:
- Email: partnerships@asociacionnahiara.org
- Phone: +34 625 50 18 67

## License

Copyright © 2025 International Association for the Defense of Flowers Proveneya & Nahiara

