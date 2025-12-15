# Quick Start - EC2 Deployment (5 Minutes)

## 🚀 Fast Track Deployment

### Prerequisites
- Ubuntu 22.04 EC2 instance running
- SSH access

### 1. Connect to EC2
```bash
ssh -i your-key.pem ubuntu@your-ec2-ip
```

### 2. Run Auto-Install Script
```bash
# Download and run install script
curl -o- https://raw.githubusercontent.com/your-repo/install.sh | bash

# Or manually:
sudo apt update && sudo apt upgrade -y
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt install -y nodejs postgresql postgresql-contrib redis-server nginx
sudo npm install -g pm2
```

### 3. Setup Database
```bash
sudo -u postgres psql << EOF
CREATE DATABASE nahiara_db;
CREATE USER aquabackend WITH PASSWORD 'ChangeMe123!';
GRANT ALL PRIVILEGES ON DATABASE nahiara_db TO aquabackend;
ALTER DATABASE nahiara_db OWNER TO aquabackend;
\q
EOF
```

### 4. Deploy Application
```bash
sudo mkdir -p /var/www/nahiara-backend
sudo chown -R $USER:$USER /var/www/nahiara-backend
cd /var/www/nahiara-backend

# Upload your code here (git clone or scp)
npm install --production

# Create .env file
cp .env.example .env
nano .env  # Configure your settings

# Initialize database
npm run migrate
npm run seed

# Start with PM2
pm2 start server.js --name nahiara-backend
pm2 save
pm2 startup
```

### 5. Configure Nginx
```bash
sudo tee /etc/nginx/sites-available/nahiara-backend << 'EOF'
server {
    listen 80;
    server_name _;
    
    location / {
        proxy_pass http://localhost:5000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    }
}
EOF

sudo ln -s /etc/nginx/sites-available/nahiara-backend /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
```

### 6. Enable Firewall
```bash
sudo ufw allow 22
sudo ufw allow 80
sudo ufw allow 443
sudo ufw --force enable
```

### 7. Test
```bash
curl http://localhost:5000/health
```

## ✅ Done!

Your backend is running at: `http://your-ec2-ip/health`

**Next steps:**
1. Configure domain and SSL (see EC2_DEPLOYMENT_GUIDE.md)
2. Setup Stripe webhooks
3. Test payment flow
4. Monitor with `pm2 monit`

## 🔧 Common Commands

```bash
# View logs
pm2 logs

# Restart app
pm2 restart nahiara-backend

# Database backup
pg_dump -U aquabackend nahiara_db > backup.sql

# Redis check
redis-cli ping

# Check status
pm2 status
sudo systemctl status postgresql
sudo systemctl status redis-server
sudo systemctl status nginx
```

