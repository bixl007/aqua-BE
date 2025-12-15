# 📋 Backend Logs Guide for EC2

Complete guide for viewing and managing backend logs on your EC2 instance.

---

## 🚀 Quick Start

### **Using the Helper Script:**

```bash
# Make script executable (first time only)
chmod +x scripts/view-logs.sh

# View all available options
./scripts/view-logs.sh

# Common commands:
./scripts/view-logs.sh pm2        # Real-time logs
./scripts/view-logs.sh error      # Last 100 error lines
./scripts/view-logs.sh follow     # Follow logs
./scripts/view-logs.sh status     # Check status
```

---

## 📊 PM2 Logs (Recommended)

PM2 automatically captures all console.log(), console.error(), and stdout/stderr output.

### **Real-Time Viewing:**

```bash
# View all logs (live)
pm2 logs

# View specific app logs
pm2 logs aqua-backend

# View last 100 lines and follow
pm2 logs aqua-backend --lines 100

# View only errors
pm2 logs aqua-backend --err

# View only output
pm2 logs aqua-backend --out
```

### **Log Files Location:**

```bash
# Navigate to PM2 logs directory
cd ~/.pm2/logs/

# List all log files
ls -lah

# Typical files:
# - aqua-backend-out.log (stdout, console.log)
# - aqua-backend-error.log (stderr, console.error)
```

### **View Log Files Directly:**

```bash
# View last 100 lines of output
tail -n 100 ~/.pm2/logs/aqua-backend-out.log

# View last 100 lines of errors
tail -n 100 ~/.pm2/logs/aqua-backend-error.log

# Follow logs in real-time
tail -f ~/.pm2/logs/aqua-backend-out.log
tail -f ~/.pm2/logs/aqua-backend-error.log

# Search for specific errors
grep "Error" ~/.pm2/logs/aqua-backend-error.log
grep "connection" ~/.pm2/logs/aqua-backend-out.log
```

### **Managing PM2 Logs:**

```bash
# Clear all logs
pm2 flush

# Clear logs and reload app
pm2 flush && pm2 reload aqua-backend

# Rotate logs (archive old logs)
pm2 install pm2-logrotate
pm2 set pm2-logrotate:max_size 10M
pm2 set pm2-logrotate:retain 30
```

---

## 🌐 Nginx Logs

If you're using Nginx as a reverse proxy:

```bash
# Access logs (all HTTP requests)
sudo tail -f /var/log/nginx/access.log

# Error logs (Nginx errors)
sudo tail -f /var/log/nginx/error.log

# View last 50 lines
sudo tail -n 50 /var/log/nginx/access.log

# Search for 404 errors
grep "404" /var/log/nginx/access.log

# Search for 500 errors
grep "500" /var/log/nginx/error.log

# View logs from today
sudo grep "$(date +%d/%b/%Y)" /var/log/nginx/access.log
```

---

## 🖥️ System Logs

View system-level logs using journalctl:

```bash
# View all logs for your service
sudo journalctl -u aqua-backend

# Follow logs in real-time
sudo journalctl -u aqua-backend -f

# View last 100 lines
sudo journalctl -u aqua-backend -n 100

# View logs from last hour
sudo journalctl -u aqua-backend --since "1 hour ago"

# View logs from today
sudo journalctl -u aqua-backend --since today

# View logs between timestamps
sudo journalctl -u aqua-backend --since "2025-01-20 10:00:00" --until "2025-01-20 11:00:00"
```

---

## 🔍 Advanced Log Analysis

### **Search and Filter:**

```bash
# Search for specific error in logs
pm2 logs aqua-backend | grep "database connection"

# Count errors in last 24 hours
grep "Error" ~/.pm2/logs/aqua-backend-error.log | wc -l

# Find unique errors
grep "Error" ~/.pm2/logs/aqua-backend-error.log | sort | uniq

# View logs with line numbers
cat -n ~/.pm2/logs/aqua-backend-error.log | tail -n 50
```

### **Monitor Multiple Logs Simultaneously:**

```bash
# Install multitail (if not already installed)
sudo apt install multitail

# View multiple logs at once
multitail ~/.pm2/logs/aqua-backend-out.log ~/.pm2/logs/aqua-backend-error.log
```

### **Save Logs for Analysis:**

```bash
# Export last 1000 lines to file
tail -n 1000 ~/.pm2/logs/aqua-backend-error.log > ~/error-analysis.log

# Export with timestamp
pm2 logs aqua-backend --lines 500 --nostream > ~/logs-$(date +%Y%m%d-%H%M%S).log
```

