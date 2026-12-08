const pool = require("../config/database");

const Review = {
    async create({ productId, orderNumber, name, email, rating, content }) {
        let orderId = null;
        let verified = false;
        if (orderNumber) {
            const [orders] = await pool.execute(
                "SELECT id, customer_email, status, payment_verification FROM customer_orders WHERE order_number = ?",
                [orderNumber]
            );
            if (orders[0] && orders[0].customer_email.toLowerCase() === email.toLowerCase() &&
                orders[0].payment_verification === "verified" &&
                orders[0].status === "delivered") {
                orderId = orders[0].id;
                verified = true;
            }
        }
        const [result] = await pool.execute(
            `INSERT INTO product_reviews
             (product_id, order_id, reviewer_name, reviewer_email, rating, content, status, is_verified_purchase)
             VALUES (?, ?, ?, ?, ?, ?, 'pending', ?)`,
            [productId, orderId, name, email, rating, content, verified]
        );
        await pool.execute(
            "INSERT INTO admin_notifications (type, title, body, link, entity_id) VALUES ('review', 'New review awaiting review', ?, '/admin', ?)",
            [`A ${rating}-star review was submitted`, result.insertId]
        );
        return { id: result.insertId, verified_purchase: verified };
    },
    async listPublic(productId) {
        const [rows] = await pool.execute(
            `SELECT id, reviewer_name, rating, content, is_verified_purchase, created_at
             FROM product_reviews
             WHERE product_id = ? AND status = 'approved'
             ORDER BY created_at DESC`,
            [productId]
        );
        return rows;
    },
    async listAdmin() {
        const [rows] = await pool.execute(
            `SELECT r.*, p.name AS product_name
             FROM product_reviews r
             JOIN products p ON p.id = r.product_id
             ORDER BY r.created_at DESC`,
            []
        );
        return rows;
    },
    async setStatus(id, status) {
        await pool.execute("UPDATE product_reviews SET status = ? WHERE id = ?", [status, id]);
    },
};

module.exports = Review;
