# 🔐 Admin Setup Guide

Complete guide for setting up admin authentication on your EC2 backend.

---

## 🎯 Overview

The admin system uses **environment-based authentication** with JWT tokens. Admin credentials are stored in your `.env` file.

---

## 🚀 Quick Setup on EC2

### **Step 1: SSH into EC2**

```bash
ssh -i your-key.pem ubuntu@your-ec2-ip
```

### **Step 2: Edit .env File**

```bash
cd /home/ubuntu/backend/aqua-backend
nano .env
```

### **Step 3: Add/Update Admin Credentials**

Add these lines to your `.env` file (or update if they exist):

```bash
# Admin Credentials
ADMIN_EMAIL=admin@aquamundi.org
ADMIN_PASSWORD=YourVerySecurePassword123!

# JWT Secret (if not already set)
JWT_SECRET=your_super_secure_jwt_secret_minimum_32_characters_long
JWT_EXPIRES_IN=7d
```

**Important Security Notes:**
- ⚠️ Use a **strong password** (minimum 12 characters, mix of letters, numbers, symbols)
- ⚠️ Never commit `.env` to Git
- ⚠️ Change the default password immediately
- ⚠️ Use a unique JWT_SECRET (generate with `openssl rand -base64 32`)

### **Step 4: Generate Secure JWT Secret**

```bash
# Generate a random JWT secret
openssl rand -base64 32

# Copy the output and paste it as JWT_SECRET in .env
```

### **Step 5: Secure the .env File**

```bash
# Set proper permissions (only owner can read/write)
chmod 600 .env

# Verify permissions
ls -la .env
# Should show: -rw------- (600)
```

### **Step 6: Restart PM2**

```bash
pm2 restart aqua-backend

# Check logs for any errors
pm2 logs aqua-backend --lines 20
```

---

## 🧪 Test Admin Login

### **Method 1: Using curl**

```bash
# Test admin login
curl -X POST https://backend.aquamundi.org/api/admin/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "admin@aquamundi.org",
    "password": "YourVerySecurePassword123!"
  }'

# Expected response:
# {
#   "success": true,
#   "data": {
#     "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
#     "user": {
#       "email": "admin@aquamundi.org",
#       "isAdmin": true
#     }
#   }
# }
```

### **Method 2: Using Frontend Admin Dashboard**

1. Navigate to: `https://yourdomain.com/admin/login`
2. Enter your admin email and password
3. You should be logged in and redirected to the dashboard

### **Method 3: Update Test Page**

The test page needs to use actual credentials. Update it to:

```javascript
// In your test page, use real credentials
const adminTest = async () => {
  const response = await fetch('https://backend.aquamundi.org/api/admin/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'admin@aquamundi.org',
      password: 'YourVerySecurePassword123!'
    })
  });
  return response.json();
};
```

---

## 🔑 Admin API Endpoints

Once logged in, you get a JWT token. Use it for protected endpoints:

### **Login**
```bash
POST /api/admin/login
Body: { "email": "admin@aquamundi.org", "password": "your_password" }
```

### **Get All Orders** (Requires Auth)
```bash
GET /api/admin/orders
Headers: { "Authorization": "Bearer YOUR_JWT_TOKEN" }
```

### **Update Order Status** (Requires Auth)
```bash
PATCH /api/admin/orders/:id
Headers: { "Authorization": "Bearer YOUR_JWT_TOKEN" }
Body: { "status": "completed" }
```

### **Get All Customers** (Requires Auth)
```bash
GET /api/admin/customers
Headers: { "Authorization": "Bearer YOUR_JWT_TOKEN" }
```

### **Delete Customer - GDPR** (Requires Auth)
```bash
DELETE /api/admin/customers/:email
Headers: { "Authorization": "Bearer YOUR_JWT_TOKEN" }
```

### **Manage Products** (Requires Auth)
```bash
GET /api/admin/products
POST /api/admin/products
PUT /api/admin/products/:id
DELETE /api/admin/products/:id
Headers: { "Authorization": "Bearer YOUR_JWT_TOKEN" }
```

---

## 🛠️ Complete .env Template

Here's a complete `.env` template with all required fields:

