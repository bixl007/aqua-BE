import { query } from '../config/database.js';
import { v4 as uuidv4 } from 'uuid';

export class Session {
  // Create new session
  static async create(sessionData) {
    const {
      session_id,
      device_fingerprint,
      ip_address,
      user_agent,
      country,
      city,
      gdpr_consent = false,
      tracking_enabled = true,
      metadata = {},
    } = sessionData;

    const id = uuidv4();
    const result = await query(
      `INSERT INTO sessions (
        id, session_id, device_fingerprint, ip_address, user_agent, 
        country, city, gdpr_consent, tracking_enabled, metadata
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      RETURNING *`,
      [
        id,
        session_id,
        device_fingerprint,
        ip_address,
        user_agent,
        country,
        city,
        gdpr_consent,
        tracking_enabled,
        JSON.stringify(metadata),
      ]
    );

    // Create default preferences
    await query(
      `INSERT INTO session_preferences (session_id, currency, language)
       VALUES ($1, 'eur', 'en')
       ON CONFLICT (session_id) DO NOTHING`,
      [id]
    );

    return result.rows[0];
  }

  // Find session by session_id
  static async findBySessionId(sessionId) {
    const result = await query(
      'SELECT * FROM sessions WHERE session_id = $1',
      [sessionId]
    );
    return result.rows[0];
  }

  // Find session by device fingerprint
  static async findByDeviceFingerprint(fingerprint) {
    const result = await query(
      'SELECT * FROM sessions WHERE device_fingerprint = $1 AND is_active = true ORDER BY last_seen DESC LIMIT 1',
      [fingerprint]
    );
    return result.rows[0];
  }

  // Find session by IP address (for recovery when localStorage is cleared)
  static async findByIPAddress(ipAddress, maxAgeHours = 168) {
    // Look for active sessions with this IP within last 7 days (default)
    const maxAge = new Date(Date.now() - maxAgeHours * 60 * 60 * 1000).toISOString();
    const result = await query(
      `SELECT * FROM sessions 
       WHERE ip_address = $1 
       AND is_active = true 
       AND last_seen >= $2
       ORDER BY last_seen DESC 
       LIMIT 1`,
      [ipAddress, maxAge]
    );
    return result.rows[0];
  }

  // Find session by IP address AND device fingerprint (strongest match)
  static async findByIPAndFingerprint(ipAddress, fingerprint, maxAgeHours = 168) {
    const maxAge = new Date(Date.now() - maxAgeHours * 60 * 60 * 1000).toISOString();
    const result = await query(
      `SELECT * FROM sessions 
       WHERE ip_address = $1 
       AND device_fingerprint = $2
       AND is_active = true 
       AND last_seen >= $3
       ORDER BY last_seen DESC 
       LIMIT 1`,
      [ipAddress, fingerprint, maxAge]
    );
    return result.rows[0];
  }

  // Find recent sessions by IP (for cross-device matching)
  static async findRecentByIP(ipAddress, limit = 5, maxAgeHours = 168) {
    const maxAge = new Date(Date.now() - maxAgeHours * 60 * 60 * 1000).toISOString();
    const result = await query(
      `SELECT * FROM sessions 
       WHERE ip_address = $1 
       AND is_active = true 
       AND last_seen >= $2
       ORDER BY last_seen DESC 
       LIMIT $3`,
      [ipAddress, maxAge, limit]
    );
    return result.rows;
  }

  // Update session (last seen, etc.)
  static async update(sessionId, updateData) {
    const fields = [];
    const values = [];
    let paramCount = 1;

    if (updateData.last_seen !== undefined) {
      fields.push(`last_seen = $${paramCount}`);
      values.push(updateData.last_seen);
      paramCount++;
    }

    if (updateData.gdpr_consent !== undefined) {
      fields.push(`gdpr_consent = $${paramCount}`);
      values.push(updateData.gdpr_consent);
      paramCount++;
    }

    if (updateData.tracking_enabled !== undefined) {
      fields.push(`tracking_enabled = $${paramCount}`);
      values.push(updateData.tracking_enabled);
      paramCount++;
    }

    if (updateData.metadata !== undefined) {
      fields.push(`metadata = $${paramCount}`);
      values.push(JSON.stringify(updateData.metadata));
      paramCount++;
    }

    if (updateData.is_active !== undefined) {
      fields.push(`is_active = $${paramCount}`);
      values.push(updateData.is_active);
      paramCount++;
    }

    if (updateData.device_fingerprint !== undefined) {
      fields.push(`device_fingerprint = $${paramCount}`);
      values.push(updateData.device_fingerprint);
      paramCount++;
    }

    if (updateData.ip_address !== undefined) {
      fields.push(`ip_address = $${paramCount}`);
      values.push(updateData.ip_address);
      paramCount++;
    }

    if (fields.length === 0) {
      return await this.findBySessionId(sessionId);
    }

    fields.push(`updated_at = CURRENT_TIMESTAMP`);
    values.push(sessionId);

    const result = await query(
      `UPDATE sessions 
       SET ${fields.join(', ')} 
       WHERE session_id = $${paramCount}
       RETURNING *`,
      values
    );

    return result.rows[0];
  }

  // Update last seen timestamp and optionally update IP if changed
  static async updateLastSeen(sessionId, newIP = null) {
    if (newIP) {
      // Update IP if provided (for tracking)
      const result = await query(
        `UPDATE sessions 
         SET last_seen = CURRENT_TIMESTAMP, 
             updated_at = CURRENT_TIMESTAMP,
             ip_address = $1
         WHERE session_id = $2
         RETURNING *`,
        [newIP, sessionId]
      );
      return result.rows[0];
    } else {
      // Just update timestamp
      const result = await query(
        `UPDATE sessions 
         SET last_seen = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
         WHERE session_id = $1
         RETURNING *`,
        [sessionId]
      );
      return result.rows[0];
    }
  }

  // Get session with preferences
  static async getWithPreferences(sessionId) {
    const result = await query(
      `SELECT 
        s.*,
        sp.currency,
        sp.language,
        sp.theme,
        sp.preferences as session_preferences
      FROM sessions s
      LEFT JOIN session_preferences sp ON s.id = sp.session_id
      WHERE s.session_id = $1`,
      [sessionId]
    );
    return result.rows[0];
  }

  // Delete session (GDPR - right to be forgotten)
  static async delete(sessionId) {
    // Delete will cascade to activities and preferences
    const result = await query(
      'DELETE FROM sessions WHERE session_id = $1 RETURNING *',
      [sessionId]
    );
    return result.rows[0];
  }

  // Get session statistics
  static async getStatistics(startDate, endDate) {
    const result = await query(
      `SELECT 
        COUNT(*) as total_sessions,
        COUNT(DISTINCT device_fingerprint) as unique_devices,
        COUNT(DISTINCT ip_address) as unique_ips,
        COUNT(*) FILTER (WHERE gdpr_consent = true) as consented_sessions,
        AVG(EXTRACT(EPOCH FROM (last_seen - first_seen))) as avg_session_duration
      FROM sessions
      WHERE created_at BETWEEN $1 AND $2`,
      [startDate, endDate]
    );
    return result.rows[0];
  }

  // Get active sessions count
  static async getActiveCount() {
    const result = await query(
      `SELECT COUNT(*) as count 
       FROM sessions 
       WHERE is_active = true 
       AND last_seen > NOW() - INTERVAL '30 minutes'`
    );
    return parseInt(result.rows[0].count);
  }
}



