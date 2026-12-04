
const db = require("../config/database");

const ProductImage = {
    async create({ product_id, media_type, media_url, cloudinary_public_id, alt_text, sort_order }) {
        const [result] = await db.query(
            `INSERT INTO product_images
            (product_id, media_type, media_url, cloudinary_public_id, alt_text, sort_order)
            VALUES (?, ?, ?, ?, ?, ?)`,
            [
                product_id,
                media_type || "image",
                media_url,
                cloudinary_public_id || null,
                alt_text || null,
                sort_order ?? 0
            ]
        );

        return this.getById(result.insertId);
    },

    async getById(id) {
        const [rows] = await db.query(
            "SELECT * FROM product_images WHERE id = ?",
            [id]
        );

        return rows[0];
    },

    async getByProductId(productId) {
        const [rows] = await db.query(
            `SELECT * FROM product_images
             WHERE product_id = ?
             ORDER BY sort_order ASC, id ASC`,
            [productId]
        );

        return rows;
    },

    async delete(id) {
        const [result] = await db.query(
            "DELETE FROM product_images WHERE id = ?",
            [id]
        );

        return result.affectedRows > 0;
    }
};

module.exports = ProductImage;
