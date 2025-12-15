# 🔧 Fix Test Results - Quick Guide

Based on your test results, here's what needs to be fixed:

---

## ✅ **What's Working:**

1. ✅ **Backend Health Check** - Server is running
2. ✅ **API Root** - API is accessible
3. ✅ **Image Upload (S3)** - Uploads working perfectly!

---

## ❌ **What Needs Fixing:**

### **1. Database Authentication Errors**

**Symptoms:**
- Products API: Internal Server Error
- Products Cached: Internal Server Error
- Create Session: Session required

**Fix:**
```bash
# SSH into EC2
ssh -i your-key.pem ubuntu@your-ec2-ip

# Run the fix script
cd /home/ubuntu/backend/aqua-backend
chmod +x scripts/fix-database-auth.sh
./scripts/fix-database-auth.sh

# Or manually:
# Check .env has correct DB_USER and DB_PASSWORD
# Test: psql -U $DB_USER -d nahiara_db -h localhost
# Restart: pm2 restart aqua-backend
```

### **2. Missing Admin Product Routes**

**Symptoms:**
- Product Creation: Not Found - /api/admin/products

**Fix:**
✅ **Already fixed!** I've added the missing routes to `routes/admin.js`:
- `POST /api/admin/products` - Create product
- `GET /api/admin/products` - List products
- `PUT /api/admin/products/:id` - Update product
- `DELETE /api/admin/products/:id` - Delete product

**Deploy:**
```bash
# Pull latest code or copy updated admin.js
cd /home/ubuntu/backend/aqua-backend
git pull  # or manually copy routes/admin.js

# Restart PM2
pm2 restart aqua-backend
```

### **3. Image Retrieval Failing**

**Symptoms:**
- Image Retrieval: Failed to fetch

**Cause:**
- Images uploaded successfully but not publicly accessible
- We removed ACL, so bucket policy is needed

**Fix:**
1. Go to AWS S3 Console → Your bucket (`aquamundi-glb-models`)
2. Permissions → Bucket policy
3. Add policy (see `S3_BUCKET_POLICY_SETUP.md`)
4. Uncheck "Block public access" settings

**Quick Policy:**
```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": "*",
      "Action": "s3:GetObject",
      "Resource": "arn:aws:s3:::aquamundi-glb-models/products/*"
    }
  ]
}
```

### **4. Session Errors (Expected)**

**Symptoms:**
- Create Session: Session required
- Get Session: Session required

**Note:** These are expected if no session exists yet. They should work once database auth is fixed.

### **5. Admin Login (Expected)**

**Symptoms:**
- Admin Endpoint Test: Invalid credentials

**Note:** This is expected if you haven't set admin credentials. Run:
```bash
./scripts/setup-admin.sh
```

---

## 🚀 **Quick Fix Steps:**

### **Step 1: Fix Database (Most Important)**

```bash
cd /home/ubuntu/backend/aqua-backend
./scripts/fix-database-auth.sh
```

### **Step 2: Deploy Updated Admin Routes**

```bash
# Pull latest code
git pull

# Or manually copy routes/admin.js to EC2

# Restart
pm2 restart aqua-backend
```

### **Step 3: Configure S3 Bucket Policy**

1. AWS Console → S3 → Your bucket
2. Add bucket policy (see above)
3. Disable block public access

### **Step 4: Verify**

```bash
# Check logs
pm2 logs aqua-backend --lines 50

# Test endpoints
curl http://localhost:5000/api/products
curl -X POST http://localhost:5000/api/admin/products \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"name":"Test","sku":"TEST-001","type":"book","price_eur":10,"price_usd":12}'
```

---

## 📊 **Expected Results After Fix:**

| Test | Current | After Fix |
|------|---------|-----------|
| Backend Health | ✅ Pass | ✅ Pass |
| API Root | ✅ Pass | ✅ Pass |
| Products API | ❌ Fail | ✅ Pass |
| Create Session | ⚠️ Expected | ✅ Pass |
| Get Session | ⚠️ Expected | ✅ Pass |
| Products Cached | ❌ Fail | ✅ Pass |
| Admin Login | ⚠️ Expected | ✅ Pass |
| Image Upload | ✅ Pass | ✅ Pass |
| Image Retrieval | ❌ Fail | ✅ Pass |
| Product Creation | ❌ Fail | ✅ Pass |

---

## 🎯 **Priority Order:**

1. **Fix Database Auth** (blocks most tests)
2. **Deploy Admin Routes** (enables product creation)
3. **Configure S3 Policy** (enables image retrieval)
4. **Setup Admin Credentials** (enables admin tests)

---

After these fixes, all 10 tests should pass! 🎉

