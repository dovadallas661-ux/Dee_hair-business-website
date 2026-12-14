const pool = require("../config/database");

const AdminSession = {
    async create(sessionId, adminId, expiresAt) {
        await pool.execute(
            "INSERT INTO admin_sessions (session_id, admin_id, expires_at) VALUES (?, ?, ?)",
            [sessionId, adminId, expiresAt]
        );
    },

    async isActive(sessionId, adminId, recordActivity) {
        const [rows] = await pool.execute(
            `SELECT revoked_at,
                    expires_at > CURRENT_TIMESTAMP AS not_expired,
                    last_activity_at > DATE_SUB(CURRENT_TIMESTAMP, INTERVAL 30 MINUTE) AS not_idle
             FROM admin_sessions
             WHERE session_id = ? AND admin_id = ?`,
            [sessionId, adminId]
        );
        const session = rows[0];
        if (!session || session.revoked_at || session.not_expired !== 1 || session.not_idle !== 1) return false;
        if (recordActivity) {
            await pool.execute(
                `UPDATE admin_sessions
                 SET last_activity_at = CURRENT_TIMESTAMP
                 WHERE session_id = ? AND admin_id = ? AND revoked_at IS NULL
                   AND expires_at > CURRENT_TIMESTAMP
                   AND last_activity_at > DATE_SUB(CURRENT_TIMESTAMP, INTERVAL 30 MINUTE)`,
                [sessionId, adminId]
            );
        }
        return true;
    },

    async revoke(sessionId) {
        await pool.execute(
            "UPDATE admin_sessions SET revoked_at = CURRENT_TIMESTAMP WHERE session_id = ? AND revoked_at IS NULL",
            [sessionId]
        );
    },
};

module.exports = AdminSession;
