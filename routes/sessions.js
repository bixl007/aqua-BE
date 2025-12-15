import express from 'express';
import { Session } from '../models/Session.js';
import { SessionActivity } from '../models/SessionActivity.js';
import { SessionPreference } from '../models/SessionPreference.js';
import { sessionMiddleware, requireSession } from '../middleware/session.js';
import { validate } from '../middleware/validation.js';
import { body } from 'express-validator';

const router = express.Router();

// Apply session middleware to all routes
router.use(sessionMiddleware);

// Get current session
router.get('/current', requireSession, async (req, res) => {
  try {
    const session = await Session.getWithPreferences(req.sessionId);
    
    res.json({
      success: true,
      data: session,
    });
  } catch (error) {
    throw error;
  }
});

// Update session (GDPR consent, tracking, etc.)
router.patch('/current', requireSession, [
  body('gdpr_consent').optional().isBoolean(),
  body('tracking_enabled').optional().isBoolean(),
  body('metadata').optional().isObject(),
], validate, async (req, res) => {
  try {
    const updateData = {};
    
    if (req.body.gdpr_consent !== undefined) {
      updateData.gdpr_consent = req.body.gdpr_consent;
    }
    
    if (req.body.tracking_enabled !== undefined) {
      updateData.tracking_enabled = req.body.tracking_enabled;
    }
    
    if (req.body.metadata !== undefined) {
      updateData.metadata = req.body.metadata;
    }

    const updatedSession = await Session.update(req.sessionId, updateData);
    
    res.json({
      success: true,
      data: updatedSession,
    });
  } catch (error) {
    throw error;
  }
});

// Track activity
router.post('/activities', requireSession, [
  body('activity_type').trim().notEmpty().withMessage('Activity type is required'),
  body('activity_data').optional().isObject(),
  body('page_url').optional().isString(),
  body('referrer').optional().isString(),
], validate, async (req, res) => {
  try {
    // Check if tracking is enabled
    if (!req.session.tracking_enabled) {
      return res.json({
        success: true,
        message: 'Tracking disabled for this session',
      });
    }

    const activity = await SessionActivity.create({
      session_id: req.sessionId,
      activity_type: req.body.activity_type,
      activity_data: req.body.activity_data || {},
      page_url: req.body.page_url || req.originalUrl,
      referrer: req.body.referrer || req.headers.referer,
    });

    res.json({
      success: true,
      data: activity,
    });
  } catch (error) {
    throw error;
  }
});

// Get session activities
router.get('/activities', requireSession, async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 50;
    const offset = parseInt(req.query.offset) || 0;

    const activities = await SessionActivity.findBySessionId(req.sessionId, limit, offset);
    
    res.json({
      success: true,
      data: activities,
      pagination: {
        limit,
        offset,
        count: activities.length,
      },
    });
  } catch (error) {
    throw error;
  }
});

// Get session preferences
router.get('/preferences', requireSession, async (req, res) => {
  try {
    const preferences = await SessionPreference.getBySessionId(req.sessionId);
    
    res.json({
      success: true,
      data: preferences || {
        currency: 'eur',
        language: 'en',
        theme: 'light',
        preferences: {},
      },
    });
  } catch (error) {
    throw error;
  }
});

// Update session preferences
router.patch('/preferences', requireSession, [
  body('currency').optional().isIn(['eur', 'usd', 'gbp', 'jpy']),
  body('language').optional().isString(),
  body('theme').optional().isString(),
  body('preferences').optional().isObject(),
], validate, async (req, res) => {
  try {
    const preferences = await SessionPreference.upsert(req.sessionId, {
      currency: req.body.currency,
      language: req.body.language,
      theme: req.body.theme,
      preferences: req.body.preferences,
    });
    
    res.json({
      success: true,
      data: preferences,
    });
  } catch (error) {
    throw error;
  }
});

// Delete session (GDPR - right to be forgotten)
router.delete('/current', requireSession, async (req, res) => {
  try {
    await Session.delete(req.sessionId);
    
    // Clear cookie
    res.clearCookie('session_id');
    
    res.json({
      success: true,
      message: 'Session data deleted successfully',
    });
  } catch (error) {
    throw error;
  }
});

export default router;



