import { query } from '../config/database.js';

export class SessionPreference {
  // Get preferences for session
  static async getBySessionId(sessionId) {
    const result = await query(
      `SELECT sp.* 
       FROM session_preferences sp
       JOIN sessions s ON sp.session_id = s.id
       WHERE s.session_id = $1`,
      [sessionId]
    );
    return result.rows[0];
  }


  // Simplified update method
  static async upsert(sessionId, preferences) {
    // Get session UUID
    const sessionResult = await query(
      'SELECT id FROM sessions WHERE session_id = $1',
      [sessionId]
    );

    if (sessionResult.rows.length === 0) {
      throw new Error('Session not found');
    }

    const sessionUuid = sessionResult.rows[0].id;

    const {
      currency = 'eur',
      language = 'en',
      theme = 'light',
      preferences: customPreferences = {},
    } = preferences;

    const result = await query(
      `INSERT INTO session_preferences (session_id, currency, language, theme, preferences, updated_at)
       VALUES ($1, $2, $3, $4, $5, CURRENT_TIMESTAMP)
       ON CONFLICT (session_id) 
       DO UPDATE SET 
         currency = EXCLUDED.currency,
         language = EXCLUDED.language,
         theme = EXCLUDED.theme,
         preferences = EXCLUDED.preferences,
         updated_at = CURRENT_TIMESTAMP
       RETURNING *`,
      [sessionUuid, currency, language, theme, JSON.stringify(customPreferences)]
    );

    return result.rows[0];
  }
}

