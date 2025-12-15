# 🔧 CORS Error Fix Guide

Quick guide to fix CORS errors between frontend and backend.

---

## 🔴 Problem

You're seeing CORS errors like:
```
Access to fetch at 'https://backend.aquamundi.org/api/admin/login' 
from origin 'http://localhost:3000' has been blocked by CORS policy
```

---

## ✅ Solution

### **Step 1: Update Backend .env on EC2**

```bash
# SSH into EC2
ssh -i your-key.pem ubuntu@your-ec2-ip

# Navigate to backend
cd /home/ubuntu/backend/aqua-backend

# Edit .env file
nano .env
```

**For Development (working on localhost):**

```bash
# Add localhost:3000 to allowed origins
ALLOWED_ORIGINS=http://localhost:3000,https://www.aquamundi.org,https://backend.aquamundi.org
```

**For Production Only:**

```bash
# Only production domains
ALLOWED_ORIGINS=https://www.aquamundi.org,https://backend.aquamundi.org
```

**Save and exit:** `Ctrl+X`, `Y`, `Enter`

### **Step 2: Restart Backend**

```bash
# Restart PM2 to load new environment variables
pm2 restart aqua-backend

# Verify it's running
pm2 status

# Check logs for any errors
pm2 logs aqua-backend --lines 20
```

### **Step 3: Test CORS**

```bash
# Test from command line
curl -H "Origin: http://localhost:3000" \
  -H "Access-Control-Request-Method: POST" \
  -H "Access-Control-Request-Headers: Content-Type" \
  -X OPTIONS \
  https://backend.aquamundi.org/api/admin/login \
  --verbose

# Should see these headers in response:
# Access-Control-Allow-Origin: http://localhost:3000
# Access-Control-Allow-Credentials: true
```

---

## 🧪 Testing

### **Test 1: Health Check**

```bash
curl -H "Origin: http://localhost:3000" https://backend.aquamundi.org/health
```

Should return: `{"status":"OK",...}`

### **Test 2: Frontend Login**

1. Open browser: `http://localhost:3000/admin/login`
2. Open Developer Tools (F12) → Console
3. Try to login with admin credentials
4. Should see successful API response (no CORS error)

### **Test 3: Frontend Test Page**

1. Navigate to: `http://localhost:3000/test-api`
2. Run all tests
3. All tests should pass (no CORS errors)

---

## 🔍 Common Issues

### **Issue 1: Still getting CORS error after restart**

**Check if .env was updated:**

```bash
cat /home/ubuntu/backend/aqua-backend/.env | grep ALLOWED_ORIGINS
```

Should show:
```
ALLOWED_ORIGINS=http://localhost:3000,https://www.aquamundi.org
```

**Check if PM2 restarted:**

```bash
pm2 status
# Look at the "restart" and "uptime" columns
```

**Force restart:**

```bash
pm2 delete aqua-backend
pm2 start aqua-backend
```

### **Issue 2: CORS works but credentials not sent**

**Frontend needs:**

```javascript
fetch('https://backend.aquamundi.org/api/...', {
  credentials: 'include',  // ← This is required
  headers: {
    'Content-Type': 'application/json'
  }
});
```

Already configured in `lib/api.js` ✅

### **Issue 3: Preflight request fails**

**Symptoms:**
- OPTIONS request fails before actual request
- Error: "Response to preflight request doesn't pass"

**Solution:** Backend already handles this, but verify:

```bash
# Check if OPTIONS is allowed in CORS config
pm2 logs aqua-backend | grep "OPTIONS"
```

### **Issue 4: X-Device-Fingerprint header blocked**

**Error:**
```
Request header field X-Device-Fingerprint is not allowed by 
Access-Control-Allow-Headers
```

**Solution:** Already fixed in updated `server.js` - restart backend:

```bash
pm2 restart aqua-backend
```

---

## 🎯 Quick Fix Commands

### **For Development (allows localhost):**

