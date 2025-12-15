# AWS Deployment Guide

This guide covers deploying the Nahiara Order & Payment Platform backend to AWS.

## Architecture Overview

```
┌─────────────┐
│   Route 53  │ (DNS)
└──────┬──────┘
       │
┌──────▼──────┐
│ CloudFront  │ (CDN)
└──────┬──────┘
       │
┌──────▼─────────────────┐
│  Application Load      │
│  Balancer (ALB)        │
└──────┬─────────────────┘
       │
┌──────▼─────────────────┐
│  EC2 / Elastic         │
│  Beanstalk             │
│  (Node.js App)         │
└──────┬─────────────────┘
       │
┌──────▼─────────────────┐
│  RDS PostgreSQL        │
│  (Database)            │
└────────────────────────┘
```

## Prerequisites

- AWS Account
- AWS CLI installed and configured
- Domain name configured
- Stripe account with production keys

## Step 1: Database Setup (RDS PostgreSQL)

1. **Create RDS Instance:**
   ```bash
   aws rds create-db-instance \
     --db-instance-identifier nahiara-db \
     --db-instance-class db.t3.micro \
     --engine postgres \
     --master-username nahiara_admin \
     --master-user-password YOUR_SECURE_PASSWORD \
     --allocated-storage 20 \
     --vpc-security-group-ids sg-xxxxx \
     --publicly-accessible
   ```

2. **Note the endpoint** (e.g., `nahiara-db.xxxxx.us-east-1.rds.amazonaws.com`)

3. **Update security group** to allow PostgreSQL (port 5432) from your application

## Step 2: Application Deployment

### Option A: Elastic Beanstalk (Recommended)

1. **Install EB CLI:**
   ```bash
   pip install awsebcli
   ```

2. **Initialize EB:**
   ```bash
   cd backed
   eb init -p node.js -r us-east-1 nahiara-backend
   ```

3. **Create environment:**
   ```bash
   eb create nahiara-production \
     --envvars \
       NODE_ENV=production,\
       DB_HOST=nahiara-db.xxxxx.us-east-1.rds.amazonaws.com,\
       DB_PORT=5432,\
       DB_NAME=nahiara_db,\
       DB_USER=nahiara_admin,\
       DB_PASSWORD=YOUR_PASSWORD,\
       DB_SSL=true,\
       STRIPE_SECRET_KEY=sk_live_xxxxx,\
       STRIPE_PUBLISHABLE_KEY=pk_live_xxxxx,\
       STRIPE_WEBHOOK_SECRET=whsec_xxxxx,\
       JWT_SECRET=YOUR_JWT_SECRET,\
       ADMIN_EMAIL=admin@asociacionnahiara.org,\
       ADMIN_PASSWORD=YOUR_ADMIN_PASSWORD,\
       ALLOWED_ORIGINS=https://www.aquamundi.org,https://www.asociacionnahiara.org
   ```

4. **Deploy:**
   ```bash
   eb deploy
   ```

### Option B: EC2 Instance

1. **Launch EC2 Instance:**
   - AMI: Amazon Linux 2
   - Instance Type: t3.small or larger
   - Security Group: Allow HTTP (80), HTTPS (443), SSH (22)

2. **Connect and setup:**
   ```bash
   ssh -i your-key.pem ec2-user@your-instance-ip
   
   # Install Node.js
   curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.39.0/install.sh | bash
   source ~/.bashrc
   nvm install 18
   nvm use 18
   
   # Install PM2
   npm install -g pm2
   
   # Clone and setup
   git clone your-repo
   cd backed
   npm install
   
   # Create .env file
   nano .env
   # (Add all environment variables)
   
   # Run migrations
   npm run migrate
   npm run seed
   
   # Start with PM2
   pm2 start server.js --name nahiara-backend
   pm2 save
   pm2 startup
   ```

## Step 3: SSL Certificate (ACM)

1. **Request Certificate:**
   - Go to AWS Certificate Manager
   - Request public certificate
   - Add domains: `api.aquamundi.org`, `api.asociacionnahiara.org`
   - Validate via DNS or email

2. **Note the ARN** for load balancer configuration

## Step 4: Application Load Balancer

1. **Create ALB:**
   - Target Group: Your EC2 instances or EB environment
   - Listener: HTTPS (443) with ACM certificate
   - Health Check: `/health`

2. **Update security groups** to allow traffic from ALB

