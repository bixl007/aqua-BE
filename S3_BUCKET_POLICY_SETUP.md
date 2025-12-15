# 🔧 S3 Bucket Policy Setup Guide

Since we removed ACL from uploads, you need to configure bucket policy for public image access.

---

## ✅ **Current Status:**

- ✅ **Image Upload:** Working! Images upload to S3 successfully
- ❌ **Image Retrieval:** Failing because images aren't publicly accessible
- 🔧 **Solution:** Configure S3 bucket policy

---

## 🚀 **Quick Fix - S3 Bucket Policy:**

### **Option 1: Public Read Access (Recommended for Product Images)**

1. **Go to AWS S3 Console**
   - Navigate to your bucket: `aquamundi-glb-models`
   - Click on **Permissions** tab
   - Scroll to **Bucket policy**

2. **Add This Policy:**

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "PublicReadGetObject",
      "Effect": "Allow",
      "Principal": "*",
      "Action": "s3:GetObject",
      "Resource": "arn:aws:s3:::aquamundi-glb-models/products/*"
    }
  ]
}
```

3. **Click Save**

4. **Also Check:**
   - **Block public access settings** → Uncheck "Block public access to buckets and objects"
   - **CORS configuration** (if needed for cross-origin requests)

### **Option 2: Using AWS CLI**

```bash
# Install AWS CLI if not installed
sudo apt install awscli

# Configure credentials
aws configure

# Apply bucket policy
aws s3api put-bucket-policy \
  --bucket aquamundi-glb-models \
  --policy file://bucket-policy.json
```

**bucket-policy.json:**
```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "PublicReadGetObject",
      "Effect": "Allow",
      "Principal": "*",
      "Action": "s3:GetObject",
      "Resource": "arn:aws:s3:::aquamundi-glb-models/products/*"
    }
  ]
}
```

---

## 🔒 **Security Considerations:**

### **For Public Product Images (Recommended):**
- ✅ Product images should be public (for shop display)
- ✅ Use bucket policy (more secure than ACL)
- ✅ Limit to specific folder (`products/*`)

### **For Private Digital Files:**
- 🔒 Digital product files should remain private
- 🔒 Use signed URLs for downloads
- 🔒 Don't include `digital-products/*` in public policy

---

## 📋 **Complete Bucket Policy (Public Images + Private Files):**

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "PublicReadProductImages",
      "Effect": "Allow",
      "Principal": "*",
      "Action": "s3:GetObject",
      "Resource": "arn:aws:s3:::aquamundi-glb-models/products/*"
    },
    {
      "Sid": "DenyPublicAccessToDigitalFiles",
      "Effect": "Deny",
      "Principal": "*",
      "Action": "s3:GetObject",
      "Resource": "arn:aws:s3:::aquamundi-glb-models/digital-products/*"
    }
  ]
}
```

---

## 🧪 **Test After Setup:**

```bash
# Test image URL from your test page
curl -I https://aquamundi-glb-models.s3.ap-south-1.amazonaws.com/products/1763707212428-test-image.png

# Should return:
# HTTP/1.1 200 OK
# Content-Type: image/png
```

---

## 🐛 **Troubleshooting:**

### **Still getting 403 Forbidden?**

1. **Check bucket policy is saved**
2. **Check Block Public Access settings:**
   - Go to Permissions → Block public access
   - Uncheck all 4 options (or at least "Block public access to buckets and objects")
3. **Verify policy syntax** (use AWS Policy Generator)
4. **Check IAM permissions** for your AWS user

### **CORS Errors?**

Add CORS configuration to your bucket:

```json
[
  {
    "AllowedHeaders": ["*"],
    "AllowedMethods": ["GET", "HEAD"],
    "AllowedOrigins": ["*"],
    "ExposeHeaders": []
  }
]
```

---

## ✅ **After Setup:**

1. ✅ Images upload successfully (already working)
2. ✅ Images are publicly accessible
3. ✅ Image retrieval test passes
4. ✅ Product images display in shop
5. ✅ Digital files remain private

---

## 📝 **Quick Checklist:**

- [ ] S3 bucket policy configured
- [ ] Block public access disabled (for product images)
- [ ] Policy applied to `products/*` folder
- [ ] Test image URL accessible
- [ ] Image retrieval test passes
- [ ] Product images display in shop

---

Your S3 setup is now complete! 🎉

