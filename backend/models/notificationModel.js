const pool = require("../config/database");

const Notification = {
    async list() {
        const [rows] = await pool.execute(
            "SELECT id, type, title, body, link, entity_id, unread, created_at FROM admin_notifications ORDER BY created_at DESC, id DESC LIMIT 100"
        );
        return rows;
    },
    async markRead(id) {
        await pool.execute("UPDATE admin_notifications SET unread = FALSE WHERE id = ?", [id]);
    },
    async markAllRead() {
        await pool.execute("UPDATE admin_notifications SET unread = FALSE WHERE unread = TRUE");
    },
};

module.exports = Notification;
