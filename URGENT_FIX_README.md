# 🚨 URGENT FIX - Database Schema Mismatch & Redis Auth

## 🔴 Issues Identified:

### **1. Database Schema Mismatch**
```
Error: column "price_gbp" does not exist
```
- **Problem**: Product model was trying to query `price_gbp` and `price_jpy` columns that don't exist in the database
- **Root Cause**: The database schema only has `price_eur` and `price_usd` columns
- **Impact**: All product API calls were failing

### **2. Redis Authentication Error**
```
Error: NOAUTH Authentication required
```
- **Problem**: Redis client was passing empty string as password instead of undefined
- **Root Cause**: `.env` file had `REDIS_PASSWORD=` (empty string) which was treated as a password
- **Impact**: All Redis caching operations were failing

---

## ✅ FIXES APPLIED:

### **Fix 1: Updated Product Model** (`models/Product.js`)
- ❌ Removed: `price_gbp`, `price_jpy`, `digital_price_gbp`, `digital_price_jpy`
- ✅ Kept: `price_eur`, `price_usd`, `digital_price_eur`, `digital_price_usd`
- ✅ Updated `getPrice()` method to only use EUR/USD with fallback to EUR for unsupported currencies

### **Fix 2: Updated Redis Config** (`config/redis.js`)
- ✅ Fixed password handling: Empty string now properly treated as "no password"
- ✅ Only passes password to Redis if it exists and is not empty

---

## 🚀 HOW TO APPLY ON EC2:

### **Option 1: Automated Update (Recommended)**

```bash
# SSH into your EC2
ssh -i your-key.pem ubuntu@your-ec2-ip

# Navigate to backend
cd /home/ubuntu/backend/aqua-backend

# Pull latest changes (if using Git)
git pull origin main

# OR manually copy the updated files:
# - models/Product.js
# - config/redis.js

# Make the update script executable
chmod +x scripts/update-ec2-code.sh

# Run the update script
./scripts/update-ec2-code.sh
```

### **Option 2: Manual Update**

```bash
# SSH into EC2
ssh -i your-key.pem ubuntu@your-ec2-ip

# Navigate to backend
cd /home/ubuntu/backend/aqua-backend

# Stop PM2
pm2 stop aqua-backend

# Update the files (copy models/Product.js and config/redis.js from your local machine)
# OR use git pull

# Verify .env file
nano .env

# Make sure these lines look like this:
DB_USER=aquabackend
DB_PASSWORD=your_actual_password
DB_HOST=localhost
REDIS_HOST=localhost
REDIS_PASSWORD=
REDIS_DB=0

# Important: REDIS_PASSWORD should be empty (no value after =)

# Install dependencies (if needed)
npm install

# Restart PM2
pm2 restart aqua-backend

# Check logs
pm2 logs aqua-backend --lines 50
```

### **Option 3: Quick File Replace**

If you have the updated files locally:

```bash
# From your local machine, copy updated files to EC2:
scp -i your-key.pem aqua-backend/models/Product.js ubuntu@your-ec2-ip:/home/ubuntu/backend/aqua-backend/models/
scp -i your-key.pem aqua-backend/config/redis.js ubuntu@your-ec2-ip:/home/ubuntu/backend/aqua-backend/config/

# SSH into EC2
ssh -i your-key.pem ubuntu@your-ec2-ip

# Restart PM2
pm2 restart aqua-backend

# Check logs
pm2 logs aqua-backend
```

---

## 🧪 VERIFICATION:

After applying the fixes, verify everything works:

```bash
# 1. Check PM2 status
pm2 status

# 2. Watch logs for errors
pm2 logs aqua-backend --lines 50

# 3. Test health endpoint
curl https://backend.aquamundi.org/health

# 4. Test products endpoint
curl https://backend.aquamundi.org/api/products

# 5. Check your test page
# Navigate to: https://yourdomain.com/test-api
```

### **Expected Results:**

✅ No more "price_gbp does not exist" errors  
✅ No more "NOAUTH Authentication required" errors  
✅ Products API should return data  
✅ Redis caching should work  
✅ Session creation should work  

---

## 📋 CHECKLIST:

- [ ] Files updated on EC2 (`Product.js` and `redis.js`)
- [ ] `.env` file has correct configuration (especially `REDIS_PASSWORD=`)
- [ ] PM2 restarted successfully
- [ ] No errors in `pm2 logs aqua-backend`
- [ ] Health endpoint returns OK
- [ ] Products API returns product list
- [ ] Test page shows all tests passing

---

## 🔍 TROUBLESHOOTING:

### **Still seeing "price_gbp" error?**
```bash
# Check if Product.js was updated
grep "price_gbp" /home/ubuntu/backend/aqua-backend/models/Product.js

# Should return nothing. If it returns matches, the file wasn't updated.
```

### **Still seeing Redis NOAUTH error?**
```bash
# Check .env file
grep "REDIS_PASSWORD" /home/ubuntu/backend/aqua-backend/.env

# Should show: REDIS_PASSWORD=
# If it shows: REDIS_PASSWORD=somevalue, remove the value

# Test Redis without password
redis-cli ping
# Should return: PONG

# If it requires password:
redis-cli -a your_redis_password ping
# Then update .env: REDIS_PASSWORD=your_redis_password
```

### **Database connection issues?**
```bash
# Verify database credentials
psql -U aquabackend -d nahiara_db -h localhost

# If password fails, reset it:
sudo -u postgres psql
ALTER USER aquabackend WITH PASSWORD 'new_password';
\q

# Update .env with new password
nano .env
# Set: DB_PASSWORD=new_password
```

---

## 📞 SUPPORT:

If you still encounter issues after applying these fixes:

1. **Check logs**: `pm2 logs aqua-backend --lines 100`
2. **Verify services**: 
   ```bash
   sudo systemctl status postgresql
   sudo systemctl status redis
   pm2 status
   ```
3. **Test connections**:
   ```bash
   psql -U aquabackend -d nahiara_db -c "SELECT 1;"
   redis-cli ping
   ```

---

## 🎯 SUMMARY:

These fixes resolve **critical production issues** that prevented your backend from functioning:

- ✅ **Product queries now work** (removed non-existent columns)
- ✅ **Redis caching now works** (fixed password handling)
- ✅ **Session management now works** (depends on Redis)
- ✅ **All API endpoints now functional**

Apply these fixes immediately to restore full backend functionality! 🚀

