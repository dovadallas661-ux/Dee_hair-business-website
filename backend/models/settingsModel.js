const pool = require("../config/database");

const Settings = {
    async getAll() {
        const [rows] = await pool.execute(
            "SELECT setting_key, setting_value, category, updated_at FROM business_settings ORDER BY category, setting_key"
        );
        return rows.map((row) => ({
            key: row.setting_key,
            value: typeof row.setting_value === "string" ? JSON.parse(row.setting_value) : row.setting_value,
            category: row.category,
            updated_at: row.updated_at,
        }));
    },

    async updateMany(entries) {
        const connection = await pool.getConnection();
        try {
            await connection.beginTransaction();
            for (const entry of entries) {
                await connection.execute(
                    `INSERT INTO business_settings (setting_key, setting_value, category)
                     VALUES (?, CAST(? AS JSON), ?)
                     ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value), category = VALUES(category)`,
                    [entry.key, JSON.stringify(entry.value), entry.category]
                );
            }
            await connection.commit();
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }
    },
};

module.exports = Settings;
