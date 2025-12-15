# EC2 Deployment Guide - Nahiara Backend
## PostgreSQL + Redis + Node.js

---

## 📋 Prerequisites

- AWS EC2 instance (Ubuntu 22.04 LTS recommended)
- SSH access to EC2 instance
- Domain name configured (optional but recommended)
- Stripe account with API keys

---

## 🚀 Step-by-Step Deployment

### **1. Initial Server Setup**

SSH into your EC2 instance:

```bash
ssh -i your-key.pem ubuntu@your-ec2-ip-address
```

Update system packages:

```bash
sudo apt update && sudo apt upgrade -y
```

### **2. Install Node.js 18**

```bash
# Install Node.js 18.x
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt install -y nodejs

# Verify installation
node --version  # Should show v18.x.x
npm --version
```

### **3. Install PostgreSQL**

```bash
# Install PostgreSQL
sudo apt install -y postgresql postgresql-contrib

# Start and enable PostgreSQL
sudo systemctl start postgresql
sudo systemctl enable postgresql

# Verify installation
sudo systemctl status postgresql
```

**Configure PostgreSQL:**

```bash
# Switch to postgres user
sudo -u postgres psql

# In PostgreSQL console, run:
CREATE DATABASE nahiara_db;
CREATE USER aquabackend WITH PASSWORD 'YourSecurePassword123!';
GRANT ALL PRIVILEGES ON DATABASE nahiara_db TO aquabackend;
ALTER DATABASE nahiara_db OWNER TO aquabackend;

# Exit PostgreSQL
\q
```

**Configure PostgreSQL for remote connections (if needed):**

```bash
# Edit postgresql.conf
sudo nano /etc/postgresql/14/main/postgresql.conf

# Find and change:
listen_addresses = 'localhost'  # Keep as localhost for security

# Edit pg_hba.conf
sudo nano /etc/postgresql/14/main/pg_hba.conf

# Add this line for local connections:
local   all             all                                     md5

# Restart PostgreSQL
sudo systemctl restart postgresql
```

### **4. Install Redis**

```bash
# Install Redis
sudo apt install -y redis-server

# Start and enable Redis
sudo systemctl start redis-server
sudo systemctl enable redis-server

# Verify installation
redis-cli ping  # Should return PONG
```

**Configure Redis:**

```bash
# Edit Redis configuration
sudo nano /etc/redis/redis.conf

# Important settings:
maxmemory 512mb
maxmemory-policy allkeys-lru
bind 127.0.0.1
requirepass your_redis_password  # Optional but recommended

# Restart Redis
sudo systemctl restart redis-server
```

### **5. Install PM2 (Process Manager)**

```bash
# Install PM2 globally
sudo npm install -g pm2

# Verify installation
pm2 --version
```

### **6. Install Nginx (Reverse Proxy)**

```bash
# Install Nginx
sudo apt install -y nginx

# Start and enable Nginx
sudo systemctl start nginx
sudo systemctl enable nginx

# Check status
sudo systemctl status nginx
```

### **7. Setup Application**

**Create application directory:**

```bash
# Create directory
sudo mkdir -p /var/www/nahiara-backend
sudo chown -R $USER:$USER /var/www/nahiara-backend
cd /var/www/nahiara-backend
```

**Upload your code:**

Option 1 - Using Git:
```bash
git clone https://github.com/your-repo/nahiara-backend.git .
```

Option 2 - Using SCP from your local machine:
```bash
# From your local machine
scp -i your-key.pem -r aqua-backend/* ubuntu@your-ec2-ip:/var/www/nahiara-backend/
```

**Install dependencies:**

```bash
cd /var/www/nahiara-backend
npm install --production
```

### **8. Configure Environment Variables**

```bash
# Create .env file
nano .env
```

Copy and configure from `.env.example`:

```env
NODE_ENV=production
PORT=5000

# Database
DB_HOST=localhost
DB_PORT=5432
DB_NAME=nahiara_db
DB_USER=aquabackend
DB_PASSWORD=YourSecurePassword123!
DB_SSL=false

# Redis
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=your_redis_password
REDIS_DB=0

# Stripe (USE PRODUCTION KEYS!)
STRIPE_SECRET_KEY=sk_live_your_live_key
STRIPE_PUBLISHABLE_KEY=pk_live_your_live_key
STRIPE_WEBHOOK_SECRET=whsec_your_webhook_secret

# JWT
JWT_SECRET=your_super_secure_jwt_secret_minimum_32_characters_long

# Admin
ADMIN_EMAIL=admin@asociacionnahiara.org
ADMIN_PASSWORD=YourSecureAdminPassword123!

# CORS
ALLOWED_ORIGINS=https://www.asociacionnahiara.org,https://www.aquamundi.org

# Email (Resend)
RESEND_API_KEY=re_your_resend_api_key
FROM_EMAIL=orders@asociacionnahiara.org
FROM_NAME=Nahiara Orders

# URLs
FRONTEND_URL=https://www.asociacionnahiara.org
API_URL=https://api.asociacionnahiara.org
```

