# PostgreSQL Local Setup Guide - EC2
## Connect to PostgreSQL Running Inside EC2 Machine

---

## 🔧 PostgreSQL Installation & Local Configuration

### **Step 1: Install PostgreSQL on EC2**

```bash
# Update system
sudo apt update

# Install PostgreSQL
sudo apt install -y postgresql postgresql-contrib

# Start PostgreSQL
sudo systemctl start postgresql
sudo systemctl enable postgresql

# Verify it's running
sudo systemctl status postgresql
```

---

### **Step 2: Create Database and User**

```bash
# Switch to postgres user
sudo -u postgres psql

# Inside PostgreSQL console, run these commands:
```

```sql
-- Create database
CREATE DATABASE nahiara_db;

-- Create user with password
CREATE USER aquabackend WITH PASSWORD 'your_secure_password';

-- Grant all privileges
GRANT ALL PRIVILEGES ON DATABASE nahiara_db TO aquabackend;

-- Make user owner of database
ALTER DATABASE nahiara_db OWNER TO aquabackend;

-- Grant schema permissions (important for PostgreSQL 15+)
\c nahiara_db
GRANT ALL ON SCHEMA public TO aquabackend;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO aquabackend;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO aquabackend;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO aquabackend;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO aquabackend;

-- Verify user and database
\l
\du

-- Exit PostgreSQL
\q
```

---

### **Step 3: Configure PostgreSQL for Local Connections**

PostgreSQL by default only accepts connections from the `postgres` user. We need to allow password authentication for local connections.

#### **A. Edit pg_hba.conf**

```bash
# Find PostgreSQL version first
psql --version

# Edit pg_hba.conf (adjust version number if different)
sudo nano /etc/postgresql/14/main/pg_hba.conf
```

**Find these lines:**
```
# "local" is for Unix domain socket connections only
local   all             all                                     peer
```

**Change `peer` to `md5`:**
```
# "local" is for Unix domain socket connections only
local   all             all                                     md5
```

**Or add this line to allow TCP connections from localhost:**
```
# IPv4 local connections:
host    all             all             127.0.0.1/32            md5
host    nahiara_db      aquabackend    127.0.0.1/32            md5
```

**Save and exit** (Ctrl+X, Y, Enter)

#### **B. Restart PostgreSQL**

```bash
sudo systemctl restart postgresql
```

---

### **Step 4: Test Connection from Terminal**

```bash
# Test connection with psql
psql -h localhost -U aquabackend -d nahiara_db

# You should be prompted for password
# Enter the password you set in Step 2

# If successful, you'll see:
# nahiara_db=>

# Test a query
SELECT current_database();

# Exit
\q
```

---

### **Step 5: Configure Your Application (.env)**

In your `.env` file, use these settings for **LOCAL PostgreSQL**:

```env
# Database Configuration - LOCAL PostgreSQL
DB_HOST=localhost
DB_PORT=5432
DB_NAME=nahiara_db
DB_USER=aquabackend
DB_PASSWORD=your_secure_password
DB_SSL=false
```

**Important Notes:**
- ✅ `DB_HOST=localhost` - PostgreSQL is on the same machine
- ✅ `DB_SSL=false` - No SSL needed for localhost connections
- ✅ Use the same password you set in Step 2
- ❌ Don't use external IP or 0.0.0.0 for local connections

---

### **Step 6: Test Connection from Node.js**

Create a test script:

```bash
nano test-db-connection.js
```

```javascript
import pg from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const { Pool } = pg;

const pool = new Pool({
  host: process.env.DB_HOST,
  port: process.env.DB_PORT,
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false
});

async function testConnection() {
  try {
    console.log('Testing PostgreSQL connection...');
    console.log('Host:', process.env.DB_HOST);
    console.log('Port:', process.env.DB_PORT);
    console.log('Database:', process.env.DB_NAME);
    console.log('User:', process.env.DB_USER);
    
    const client = await pool.connect();
    const result = await client.query('SELECT NOW(), current_database(), current_user');
    
    console.log('✅ Connection successful!');
    console.log('Current time:', result.rows[0].now);
    console.log('Database:', result.rows[0].current_database);
    console.log('User:', result.rows[0].current_user);
    
    client.release();
    await pool.end();
    
  } catch (error) {
    console.error('❌ Connection failed:', error.message);
    process.exit(1);
  }
}

testConnection();
```

**Run the test:**

```bash
node test-db-connection.js
```

**Expected output:**
```
Testing PostgreSQL connection...
Host: localhost
Port: 5432
Database: nahiara_db
User: aquabackend
✅ Connection successful!
Current time: 2025-11-18T10:30:00.000Z
Database: nahiara_db
User: aquabackend
```

---

### **Step 7: Run Database Migrations**

Once connection is working:

```bash
# Run migrations to create tables
npm run migrate

# Expected output:
# ✅ Database connected successfully
# Creating tables...
# ✅ Sessions table created
# ✅ Customers table created
# ✅ Products table created
# ✅ Orders table created
# ✅ Invoices table created

# Seed initial data
npm run seed

# Expected output:
# ✅ Products seeded successfully
```

---

