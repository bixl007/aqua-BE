import express from 'express';
import multer from 'multer';
import { authenticate, isAdmin } from '../middleware/auth.js';
import { uploadToS3, validateImageFile } from '../config/s3.js';

const router = express.Router();

// Configure Multer for memory storage
const storage = multer.memoryStorage();
const upload = multer({
  storage: storage,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB limit
  },
});

/**
 * Upload product image to S3
 * POST /api/upload/product-image
 * Protected: Admin only
 */
router.post('/product-image', authenticate, isAdmin, upload.single('image'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: { message: 'No file uploaded' },
      });
    }

    // Validate image
    validateImageFile(req.file);

    // Upload to S3
    const imageUrl = await uploadToS3(
      req.file.buffer,
      req.file.originalname,
      req.file.mimetype,
      'products'
    );

    res.json({
      success: true,
      data: {
        imageUrl,
        fileName: req.file.originalname,
        fileSize: req.file.size,
        mimeType: req.file.mimetype,
      },
    });
  } catch (error) {
    console.error('Upload error:', error);
    res.status(500).json({
      success: false,
      error: { message: error.message || 'Failed to upload image' },
    });
  }
});

/**
 * Upload multiple product images
 * POST /api/upload/product-images
 * Protected: Admin only
 */
router.post('/product-images', authenticate, isAdmin, upload.array('images', 5), async (req, res) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({
        success: false,
        error: { message: 'No files uploaded' },
      });
    }

    // Validate all images
    req.files.forEach(file => validateImageFile(file));

    // Upload all to S3
    const uploadPromises = req.files.map(file =>
      uploadToS3(file.buffer, file.originalname, file.mimetype, 'products')
    );

    const imageUrls = await Promise.all(uploadPromises);

    res.json({
      success: true,
      data: {
        imageUrls,
        count: imageUrls.length,
      },
    });
  } catch (error) {
    console.error('Multiple upload error:', error);
    res.status(500).json({
      success: false,
      error: { message: error.message || 'Failed to upload images' },
    });
  }
});

/**
 * Upload digital product file (PDF, EPUB, etc.)
 * POST /api/upload/digital-file
 * Protected: Admin only
 */
router.post('/digital-file', authenticate, isAdmin, upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: { message: 'No file uploaded' },
      });
    }

    // Validate file types for digital products
    const allowedTypes = [
      'application/pdf',
      'application/epub+zip',
      'application/zip',
      'application/x-zip-compressed',
    ];

    if (!allowedTypes.includes(req.file.mimetype)) {
      return res.status(400).json({
        success: false,
        error: { message: 'Invalid file type. Only PDF, EPUB, and ZIP files are allowed.' },
      });
    }

    // Upload to S3 (in private folder - these should be protected)
    const fileUrl = await uploadToS3(
      req.file.buffer,
      req.file.originalname,
      req.file.mimetype,
      'digital-products'
    );

    res.json({
      success: true,
      data: {
        fileUrl,
        fileName: req.file.originalname,
        fileSize: req.file.size,
        mimeType: req.file.mimetype,
      },
    });
  } catch (error) {
    console.error('Digital file upload error:', error);
    res.status(500).json({
      success: false,
      error: { message: error.message || 'Failed to upload digital file' },
    });
  }
});

/**
 * Health check endpoint
 * GET /api/upload/health
 */
router.get('/health', (req, res) => {
  res.json({
    success: true,
    message: 'Upload service is running',
    maxFileSize: '5MB',
    allowedImageTypes: ['JPEG', 'PNG', 'WEBP', 'GIF'],
  });
});

export default router;

