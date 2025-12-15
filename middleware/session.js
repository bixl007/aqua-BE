import { Session } from '../models/Session.js';
import { SessionCache } from '../config/redis.js';
import crypto from 'crypto';
import { v4 as uuidv4 } from 'uuid';

const getClientIP = (req) => req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.socket.remoteAddress || 'unknown';

const generateFingerprint = (req) => {
  const data = [req.headers['user-agent'], req.headers['accept-language'], getClientIP(req)].join('|');
  return crypto.createHash('sha256').update(data).digest('hex');
};

export async function sessionMiddleware(req, res, next) {
  try {
    let sessionId = req.cookies?.session_id || req.headers['x-session-id'];
    const ip = getClientIP(req);
    const fingerprint = generateFingerprint(req);
    const userAgent = req.headers['user-agent'] || '';
    
    let session = sessionId ? await SessionCache.get(sessionId) : null;

    if (!session && sessionId) {
      session = await Session.findBySessionId(sessionId);
      if (session) await SessionCache.set(sessionId, session, 86400);
    }

    if (!session || !session.is_active) {
      sessionId = uuidv4();
      session = await Session.create({
        session_id: sessionId,
        ip_address: ip,
        user_agent: userAgent,
        device_fingerprint: fingerprint,
        is_active: true
      });
      await SessionCache.set(sessionId, session, 86400);
    } else {
      // Update async to not block response
      Promise.all([
        Session.updateLastSeen(sessionId, ip),
        SessionCache.updateActivity(sessionId, 86400)
      ]).catch(err => console.error('Session update error:', err));
    }

    req.session = session;
    req.sessionId = sessionId;
    req.deviceFingerprint = fingerprint;

    res.cookie('session_id', sessionId, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
    });

    next();
  } catch (error) {
    console.error('Session Middleware Error:', error);
    next();
  }
}