## 🔍 Troubleshooting

### **Problem: "password authentication failed"**

**Solution:**
```bash
# Make sure you changed 'peer' to 'md5' in pg_hba.conf
sudo nano /etc/postgresql/14/main/pg_hba.conf

# Look for this line and make sure it says md5:
local   all             all                                     md5

# Restart PostgreSQL
sudo systemctl restart postgresql
```

### **Problem: "could not connect to server"**

**Solution:**
```bash
# Check if PostgreSQL is running
sudo systemctl status postgresql

# If not running, start it
sudo systemctl start postgresql

# Check if it's listening on port 5432
sudo netstat -tuln | grep 5432

# Should show:
# tcp   0   0 127.0.0.1:5432   0.0.0.0:*   LISTEN
```

### **Problem: "database does not exist"**

**Solution:**
```bash
# List all databases
sudo -u postgres psql -l

# If nahiara_db is not listed, create it:
sudo -u postgres psql
CREATE DATABASE nahiara_db;
\q
```

### **Problem: "role does not exist"**

**Solution:**
```bash
# List all users
sudo -u postgres psql -c "\du"

# If aquabackend is not listed, create it:
sudo -u postgres psql
CREATE USER aquabackend WITH PASSWORD 'your_password';
\q
```

### **Problem: "permission denied for schema public"**

**Solution:**
```bash
# Grant permissions on schema
sudo -u postgres psql nahiara_db

GRANT ALL ON SCHEMA public TO aquabackend;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO aquabackend;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO aquabackend;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO aquabackend;

\q
```

---

## 📊 PostgreSQL Useful Commands

```bash
# Connect to PostgreSQL
sudo -u postgres psql

# Or connect as your user
psql -h localhost -U aquabackend -d nahiara_db

# Inside psql:
\l                          # List all databases
\du                         # List all users
\c nahiara_db              # Connect to database
\dt                         # List all tables
\d table_name              # Describe table structure
\q                          # Quit

# View table contents
SELECT * FROM sessions LIMIT 5;
SELECT * FROM products;
SELECT * FROM orders;

# Check database size
SELECT pg_size_pretty(pg_database_size('nahiara_db'));

# Check table sizes
SELECT 
    relname AS table_name,
    pg_size_pretty(pg_total_relation_size(relid)) AS size
FROM pg_catalog.pg_statio_user_tables
ORDER BY pg_total_relation_size(relid) DESC;
```

---

## 🔐 Security Best Practices

### **1. Strong Password**
```bash
# Generate a strong password
openssl rand -base64 32
```

### **2. Limit Connections**
```bash
# Edit postgresql.conf
sudo nano /etc/postgresql/14/main/postgresql.conf

# Set connection limit
max_connections = 100

# Listen only on localhost (default)
listen_addresses = 'localhost'
```

### **3. Firewall Rules**
```bash
# PostgreSQL port should NOT be open to internet
# Only localhost connections

# Verify firewall rules
sudo ufw status

# PostgreSQL port 5432 should NOT be listed
# Only SSH (22), HTTP (80), HTTPS (443) should be open
```

### **4. Regular Backups**
```bash
# Create backup directory
mkdir -p ~/backups

# Backup database
pg_dump -h localhost -U aquabackend nahiara_db > ~/backups/nahiara_$(date +%Y%m%d_%H%M%S).sql

# Restore from backup
psql -h localhost -U aquabackend nahiara_db < ~/backups/nahiara_20251118_120000.sql

# Automated daily backup (crontab)
crontab -e

# Add this line (backup every day at 2 AM):
0 2 * * * pg_dump -h localhost -U aquabackend nahiara_db > ~/backups/nahiara_$(date +\%Y\%m\%d).sql
```

---

## ✅ Quick Verification Checklist

- [ ] PostgreSQL installed and running
- [ ] Database `nahiara_db` created
- [ ] User `aquabackend` created with password
- [ ] User has all privileges on database
- [ ] `pg_hba.conf` configured for md5 authentication
- [ ] PostgreSQL restarted after configuration
- [ ] Can connect via psql from terminal
- [ ] `.env` file configured with correct credentials
- [ ] Node.js can connect to database
- [ ] Migrations run successfully
- [ ] Products seeded successfully
- [ ] Application starts without database errors

---

## 🎯 Final Test

```bash
# 1. Test psql connection
psql -h localhost -U aquabackend -d nahiara_db -c "SELECT 'Connection OK' as status;"

# Should output:
#    status    
# --------------
#  Connection OK

# 2. Test from application
cd /var/www/nahiara-backend
npm run migrate

# 3. Start application
npm start

# 4. Check health endpoint
curl http://localhost:5000/health

# Should return:
# {"status":"OK","timestamp":"2025-11-18T...","service":"Nahiara Order & Payment Platform"}
```

---

## 📚 Additional Resources

- PostgreSQL Official Docs: https://www.postgresql.org/docs/
- pg_hba.conf Guide: https://www.postgresql.org/docs/current/auth-pg-hba-conf.html
- Node.js pg Module: https://node-postgres.com/

---

**🎉 Your PostgreSQL is now configured for local connections on EC2!**

