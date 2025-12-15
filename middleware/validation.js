import { body, param, query, validationResult } from 'express-validator';

export const validate = (validations) => {
  return async (req, res, next) => {
    await Promise.all(validations.map(validation => validation.run(req)));

    const errors = validationResult(req);
    if (errors.isEmpty()) {
      return next();
    }

    return res.status(400).json({
      success: false,
      error: {
        message: 'Validation error',
        details: errors.array(),
      },
    });
  };
};

// Product validation
export const validateProduct = [
  body('name').trim().notEmpty().withMessage('Product name is required'),
  body('description').trim().optional(),
  body('sku').trim().notEmpty().withMessage('SKU is required'),
  body('type').isIn(['book', 'card_game']).withMessage('Invalid product type'),
  body('price_eur').isFloat({ min: 0 }).withMessage('Valid EUR price is required'),
  body('price_usd').isFloat({ min: 0 }).withMessage('Valid USD price is required'),
  body('digital_price_eur').optional().isFloat({ min: 0 }),
  body('digital_price_usd').optional().isFloat({ min: 0 }),
  body('stock_quantity').optional().isInt({ min: 0 }),
  body('is_digital').optional().isBoolean(),
];

// Order validation
export const validateOrder = [
  body('customer_email').isEmail().withMessage('Valid email is required'),
  body('customer_name').trim().notEmpty().withMessage('Customer name is required'),
  body('currency').isIn(['eur', 'usd', 'gbp', 'jpy']).withMessage('Currency must be EUR, USD, GBP, or JPY'),
  body('items').isArray({ min: 1 }).withMessage('At least one item is required'),
  body('items.*.product_id').isInt().withMessage('Valid product ID is required'),
  body('items.*.quantity').isInt({ min: 1 }).withMessage('Valid quantity is required'),
  body('shipping_address').optional().isObject(),
  body('billing_address').optional().isObject(),
  body('gdpr_consent').isBoolean().withMessage('GDPR consent is required'),
];

// Payment validation
export const validatePayment = [
  body('order_id').isInt().withMessage('Valid order ID is required'),
  body('payment_method_id').trim().notEmpty().withMessage('Payment method ID is required'),
];

// Admin validation
export const validateOrderUpdate = [
  param('id').isInt().withMessage('Valid order ID is required'),
  body('status').optional().isIn(['pending', 'processing', 'completed', 'cancelled', 'refunded']),
];

