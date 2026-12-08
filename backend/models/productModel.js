
const db = require("../config/database");
const ProductImage = require("./productImageModel");

const Product = {
    async getAllForAdmin() {
        const [rows] = await db.query(`
            SELECT products.*, categories.name AS category_name
            FROM products
            LEFT JOIN categories ON products.category_id = categories.id
            ORDER BY products.updated_at DESC, products.id DESC
        `);
        return Promise.all(rows.map(async (product) => ({
            ...product,
            media: await ProductImage.getByProductId(product.id),
        })));
    },

    async getAll() {
        const [rows] = await db.query(`
            SELECT
                products.*,
                categories.name AS category_name
            FROM products
            LEFT JOIN categories
                ON products.category_id = categories.id
            WHERE products.is_archived = FALSE
            ORDER BY products.created_at DESC
        `);

        const products = await Promise.all(
            rows.map(async (product) => ({
                ...product,
                media: await ProductImage.getByProductId(product.id)
            }))
        );

        return products;
    },

    async getById(id) {
        const [rows] = await db.query(
            `SELECT
                products.*,
                categories.name AS category_name
             FROM products
             LEFT JOIN categories
                ON products.category_id = categories.id
             WHERE products.id = ?`,
            [id]
        );

        if (!rows[0]) {
            return undefined;
        }

        const media = await ProductImage.getByProductId(id);

        return {
            ...rows[0],
            media
        };
    },

    async create(product) {
        const {
            category_id,
            name,
            slug,
            description,
            price,
            is_featured,
            is_sold_out,
            is_archived
        } = product;

        const [result] = await db.query(
            `INSERT INTO products
            (category_id, name, slug, description, price, is_featured, is_sold_out, is_archived)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                category_id || null,
                name,
                slug,
                description || null,
                price,
                is_featured ?? false,
                is_sold_out ?? false,
                is_archived ?? false
            ]
        );

        return this.getById(result.insertId);
    },

    async update(id, product) {
        const existing = await this.getById(id);
        if (!existing) return undefined;
        const next = { ...existing, ...product };

        await db.query(
            `UPDATE products
             SET category_id = ?,
                 name = ?,
                 slug = ?,
                 description = ?,
                 price = ?,
                 is_featured = ?,
                 is_sold_out = ?,
                 is_archived = ?
             WHERE id = ?`,
            [
                next.category_id || null,
                next.name,
                next.slug,
                next.description || null,
                next.price,
                next.is_featured,
                next.is_sold_out,
                next.is_archived,
                id
            ]
        );

        return this.getById(id);
    },

    async delete(id) {
        const [result] = await db.query(
            "DELETE FROM products WHERE id = ?",
            [id]
        );

        return result.affectedRows > 0;
    }
};

module.exports = Product;