## Step 5: CloudFront (Optional but Recommended)

1. **Create Distribution:**
   - Origin: Your ALB
   - Viewer Protocol Policy: Redirect HTTP to HTTPS
   - SSL Certificate: Use ACM certificate
   - Caching: Customize as needed

2. **Update CORS** in backend to allow CloudFront domain

## Step 6: Route 53 DNS

1. **Create A Record:**
   - Name: `api.aquamundi.org` or `api.asociacionnahiara.org`
   - Type: A - Alias
   - Alias Target: Your CloudFront distribution or ALB

## Step 7: Stripe Webhook Configuration

1. **In Stripe Dashboard:**
   - Go to Developers > Webhooks
   - Add endpoint: `https://api.aquamundi.org/api/webhooks/stripe`
   - Select events:
     - `payment_intent.succeeded`
     - `payment_intent.payment_failed`
     - `charge.refunded`

2. **Copy webhook signing secret** to `STRIPE_WEBHOOK_SECRET`

## Step 8: Environment Variables

Set all required environment variables:

```bash
# Database
DB_HOST=nahiara-db.xxxxx.us-east-1.rds.amazonaws.com
DB_PORT=5432
DB_NAME=nahiara_db
DB_USER=nahiara_admin
DB_PASSWORD=YOUR_SECURE_PASSWORD
DB_SSL=true

# Stripe
STRIPE_SECRET_KEY=sk_live_xxxxx
STRIPE_PUBLISHABLE_KEY=pk_live_xxxxx
STRIPE_WEBHOOK_SECRET=whsec_xxxxx

# Security
JWT_SECRET=YOUR_VERY_SECURE_JWT_SECRET
ALLOWED_ORIGINS=https://www.aquamundi.org,https://www.asociacionnahiara.org

# Admin
ADMIN_EMAIL=admin@asociacionnahiara.org
ADMIN_PASSWORD=YOUR_SECURE_ADMIN_PASSWORD

# Email (Optional)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password
SMTP_FROM=orders@asociacionnahiara.org

# Company Info
COMPANY_NAME=International Association for the Defense of Flowers Proveneya & Nahiara
COMPANY_ADDRESS=FLOR_∞ - 28.1235° N, 15.4363° W - Gran Canaria
COMPANY_EMAIL=partnerships@asociacionnahiara.org
COMPANY_PHONE=+34 625 50 18 67
```

## Step 9: Database Migration

1. **SSH into your server** or use EB console
2. **Run migrations:**
   ```bash
   npm run migrate
   npm run seed
   ```

## Step 10: Testing

1. **Health Check:**
   ```bash
   curl https://api.aquamundi.org/health
   ```

2. **Test Products:**
   ```bash
   curl https://api.aquamundi.org/api/products
   ```

3. **Test Stripe Webhook:**
   - Use Stripe CLI or Dashboard test mode
   - Verify webhook events are received

## Monitoring & Logging

### CloudWatch

- Set up CloudWatch Logs for application logs
- Create alarms for error rates
- Monitor database connections

### PM2 Monitoring (if using EC2)

```bash
pm2 monit
pm2 logs nahiara-backend
```

## Backup Strategy

1. **Database Backups:**
   - Enable automated RDS snapshots
   - Retention: 7-30 days

2. **Invoice Backups:**
   - Consider storing invoices in S3
   - Set up lifecycle policies

## Security Checklist

- ✅ SSL/TLS enabled
- ✅ Database not publicly accessible (use security groups)
- ✅ Environment variables secured
- ✅ Rate limiting enabled
- ✅ CORS properly configured
- ✅ Stripe webhook signature verification
- ✅ Regular security updates
- ✅ Database backups enabled

## Scaling

### Horizontal Scaling
- Add more EC2 instances behind ALB
- Use Auto Scaling Groups

### Database Scaling
- Enable RDS Multi-AZ for high availability
- Consider read replicas for heavy read workloads

## Cost Optimization

- Use Reserved Instances for predictable workloads
- Enable RDS automated backups with appropriate retention
- Use S3 lifecycle policies for invoice storage
- Monitor CloudWatch costs

## Support

For deployment issues:
- Check CloudWatch Logs
- Verify security group rules
- Test database connectivity
- Verify environment variables

## Next Steps

1. Set up monitoring and alerts
2. Configure automated backups
3. Set up staging environment
4. Implement CI/CD pipeline
5. Performance testing
6. Security audit