```bash
# SSH into EC2
ssh -i your-key.pem ubuntu@your-ec2-ip

# Update .env
cd /home/ubuntu/backend/aqua-backend
sed -i 's|^ALLOWED_ORIGINS=.*|ALLOWED_ORIGINS=http://localhost:3000,https://www.aquamundi.org,https://backend.aquamundi.org|' .env

# Restart
pm2 restart aqua-backend

# Verify
cat .env | grep ALLOWED_ORIGINS
pm2 logs aqua-backend --lines 10
```

### **For Production (removes localhost):**

```bash
# Update .env
sed -i 's|^ALLOWED_ORIGINS=.*|ALLOWED_ORIGINS=https://www.aquamundi.org,https://backend.aquamundi.org|' .env

# Restart
pm2 restart aqua-backend
```

---

## 🔐 Security Notes

### **Never Do This:**

```bash
# ❌ DON'T allow all origins in production
ALLOWED_ORIGINS=*
```

### **Best Practices:**

1. **Development:** Include `http://localhost:3000` for local testing
2. **Production:** Only include your production domains
3. **Separate environments:** Use different .env files for dev/staging/prod
4. **Restart after changes:** Always restart PM2 after updating .env

### **Recommended Setup:**

```bash
# Development .env
NODE_ENV=development
ALLOWED_ORIGINS=http://localhost:3000,https://www.aquamundi.org

# Production .env
NODE_ENV=production
ALLOWED_ORIGINS=https://www.aquamundi.org,https://backend.aquamundi.org
```

---

## 📊 Verification Checklist

After fixing CORS, verify:

- [ ] `.env` has localhost:3000 in ALLOWED_ORIGINS (for dev)
- [ ] PM2 restarted successfully
- [ ] Health endpoint returns OK
- [ ] No CORS errors in browser console
- [ ] Admin login works from frontend
- [ ] All tests pass on `/test-api` page
- [ ] Session cookies are set correctly

---

## 🐛 Debug Commands

```bash
# Check current CORS settings
cat .env | grep ALLOWED_ORIGINS

# Check PM2 status and uptime
pm2 status

# Watch logs in real-time
pm2 logs aqua-backend

# Test CORS with curl
curl -H "Origin: http://localhost:3000" \
  -H "Access-Control-Request-Method: POST" \
  -H "Access-Control-Request-Headers: Content-Type" \
  -X OPTIONS \
  https://backend.aquamundi.org/api/admin/login \
  -v

# Check Nginx logs
sudo tail -f /var/log/nginx/error.log
```

---

## 💡 Understanding CORS

### **What is CORS?**

Cross-Origin Resource Sharing (CORS) is a security feature that restricts web pages from making requests to a different domain than the one serving the web page.

### **Your Setup:**

- **Frontend:** `http://localhost:3000` (different origin)
- **Backend:** `https://backend.aquamundi.org` (different origin)
- **Problem:** Browser blocks requests between different origins
- **Solution:** Backend explicitly allows frontend's origin

### **Headers Explained:**

```bash
# Backend sends these headers:
Access-Control-Allow-Origin: http://localhost:3000
Access-Control-Allow-Credentials: true
Access-Control-Allow-Methods: GET, POST, PUT, DELETE, PATCH, OPTIONS
Access-Control-Allow-Headers: Content-Type, Authorization, X-Device-Fingerprint
```

This tells the browser: "It's okay for `http://localhost:3000` to make requests to me."

---

## ✅ Success Indicators

When CORS is properly configured:

- ✅ No CORS errors in browser console
- ✅ API requests complete successfully
- ✅ Cookies are sent and received
- ✅ Admin login works
- ✅ All test API calls pass

---

## 📞 Still Having Issues?

1. **Check browser console:** Look for exact CORS error message
2. **Check backend logs:** `pm2 logs aqua-backend`
3. **Verify .env:** `cat .env | grep ALLOWED_ORIGINS`
4. **Test with curl:** Use the commands above
5. **Check Nginx:** `sudo nginx -t`

---

Your CORS should now be working! 🎉

