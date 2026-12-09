const db = require("../config/database");

const Admin = {
    async findById(id) {
        const [rows] = await db.query(
            "SELECT id, name, email, role FROM admins WHERE id = ?",
            [id]
        );
        return rows[0];
    },
    async findByEmail(email) {
        const [rows] = await db.query(
            `SELECT id, name, email, password_hash, role
             FROM admins
             WHERE email = ?`,
            [email]
        );

        return rows[0];
    },

    async create({ name, email, passwordHash, role = "admin" }) {
        const [result] = await db.query(
            `INSERT INTO admins
            (name, email, password_hash, role)
            VALUES (?, ?, ?, ?)`,
            [name, email, passwordHash, role]
        );

        const [rows] = await db.query(
            `SELECT id, name, email, role
             FROM admins
             WHERE id = ?`,
            [result.insertId]
        );

        return rows[0];
    }
};

module.exports = Admin;