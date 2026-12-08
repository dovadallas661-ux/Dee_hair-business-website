const pool = require("../config/database");

const Message = {
    async setAIMode(id, mode) {
        await pool.execute(
            "UPDATE customer_conversations SET ai_mode = ?, ai_handled_at = ? WHERE id = ?",
            [mode, mode === "ai" ? null : new Date(), id]
        );
    },
    async getAIMode(id) {
        const [rows] = await pool.execute("SELECT ai_mode FROM customer_conversations WHERE id = ?", [id]);
        return rows[0]?.ai_mode || null;
    },
    async createConversation({ name, email, phone, tokenHash, body }) {
        const connection = await pool.getConnection();
        try {
            await connection.beginTransaction();
            const [conversation] = await connection.execute(
                "INSERT INTO customer_conversations (customer_name, customer_email, customer_phone, access_token_hash) VALUES (?, ?, ?, ?)",
                [name, email, phone || null, tokenHash]
            );
            const [message] = await connection.execute(
                "INSERT INTO customer_messages (conversation_id, sender, body) VALUES (?, 'customer', ?)",
                [conversation.insertId, body]
            );
            await connection.execute(
                "INSERT INTO admin_notifications (type, title, body, link, entity_id) VALUES ('message', 'New customer message', ?, '/admin', ?)",
                [`A message was received from ${name}`, conversation.insertId]
            );
            await connection.commit();
            return { conversationId: conversation.insertId, messageId: message.insertId };
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }
    },

    async getConversation(id, tokenHash) {
        const [rows] = await pool.execute(
            "SELECT id, customer_name, customer_email, customer_phone, status, created_at FROM customer_conversations WHERE id = ? AND access_token_hash = ?",
            [id, tokenHash]
        );
        return rows[0] || null;
    },

    async listForAdmin() {
        const [rows] = await pool.execute(
            `SELECT c.id, c.customer_name, c.customer_email, c.customer_phone, c.status, c.ai_mode, c.ai_handled_at, c.created_at, c.last_message_at,
                (SELECT m.body FROM customer_messages m WHERE m.conversation_id = c.id ORDER BY m.id DESC LIMIT 1) AS latest_message,
                (SELECT COUNT(*) FROM customer_messages m WHERE m.conversation_id = c.id AND m.sender = 'customer' AND m.read_at IS NULL) AS unread_count
             FROM customer_conversations c ORDER BY c.last_message_at DESC, c.id DESC`
        );
        return rows;
    },

    async getForAdmin(id) {
        const [rows] = await pool.execute(
            "SELECT id, customer_name, customer_email, customer_phone, status, ai_mode, ai_handled_at, created_at FROM customer_conversations WHERE id = ?",
            [id]
        );
        return rows[0] || null;
    },

    async listMessages(id) {
        const [rows] = await pool.execute(
            "SELECT id, sender, body, read_at, created_at FROM customer_messages WHERE conversation_id = ? ORDER BY id ASC",
            [id]
        );
        return rows;
    },

    async addMessage(id, sender, body) {
        const connection = await pool.getConnection();
        try {
            await connection.beginTransaction();
            const [result] = await connection.execute(
                "INSERT INTO customer_messages (conversation_id, sender, body) VALUES (?, ?, ?)",
                [id, sender, body]
            );
            await connection.execute(
                "UPDATE customer_conversations SET last_message_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
                [id]
            );
            await connection.commit();
            return result.insertId;
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }
    },

    async markMessagesRead(id, sender) {
        await pool.execute(
            "UPDATE customer_messages SET read_at = CURRENT_TIMESTAMP WHERE conversation_id = ? AND sender = ? AND read_at IS NULL",
            [id, sender]
        );
    },
};

module.exports = Message;
