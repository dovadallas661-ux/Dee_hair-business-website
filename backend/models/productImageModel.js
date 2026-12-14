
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

    async updateMetadata(id, { alt_text, sort_order }) {
        await db.query(
            "UPDATE product_images SET alt_text = ?, sort_order = ? WHERE id = ?",
            [alt_text, sort_order, id]
        );
        return this.getById(id);
    },

    async reorderForProduct(productId, mediaIds) {
        const connection = await db.getConnection();
        try {
            await connection.beginTransaction();
            const [rows] = await connection.execute(
                "SELECT id FROM product_images WHERE product_id = ? ORDER BY sort_order ASC, id ASC",
                [productId]
            );
            const existingIds = rows.map((row) => Number(row.id));
            if (existingIds.length !== mediaIds.length ||
                existingIds.some((id) => !mediaIds.includes(id))) {
                throw Object.assign(new Error("Media order does not match product media"), { code: "MEDIA_ORDER_MISMATCH" });
            }
            for (const [index, id] of mediaIds.entries()) {
                await connection.execute(
                    "UPDATE product_images SET sort_order = ? WHERE id = ? AND product_id = ?",
                    [index + 1, id, productId]
                );
            }
            await connection.commit();
            return true;
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }
    },

    async countByCloudinaryPublicId(publicId) {
        const [rows] = await db.query(
            "SELECT COUNT(*) AS count FROM product_images WHERE cloudinary_public_id = ?",
            [publicId]
        );
        return Number(rows[0]?.count) || 0;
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
