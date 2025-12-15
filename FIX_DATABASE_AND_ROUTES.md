# 🔧 Fix Database Authentication & Admin Routes

Quick guide to fix the database authentication error and admin route 404.

---

## 🔴 **Issues Found:**

1. **Database Auth Error:** `password authentication failed for user "appdb"`
2. **Admin Route 404:** `/api/admin/login` returns 404

---

## ✅ **Solution:**

### **Step 1: Fix Database Authentication**

The error shows your `.env` has `DB_USER=appdb` but the password is wrong or user doesn't exist.

**Option A: Use the Fix Script (Easiest)**

```bash
# SSH into EC2
ssh -i your-key.pem ubuntu@your-ec2-ip

# Navigate to backend
cd /home/ubuntu/backend/aqua-backend

# Make script executable
chmod +x scripts/fix-database-auth.sh

# Run the fix script
./scripts/fix-database-auth.sh
```

**Option B: Manual Fix**

```bash
# SSH into EC2
ssh -i your-key.pem ubuntu@your-ec2-ip

# Navigate to backend
cd /home/ubuntu/backend/aqua-backend

# Check current .env
cat .env | grep DB_

# Option 1: Reset password for existing user
sudo -u postgres psql
ALTER USER appdb WITH PASSWORD 'your_new_password';
\q

# Update .env
nano .env
# Update: DB_PASSWORD=your_new_password

# Option 2: Create new user 'aquabackend' (recommended)
sudo -u postgres psql
CREATE USER aquabackend WITH PASSWORD 'your_secure_password';
GRANT ALL PRIVILEGES ON DATABASE nahiara_db TO aquabackend;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO aquabackend;
\q

# Update .env
nano .env
# Update:
# DB_USER=aquabackend
# DB_PASSWORD=your_secure_password

# Test connection
psql -U aquabackend -d nahiara_db -h localhost -c "SELECT 1;"
```

### **Step 2: Restart PM2**

```bash
# Restart to load new credentials
pm2 restart aqua-backend

# Check logs
pm2 logs aqua-backend --lines 50
```

### **Step 3: Verify Admin Routes**

```bash
# Make script executable
chmod +x scripts/verify-routes.sh

# Run verification
./scripts/verify-routes.sh
```

### **Step 4: Test Admin Login**

```bash
# Test the endpoint
curl -X POST http://localhost:5000/api/admin/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@aquamundi.org","password":"your_password"}'

# Should return JWT token, not 404
```

---

## 🔍 **Why Admin Route Returns 404:**

The admin route 404 is likely caused by:

1. **Session middleware failing** (due to database auth error) - **This is your issue!**
2. Route not registered (but it is in server.js)
3. Middleware blocking request before reaching route

**Solution:** Fix database auth first, then routes will work.

---

## 📋 **Quick Fix Checklist:**

- [ ] Check `.env` has correct `DB_USER` and `DB_PASSWORD`
- [ ] Verify PostgreSQL user exists: `sudo -u postgres psql -c "\du"`
- [ ] Test database connection: `psql -U $DB_USER -d $DB_NAME -h localhost`
- [ ] Restart PM2: `pm2 restart aqua-backend`
- [ ] Check logs: `pm2 logs aqua-backend`
- [ ] Test admin login: `curl -X POST http://localhost:5000/api/admin/login ...`
- [ ] Verify no more database auth errors in logs

---

## 🎯 **Expected .env Configuration:**

```bash
# Database
DB_HOST=localhost
DB_PORT=5432
DB_NAME=nahiara_db
DB_USER=aquabackend  # or appdb if that's what you're using
DB_PASSWORD=your_actual_password_here
DB_SSL=false
```

---

## 🐛 **Troubleshooting:**

### **Still getting auth errors?**

```bash
# Check if user exists
sudo -u postgres psql -c "\du"

# Check database exists
sudo -u postgres psql -l

# Check user permissions
sudo -u postgres psql -d nahiara_db -c "\dp"
```

### **Still getting 404 on admin routes?**

```bash
# Check if routes are registered
grep "app.use('/api/admin" server.js

# Check if adminRoutes is imported
grep "import.*admin" server.js

# Check PM2 is running latest code
pm2 restart aqua-backend --update-env

# Check for errors in startup
pm2 logs aqua-backend --lines 100 | grep -i error
```

---

## ✅ **Success Indicators:**

After fixing, you should see:

- ✅ No database auth errors in logs
- ✅ Admin login returns JWT token (not 404)
- ✅ Health endpoint works: `curl http://localhost:5000/health`
- ✅ Products API works: `curl http://localhost:5000/api/products`

---

## 🚀 **Quick One-Liner Fix:**

```bash
# If using 'appdb' user, reset password:
sudo -u postgres psql -c "ALTER USER appdb WITH PASSWORD 'new_password';" && \
sed -i "s|^DB_PASSWORD=.*|DB_PASSWORD=new_password|" .env && \
pm2 restart aqua-backend
```

---

Your database authentication should now be fixed! 🎉