**Secure the .env file:**

```bash
chmod 600 .env
```

### **9. Initialize Database**

```bash
# Run migrations
npm run migrate

# Seed initial products
npm run seed
```

### **10. Start Application with PM2**

```bash
# Start application
pm2 start server.js --name nahiara-backend -i max

# Or use ecosystem file
pm2 start ecosystem.config.js

# Save PM2 configuration
pm2 save

# Setup PM2 to start on system boot
pm2 startup
# Run the command that PM2 outputs
```

**Create PM2 ecosystem file (optional):**

```bash
nano ecosystem.config.js
```

```javascript
module.exports = {
  apps: [{
    name: 'nahiara-backend',
    script: './server.js',
    instances: 'max',
    exec_mode: 'cluster',
    env: {
      NODE_ENV: 'production',
      PORT: 5000
    },
    error_file: './logs/err.log',
    out_file: './logs/out.log',
    log_file: './logs/combined.log',
    time: true
  }]
};
```

### **11. Configure Nginx Reverse Proxy**

```bash
# Create Nginx configuration
sudo nano /etc/nginx/sites-available/nahiara-backend
```

Add this configuration:

```nginx
server {
    listen 80;
    server_name api.asociacionnahiara.org;  # Change to your domain

    # Security headers
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-XSS-Protection "1; mode=block" always;

    # Logging
    access_log /var/log/nginx/nahiara-backend-access.log;
    error_log /var/log/nginx/nahiara-backend-error.log;

    # Proxy settings
    location / {
        proxy_pass http://localhost:5000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        
        # Timeouts
        proxy_connect_timeout 60s;
        proxy_send_timeout 60s;
        proxy_read_timeout 60s;
    }

    # Health check endpoint
    location /health {
        proxy_pass http://localhost:5000/health;
        access_log off;
    }

    # Increase body size for file uploads
    client_max_body_size 10M;
}
```

**Enable the site:**

```bash
# Create symbolic link
sudo ln -s /etc/nginx/sites-available/nahiara-backend /etc/nginx/sites-enabled/

# Test Nginx configuration
sudo nginx -t

# Reload Nginx
sudo systemctl reload nginx
```

### **12. Setup SSL with Let's Encrypt**

```bash
# Install Certbot
sudo apt install -y certbot python3-certbot-nginx

# Get SSL certificate
sudo certbot --nginx -d api.asociacionnahiara.org

# Follow the prompts
# Choose option 2 to redirect HTTP to HTTPS

# Certbot will automatically:
# - Get SSL certificate
# - Update Nginx configuration
# - Setup auto-renewal

# Test auto-renewal
sudo certbot renew --dry-run
```

### **13. Configure Firewall**

```bash
# Allow SSH, HTTP, HTTPS
sudo ufw allow 22/tcp
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp

# Enable firewall
sudo ufw enable

# Check status
sudo ufw status
```

### **14. Setup Stripe Webhooks**

1. Go to Stripe Dashboard: https://dashboard.stripe.com/webhooks
2. Click "Add endpoint"
3. Enter URL: `https://api.asociacionnahiara.org/api/webhooks/stripe`
4. Select events:
   - `payment_intent.succeeded`
   - `payment_intent.payment_failed`
   - `charge.refunded`
5. Copy the webhook signing secret
6. Add to `.env` file:
   ```
   STRIPE_WEBHOOK_SECRET=whsec_your_secret
   ```
7. Restart application:
   ```bash
   pm2 restart nahiara-backend
   ```

---

## 🔍 Monitoring & Maintenance

### **Check Application Status**

```bash
# PM2 status
pm2 status

# View logs
pm2 logs nahiara-backend

# Monitor in real-time
pm2 monit

# Restart application
pm2 restart nahiara-backend

# Stop application
pm2 stop nahiara-backend
```

### **PostgreSQL Management**

