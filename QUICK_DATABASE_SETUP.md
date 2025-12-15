# 🚀 Quick Database Setup - One Command

## ⚡ Fastest Way - Run This Single Command

```bash
psql -U aquabackend -d nahiara_db -f database/schema.sql
```

**That's it!** All 8 tables, indexes, triggers, and permissions will be created.

---

## 📋 What Gets Created

✅ **8 Tables:**
1. `products` - Product catalog
2. `customers` - Customer data (GDPR compliant)
3. `orders` - Orders
4. `order_items` - Order line items
5. `sessions` - Anonymous session tracking
6. `session_activities` - User activity logs
7. `session_preferences` - User preferences
8. `invoices` - PDF invoices

✅ **15+ Indexes** for fast queries
✅ **Auto-update triggers** for `updated_at`
✅ **2 Views** for common queries
✅ **Proper permissions** for aquabackend

---

## 🔧 Complete Setup (From Scratch)

### **Step 1: Create Database & User**

```bash
sudo -u postgres psql
```

```sql
CREATE DATABASE nahiara_db;
CREATE USER aquabackend WITH PASSWORD 'your_secure_password';
GRANT ALL PRIVILEGES ON DATABASE nahiara_db TO aquabackend;
ALTER DATABASE nahiara_db OWNER TO aquabackend;
\q
```

### **Step 2: Create All Tables**

```bash
cd /var/www/nahiara-backend
psql -U aquabackend -d nahiara_db -f database/schema.sql
```

### **Step 3: Seed Initial Data**

```bash
npm run seed
```

### **Done!** ✅

---

## ✅ Verify Setup

```bash
# Check tables
psql -U aquabackend -d nahiara_db -c "\dt"

# Expected output:
# customers, invoices, order_items, orders, products, 
# session_activities, session_preferences, sessions
```

---

## 🎯 Alternative Methods

### **Method 1: Using npm script**

```bash
npm run migrate
npm run seed
```

### **Method 2: Copy-paste SQL**

```bash
# Open PostgreSQL
psql -U aquabackend -d nahiara_db

# Copy entire content from database/schema.sql and paste it
# Press Enter
\q
```

### **Method 3: From psql prompt**

```bash
psql -U aquabackend -d nahiara_db
```

```sql
\i database/schema.sql
```

---

## 📊 Database Structure

```
nahiara_db
├── products (catalog)
├── customers (with GDPR)
├── orders (main orders table)
│   └── order_items (order line items)
├── sessions (no-login tracking)
│   ├── session_activities (user actions)
│   └── session_preferences (user prefs)
└── invoices (PDF invoices)
```

---

## 🔍 Quick Checks

```bash
# Count tables
psql -U aquabackend -d nahiara_db -c "SELECT COUNT(*) FROM pg_tables WHERE schemaname = 'public';"
# Should return: 8

# Check database size
psql -U aquabackend -d nahiara_db -c "SELECT pg_size_pretty(pg_database_size('nahiara_db'));"

# Test connection from Node.js
npm run test-db
```

---

## 🐛 Common Issues

### Issue: "permission denied"

**Fix:**
```sql
sudo -u postgres psql nahiara_db
GRANT ALL ON SCHEMA public TO aquabackend;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO aquabackend;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO aquabackend;
```

### Issue: "database does not exist"

**Fix:**
```bash
sudo -u postgres psql -c "CREATE DATABASE nahiara_db OWNER aquabackend;"
```

### Issue: "extension pgcrypto does not exist"

**Fix:**
```bash
sudo -u postgres psql nahiara_db -c "CREATE EXTENSION IF NOT EXISTS pgcrypto;"
```

---

## 📚 Full Documentation

See `database/README.md` for:
- Detailed table descriptions
- Index explanations
- Backup/restore procedures
- Maintenance commands
- Troubleshooting guide

---

## 🎉 You're Done!

Your database is ready. Start the application:

```bash
npm start
```

Check health:
```bash
curl http://localhost:5000/health
```

