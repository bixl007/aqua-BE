// GDPR compliance middleware

/**
 * Validate GDPR consent
 */
export const requireGDPRConsent = (req, res, next) => {
  const { gdpr_consent } = req.body;

  if (gdpr_consent !== true) {
    return res.status(400).json({
      success: false,
      error: {
        message: 'GDPR consent is required to process your order',
        code: 'GDPR_CONSENT_REQUIRED',
      },
    });
  }

  next();
};

/**
 * Log data access for GDPR compliance
 */
export const logDataAccess = (action, userId, dataType) => {
  // In production, log to a secure audit log
  console.log(`[GDPR Audit] ${action} - User: ${userId}, Data: ${dataType}, Time: ${new Date().toISOString()}`);
};

/**
 * Sanitize personal data for logging
 */
export const sanitizePersonalData = (data) => {
  const sanitized = { ...data };
  
  if (sanitized.email) {
    const [local, domain] = sanitized.email.split('@');
    sanitized.email = `${local.substring(0, 2)}***@${domain}`;
  }
  
  if (sanitized.phone) {
    sanitized.phone = sanitized.phone.replace(/\d(?=\d{4})/g, '*');
  }
  
  return sanitized;
};

/**
 * Validate data retention policy
 */
export const checkDataRetention = async (customerEmail) => {
  // Implement data retention policy checks
  // For example, delete data older than X years if customer hasn't made a purchase
  // This is a placeholder - implement based on your GDPR requirements
  return true;
};