```bash
# Connect to database
sudo -u postgres psql nahiara_db

# Backup database
pg_dump -U aquabackend -h localhost nahiara_db > backup_$(date +%Y%m%d).sql

# Restore database
psql -U aquabackend -h localhost nahiara_db < backup_20251118.sql

# Check database size
sudo -u postgres psql -c "SELECT pg_size_pretty(pg_database_size('nahiara_db'));"
```

### **Redis Management**

```bash
# Connect to Redis CLI
redis-cli

# Check memory usage
redis-cli INFO memory

# Monitor commands in real-time
redis-cli MONITOR

# Flush all data (DANGER!)
redis-cli FLUSHALL

# Check specific keys
redis-cli KEYS "session:*"
```

### **Nginx Management**

```bash
# Test configuration
sudo nginx -t

# Reload Nginx
sudo systemctl reload nginx

# Restart Nginx
sudo systemctl restart nginx

# View access logs
sudo tail -f /var/log/nginx/nahiara-backend-access.log

# View error logs
sudo tail -f /var/log/nginx/nahiara-backend-error.log
```

---

## 🔒 Security Checklist

- [ ] Change all default passwords
- [ ] Use strong JWT secret (min 32 characters)
- [ ] Enable UFW firewall
- [ ] Setup SSL certificates
- [ ] Use production Stripe keys
- [ ] Secure .env file (chmod 600)
- [ ] Setup Redis password
- [ ] Configure proper CORS origins
- [ ] Regular security updates: `sudo apt update && sudo apt upgrade`
- [ ] Setup fail2ban for SSH protection
- [ ] Enable automatic security updates
- [ ] Regular database backups
- [ ] Monitor application logs

---

## 🔄 Deployment Updates

When you need to deploy updates:

```bash
# 1. Pull latest code
cd /var/www/nahiara-backend
git pull origin main

# 2. Install new dependencies
npm install --production

# 3. Run migrations (if any)
npm run migrate

# 4. Restart application
pm2 restart nahiara-backend

# 5. Check status
pm2 status
pm2 logs nahiara-backend --lines 50
```

---

## 🐛 Troubleshooting

### Application won't start

```bash
# Check logs
pm2 logs nahiara-backend

# Check if port is in use
sudo netstat -tuln | grep 5000

# Check environment variables
pm2 env 0
```

### Database connection issues

```bash
# Check PostgreSQL status
sudo systemctl status postgresql

# Check if database exists
sudo -u postgres psql -l | grep nahiara_db

# Test connection
psql -U aquabackend -h localhost -d nahiara_db
```

### Redis connection issues

```bash
# Check Redis status
sudo systemctl status redis-server

# Test connection
redis-cli ping

# Check Redis logs
sudo tail -f /var/log/redis/redis-server.log
```

### Nginx issues

```bash
# Check Nginx status
sudo systemctl status nginx

# Test configuration
sudo nginx -t

# Check error logs
sudo tail -f /var/log/nginx/error.log
```

---

## 📊 Performance Optimization

### Enable Swap (if needed)

```bash
# Create 2GB swap file
sudo fallocate -l 2G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile

# Make permanent
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
```

### PostgreSQL Tuning

```bash
# Edit postgresql.conf
sudo nano /etc/postgresql/14/main/postgresql.conf

# Recommended settings for 4GB RAM:
shared_buffers = 1GB
effective_cache_size = 3GB
maintenance_work_mem = 256MB
checkpoint_completion_target = 0.9
wal_buffers = 16MB
default_statistics_target = 100
random_page_cost = 1.1
effective_io_concurrency = 200
work_mem = 5MB
min_wal_size = 1GB
max_wal_size = 4GB

# Restart PostgreSQL
sudo systemctl restart postgresql
```

---

## 📧 Support

For issues or questions:
- Email: partnerships@asociacionnahiara.org
- Phone: +34 625 50 18 67

---

**Deployment Checklist:**
- [ ] EC2 instance launched
- [ ] Security groups configured
- [ ] Node.js installed
- [ ] PostgreSQL installed and configured
- [ ] Redis installed and configured
- [ ] Application code deployed
- [ ] .env file configured
- [ ] Database migrated and seeded
- [ ] PM2 running application
- [ ] Nginx configured
- [ ] SSL certificate installed
- [ ] Stripe webhooks configured
- [ ] Firewall enabled
- [ ] Domain DNS configured
- [ ] Test all API endpoints
- [ ] Test payment flow
- [ ] Monitor logs for errors

🎉 **Your Nahiara backend is now live on EC2!**

