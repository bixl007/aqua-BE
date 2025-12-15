# Quick Start Guide

Get the Nahiara backend running locally in 5 minutes.

## Prerequisites

- Node.js 18+ installed
- PostgreSQL installed and running
- Stripe account (test mode is fine)

## Steps

### 1. Install Dependencies

```bash
cd backed
npm install
```

### 2. Set Up Database

```bash
# Create database
createdb nahiara_db

# Or using psql
psql -U postgres
CREATE DATABASE nahiara_db;
\q
```

### 3. Configure Environment

```bash
# Copy example env file
cp .env.example .env

# Edit .env with your settings
nano .env
```

**Minimum required settings:**
```env
DB_HOST=localhost
DB_PORT=5432
DB_NAME=nahiara_db
DB_USER=postgres
DB_PASSWORD=your_password
STRIPE_SECRET_KEY=sk_test_your_key
STRIPE_PUBLISHABLE_KEY=pk_test_your_key
JWT_SECRET=any_random_string
ADMIN_EMAIL=admin@test.com
ADMIN_PASSWORD=test123
```

### 4. Run Migrations

```bash
npm run migrate
```

### 5. Seed Products

```bash
npm run seed
```

### 6. Start Server

```bash
npm run dev
```

Server should be running on `http://localhost:5000`

## Test It

### 1. Health Check
```bash
curl http://localhost:5000/health
```

### 2. Get Products
```bash
curl http://localhost:5000/api/products
```

### 3. Admin Login
```bash
curl -X POST http://localhost:5000/api/admin/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@test.com","password":"test123"}'
```

## Next Steps

- Read the full [README.md](./README.md) for API documentation
- Check [DEPLOYMENT.md](./DEPLOYMENT.md) for AWS deployment
- Test payment flow with Stripe test cards

## Troubleshooting

**Database connection error:**
- Verify PostgreSQL is running: `pg_isready`
- Check database credentials in `.env`
- Ensure database exists: `psql -l`

**Port already in use:**
- Change `PORT` in `.env`
- Or kill process using port 5000

**Stripe errors:**
- Verify Stripe keys are correct
- Use test keys for development
- Check Stripe dashboard for errors

## Support

Email: partnerships@asociacionnahiara.org


