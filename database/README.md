# Database Setup Guide

## Quick Setup - Run SQL File Directly

### **Option 1: Run from command line**

```bash
# Connect to PostgreSQL and run the schema file
psql -U aquabackend -d nahiara_db -f database/schema.sql
```

### **Option 2: Run from PostgreSQL console**

```bash
# First, connect to your database
psql -U aquabackend -d nahiara_db

# Then, run the file
\i database/schema.sql

# Or copy-paste the entire schema.sql content into psql
```

### **Option 3: Use the migration script**

```bash
# From aqua-backend directory
npm run migrate
```

---

## Single Command Setup

```bash
# Complete setup in one command
psql -U aquabackend -d nahiara_db -f database/schema.sql && npm run seed
```

---

## Manual Step-by-Step

### 1. Create Database and User

```bash
sudo -u postgres psql
```

```sql
CREATE DATABASE nahiara_db;
CREATE USER aquabackend WITH PASSWORD 'your_password';
GRANT ALL PRIVILEGES ON DATABASE nahiara_db TO aquabackend;
ALTER DATABASE nahiara_db OWNER TO aquabackend;

-- Grant schema permissions
\c nahiara_db
GRANT ALL ON SCHEMA public TO aquabackend;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO aquabackend;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO aquabackend;

\q
```

### 2. Run Schema File

```bash
psql -U aquabackend -d nahiara_db -f database/schema.sql
```

### 3. Verify Tables Created

```bash
psql -U aquabackend -d nahiara_db -c "\dt"
```

Expected output:
```
             List of relations
 Schema |        Name         | Type  |    Owner     
--------+---------------------+-------+--------------
 public | customers           | table | aquabackend
 public | invoices            | table | aquabackend
 public | order_items         | table | aquabackend
 public | orders              | table | aquabackend
 public | products            | table | aquabackend
 public | session_activities  | table | aquabackend
 public | session_preferences | table | aquabackend
 public | sessions            | table | aquabackend
```

### 4. Seed Initial Data

```bash
npm run seed
```

---

## Tables Created

1. **products** - Product catalog (books, card games)
2. **customers** - Customer information with GDPR compliance
3. **orders** - Customer orders
4. **order_items** - Items within each order
5. **sessions** - Anonymous user sessions (no-login tracking)
6. **session_activities** - User activity tracking
7. **session_preferences** - User preferences per session
8. **invoices** - PDF invoices

---

## Indexes Created

- `idx_customers_email` - Fast customer lookup by email
- `idx_orders_customer_email` - Fast order lookup by customer
- `idx_orders_status` - Filter orders by status
- `idx_orders_payment_intent` - Stripe payment intent lookup
- `idx_order_items_order_id` - Order items by order
- `idx_sessions_session_id` - Fast session lookup
- `idx_sessions_device_fingerprint` - Device-based session tracking
- `idx_sessions_last_seen` - Active session queries
- `idx_activities_session_id` - Activity by session
- `idx_activities_created_at` - Time-based activity queries
- `idx_activities_type` - Activity type filtering
- `idx_invoices_order_id` - Invoice by order

---

## Verification

```bash
# Check all tables
psql -U aquabackend -d nahiara_db -c "SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename;"

# Check all indexes
psql -U aquabackend -d nahiara_db -c "SELECT indexname, tablename FROM pg_indexes WHERE schemaname = 'public' ORDER BY tablename;"

# Check table sizes
psql -U aquabackend -d nahiara_db -c "SELECT relname as table_name, pg_size_pretty(pg_total_relation_size(relid)) as size FROM pg_catalog.pg_statio_user_tables ORDER BY pg_total_relation_size(relid) DESC;"

# Check row counts
psql -U aquabackend -d nahiara_db -c "SELECT schemaname, tablename, n_tup_ins FROM pg_stat_user_tables ORDER BY n_tup_ins DESC;"
```

---

## Troubleshooting

### Error: "permission denied for schema public"

```sql
-- Connect as postgres superuser
sudo -u postgres psql nahiara_db

-- Grant permissions
GRANT ALL ON SCHEMA public TO aquabackend;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO aquabackend;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO aquabackend;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO aquabackend;
```

### Error: "extension pgcrypto does not exist"

```sql
-- Connect as superuser
sudo -u postgres psql nahiara_db

-- Enable extension
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
```

### Error: "database does not exist"

```bash
# Create database first
sudo -u postgres psql -c "CREATE DATABASE nahiara_db OWNER aquabackend;"
```

---

## Backup & Restore

### Backup

```bash
# Backup entire database
pg_dump -U aquabackend nahiara_db > backup_$(date +%Y%m%d).sql

# Backup schema only
pg_dump -U aquabackend -s nahiara_db > schema_backup.sql

# Backup data only
pg_dump -U aquabackend -a nahiara_db > data_backup.sql
```

### Restore

```bash
# Restore from backup
psql -U aquabackend nahiara_db < backup_20251118.sql

# Or create new database and restore
createdb -U aquabackend nahiara_db_restore
psql -U aquabackend nahiara_db_restore < backup_20251118.sql
```

---

## Database Maintenance

### Clean old sessions (older than 30 days)

```sql
DELETE FROM sessions WHERE last_seen < NOW() - INTERVAL '30 days';
```

### Vacuum and analyze

```bash
psql -U aquabackend nahiara_db -c "VACUUM ANALYZE;"
```

### Check database size

```bash
psql -U aquabackend nahiara_db -c "SELECT pg_size_pretty(pg_database_size('nahiara_db'));"
```

---

## Quick Reference

```bash
# Connect to database
psql -U aquabackend -d nahiara_db

# List all tables
\dt

# Describe table structure
\d products

# List all indexes
\di

# Show table data
SELECT * FROM products LIMIT 5;

# Exit
\q
```