---

## 🐛 Common Issues & Solutions

### **Issue: Logs not appearing**

```bash
# Check if PM2 is running
pm2 status

# Check log file permissions
ls -lah ~/.pm2/logs/

# Restart PM2
pm2 restart aqua-backend

# Check Node.js process
ps aux | grep node
```

### **Issue: Log files too large**

```bash
# Check log file sizes
du -h ~/.pm2/logs/*.log

# Clear logs
pm2 flush

# Install log rotation
pm2 install pm2-logrotate
```

### **Issue: Can't find specific error**

```bash
# Search with context (5 lines before and after)
grep -C 5 "Error" ~/.pm2/logs/aqua-backend-error.log

# Search case-insensitive
grep -i "database" ~/.pm2/logs/aqua-backend-out.log

# Search multiple files
grep -r "connection failed" ~/.pm2/logs/
```

---

## 📈 Monitoring & Alerting

### **Real-Time Monitoring:**

```bash
# Install PM2 monitoring
pm2 install pm2-server-monit

# View real-time metrics
pm2 monit

# View PM2 web dashboard (optional)
pm2 web
```

### **Automated Log Monitoring:**

```bash
# Watch for errors and alert
watch -n 10 'tail -n 20 ~/.pm2/logs/aqua-backend-error.log'

# Create alert script
cat > ~/check-errors.sh << 'EOF'
#!/bin/bash
ERROR_COUNT=$(grep -c "Error" ~/.pm2/logs/aqua-backend-error.log)
if [ $ERROR_COUNT -gt 100 ]; then
  echo "WARNING: $ERROR_COUNT errors found!"
  # Add email notification here
fi
EOF

chmod +x ~/check-errors.sh
```

---

## 📝 Best Practices

1. **Regular Log Checks**: Check logs at least once daily
2. **Log Rotation**: Set up automatic log rotation to prevent disk space issues
3. **Error Monitoring**: Set up alerts for critical errors
4. **Keep History**: Retain logs for at least 30 days
5. **Backup Logs**: Archive important logs before clearing
6. **Use Structured Logging**: Add timestamps and context to all logs

### **Example: Structured Logging in Your App**

```javascript
// Add to your backend code
const logWithTimestamp = (level, message, data = {}) => {
  const timestamp = new Date().toISOString();
  const logEntry = {
    timestamp,
    level,
    message,
    ...data
  };
  console.log(JSON.stringify(logEntry));
};

// Usage:
logWithTimestamp('INFO', 'Server started', { port: 3001 });
logWithTimestamp('ERROR', 'Database connection failed', { error: err.message });
```

---

## 🔧 Quick Commands Cheat Sheet

```bash
# Most Common Commands:
pm2 logs                              # View all logs
pm2 logs aqua-backend --lines 100     # Last 100 lines
tail -f ~/.pm2/logs/aqua-backend-error.log  # Follow errors
pm2 flush                             # Clear logs
pm2 status                            # Check status

# Nginx:
sudo tail -f /var/log/nginx/error.log  # Follow Nginx errors

# System:
sudo journalctl -u aqua-backend -f     # Follow system logs

# Search:
grep "Error" ~/.pm2/logs/aqua-backend-error.log  # Find errors

# Clear:
pm2 flush                             # Clear PM2 logs
sudo truncate -s 0 /var/log/nginx/access.log  # Clear Nginx logs
```

---

## 📞 Getting Help

If logs show persistent errors:

1. Check the error message carefully
2. Search for the error in the backend code
3. Verify database and Redis connections
4. Check environment variables (.env)
5. Ensure all services are running
6. Review recent code changes

**Quick Health Check:**

```bash
# Check all services
pm2 status
sudo systemctl status postgresql
sudo systemctl status redis
sudo systemctl status nginx

# Test connections
psql -U aquabackend -d nahiara_db -c "SELECT 1;"
redis-cli ping
curl http://localhost:3001/health
```

---

## 🎯 Summary

**For daily monitoring:**
- Use `pm2 logs aqua-backend` for real-time logs
- Use `./scripts/view-logs.sh error` for quick error check

**For debugging:**
- Use `tail -f` to follow specific log files
- Use `grep` to search for specific errors
- Use `journalctl` for system-level issues

**For maintenance:**
- Clear logs weekly with `pm2 flush`
- Set up log rotation for automatic cleanup
- Monitor log file sizes regularly

---

Happy logging! 🚀

