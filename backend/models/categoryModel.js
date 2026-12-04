
const db = require("../config/database");

const Category = {
    async getAll() {
        const [rows] = await db.query(
            "SELECT * FROM categories ORDER BY sort_order ASC, created_at DESC"
        );

        return rows;
    },

    async getById(id) {
        const [rows] = await db.query(
            "SELECT * FROM categories WHERE id = ?",
            [id]
        );

        return rows[0];
    },

    async create(category) {
        const {
            name,
            slug,
            description,
            image_url,
            sort_order,
            is_active
        } = category;

        const [result] = await db.query(
            `INSERT INTO categories
            (name, slug, description, image_url, sort_order, is_active)
            VALUES (?, ?, ?, ?, ?, ?)`,
            [
                name,
                slug,
                description || null,
                image_url || null,
                sort_order ?? 0,
                is_active ?? true
            ]
        );

        return this.getById(result.insertId);
    },

    async update(id, category) {
        const existing = await this.getById(id);
        if (!existing) return undefined;
        const next = { ...existing, ...category };

        await db.query(
            `UPDATE categories
            SET name = ?, slug = ?, description = ?,
                image_url = ?, sort_order = ?, is_active = ?
            WHERE id = ?`,
            [
                next.name,
                next.slug,
                next.description || null,
                next.image_url || null,
                next.sort_order ?? 0,
                next.is_active,
                id
            ]
        );

        return this.getById(id);
    },

    async delete(id) {
        const [result] = await db.query(
            "DELETE FROM categories WHERE id = ?",
            [id]
        );

        return result.affectedRows > 0;
    }
};

module.exports = Category;
