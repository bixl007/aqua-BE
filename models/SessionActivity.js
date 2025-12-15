import { query } from '../config/database.js';

export class SessionActivity {
  // Create activity
  static async create(activityData) {
    const {
      session_id,
      activity_type,
      activity_data = {},
      page_url,
      referrer,
    } = activityData;

    // Get session UUID from session_id
    const sessionResult = await query(
      'SELECT id FROM sessions WHERE session_id = $1',
      [session_id]
    );

    if (sessionResult.rows.length === 0) {
      throw new Error('Session not found');
    }

    const sessionUuid = sessionResult.rows[0].id;

    const result = await query(
      `INSERT INTO session_activities (
        session_id, activity_type, activity_data, page_url, referrer
      ) VALUES ($1, $2, $3, $4, $5)
      RETURNING *`,
      [
        sessionUuid,
        activity_type,
        JSON.stringify(activity_data),
        page_url,
        referrer,
      ]
    );

    return result.rows[0];
  }

  // Get activities for a session
  static async findBySessionId(sessionId, limit = 100, offset = 0) {
    const result = await query(
      `SELECT sa.* 
       FROM session_activities sa
       JOIN sessions s ON sa.session_id = s.id
       WHERE s.session_id = $1
       ORDER BY sa.created_at DESC
       LIMIT $2 OFFSET $3`,
      [sessionId, limit, offset]
    );
    return result.rows;
  }

  // Get activities by type
  static async findByType(activityType, limit = 100, offset = 0) {
    const result = await query(
      `SELECT sa.*, s.session_id
       FROM session_activities sa
       JOIN sessions s ON sa.session_id = s.id
       WHERE sa.activity_type = $1
       ORDER BY sa.created_at DESC
       LIMIT $2 OFFSET $3`,
      [activityType, limit, offset]
    );
    return result.rows;
  }

  // Get activity statistics
  static async getStatistics(startDate, endDate) {
    const result = await query(
      `SELECT 
        activity_type,
        COUNT(*) as count,
        COUNT(DISTINCT session_id) as unique_sessions
      FROM session_activities
      WHERE created_at BETWEEN $1 AND $2
      GROUP BY activity_type
      ORDER BY count DESC`,
      [startDate, endDate]
    );
    return result.rows;
  }

  // Get recent activities
  static async getRecent(limit = 50) {
    const result = await query(
      `SELECT sa.*, s.session_id
       FROM session_activities sa
       JOIN sessions s ON sa.session_id = s.id
       ORDER BY sa.created_at DESC
       LIMIT $1`,
      [limit]
    );
    return result.rows;
  }
}



