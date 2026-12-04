const db = require("../config/database");

const ProductVariation = {
    async create({ product_id, variation_name, variation_value, price_adjustment, is_available }) {
        const [result] = await db.query(
            `INSERT INTO product_variations
             (product_id, variation_name, variation_value, price_adjustment, is_available)
             VALUES (?, ?, ?, ?, ?)`,
            [product_id, variation_name, variation_value, price_adjustment ?? 0, is_available ?? true]
        );
        return this.getById(result.insertId);
    },

    async getById(id) {
        const [rows] = await db.query("SELECT * FROM product_variations WHERE id = ?", [id]);
        return rows[0];
    },

    async getByProductId(productId) {
        const [rows] = await db.query(
            "SELECT * FROM product_variations WHERE product_id = ? ORDER BY id ASC",
            [productId]
        );
        return rows;
    },

    async update(id, productId, variation) {
        await db.query(
            `UPDATE product_variations
             SET variation_name = ?, variation_value = ?, price_adjustment = ?, is_available = ?
             WHERE id = ? AND product_id = ?`,
            [variation.variation_name, variation.variation_value, variation.price_adjustment,
                variation.is_available, id, productId]
        );
        return this.getById(id);
    },

    async setAvailability(id, productId, isAvailable) {
        await db.query(
            "UPDATE product_variations SET is_available = ? WHERE id = ? AND product_id = ?",
            [isAvailable, id, productId]
        );
        return this.getById(id);
    },

    async delete(id, productId) {
        const [result] = await db.query(
            "DELETE FROM product_variations WHERE id = ? AND product_id = ?",
            [id, productId]
        );
        return result.affectedRows > 0;
    }
};

module.exports = ProductVariation;