```bash
# ============================================
# SERVER CONFIGURATION
# ============================================
NODE_ENV=production
PORT=5000

# ============================================
# DATABASE CONFIGURATION
# ============================================
DB_HOST=localhost
DB_PORT=5432
DB_NAME=nahiara_db
DB_USER=aquabackend
DB_PASSWORD=your_db_password_here
DB_SSL=false

# ============================================
# REDIS CONFIGURATION
# ============================================
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=
REDIS_DB=0

# ============================================
# JWT AUTHENTICATION
# ============================================
JWT_SECRET=generated_secret_from_openssl_rand_base64_32
JWT_EXPIRES_IN=7d

# ============================================
# ADMIN CREDENTIALS
# ============================================
ADMIN_EMAIL=admin@aquamundi.org
ADMIN_PASSWORD=YourVerySecurePassword123!

# ============================================
# STRIPE CONFIGURATION
# ============================================
STRIPE_SECRET_KEY=sk_test_your_stripe_key
STRIPE_PUBLISHABLE_KEY=pk_test_your_stripe_key
STRIPE_WEBHOOK_SECRET=whsec_your_webhook_secret

# ============================================
# CORS CONFIGURATION
# ============================================
ALLOWED_ORIGINS=https://www.aquamundi.org,https://backend.aquamundi.org

# ============================================
# EMAIL CONFIGURATION
# ============================================
RESEND_API_KEY=re_your_resend_api_key
FROM_EMAIL=orders@aquamundi.org
FROM_NAME=AquaMundi Orders

# ============================================
# APPLICATION URLS
# ============================================
FRONTEND_URL=https://www.aquamundi.org
API_URL=https://backend.aquamundi.org
```

---

## 🔒 Security Best Practices

### **1. Strong Passwords**
- Minimum 12 characters
- Mix of uppercase, lowercase, numbers, and symbols
- Don't use common words or patterns
- Use a password manager

### **2. JWT Secret**
- Generate with: `openssl rand -base64 32`
- Never use the example value
- Keep it long and random

### **3. File Permissions**
```bash
# Secure .env file
chmod 600 .env

# Verify
ls -la .env
# Should show: -rw------- (600)
```

### **4. Regular Password Rotation**
- Change admin password every 90 days
- Regenerate JWT secret periodically
- Revoke old tokens when needed

### **5. Access Logging**
```bash
# Monitor admin access
pm2 logs aqua-backend | grep "admin"

# Check for failed login attempts
pm2 logs aqua-backend | grep "Invalid credentials"
```

---

## 🐛 Troubleshooting

### **Issue: "Invalid credentials" error**

**Possible causes:**
1. Wrong email or password
2. .env file not updated
3. PM2 not restarted after .env changes

**Solution:**
```bash
# Check .env values
cat .env | grep ADMIN

# Restart PM2 to load new .env
pm2 restart aqua-backend

# Test with curl
curl -X POST http://localhost:5000/api/admin/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@aquamundi.org","password":"YourPassword"}'
```

### **Issue: "JWT Secret not defined"**

**Solution:**
```bash
# Generate JWT secret
openssl rand -base64 32

# Add to .env
nano .env
# Add line: JWT_SECRET=your_generated_secret

# Restart
pm2 restart aqua-backend
```

### **Issue: Token expired**

**Solution:**
```bash
# Tokens expire after 7 days by default
# Simply log in again to get a new token

# To change expiry, update .env:
JWT_EXPIRES_IN=30d  # For 30 days
```

---

## 📊 Testing Checklist

- [ ] `.env` file has `ADMIN_EMAIL` and `ADMIN_PASSWORD`
- [ ] `.env` file has `JWT_SECRET` (generated with openssl)
- [ ] `.env` file permissions set to 600
- [ ] PM2 restarted after .env changes
- [ ] Admin login returns JWT token
- [ ] Protected endpoints work with token
- [ ] Invalid credentials are rejected
- [ ] Frontend admin dashboard can log in

---

## 🎯 Quick Commands

```bash
# Generate JWT secret
openssl rand -base64 32

# Update .env
nano /home/ubuntu/backend/aqua-backend/.env

# Secure .env
chmod 600 /home/ubuntu/backend/aqua-backend/.env

# Restart PM2
pm2 restart aqua-backend

# Test login
curl -X POST https://backend.aquamundi.org/api/admin/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@aquamundi.org","password":"YourPassword"}'

# Check logs
pm2 logs aqua-backend --lines 50
```

---

## 📞 Need Help?

1. **Check logs**: `pm2 logs aqua-backend | grep admin`
2. **Verify .env**: `cat .env | grep -E "ADMIN|JWT"`
3. **Test locally**: `curl -X POST http://localhost:5000/api/admin/login ...`
4. **Check PM2 status**: `pm2 status`

---

## ✅ Success Indicators

When admin is properly configured, you should see:

- ✅ Login endpoint returns JWT token
- ✅ Token can be used for protected endpoints
- ✅ Frontend admin dashboard works
- ✅ Test page admin test passes
- ✅ No "Invalid credentials" errors in logs

---

Your admin system is now secure and ready to use! 🎉

