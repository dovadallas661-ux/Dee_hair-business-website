const pool = require("../config/database");

const EMPTY_ZONES = {
    zone1: Array(10).fill(null),
    zone2: Array(10).fill(null),
    zone3: Array(10).fill(null),
};

function emptyZones() {
    return Object.fromEntries(Object.entries(EMPTY_ZONES).map(([zone, images]) => [zone, [...images]]));
}

function decodeZones(value) {
    if (typeof value === "string") {
        try { return JSON.parse(value); } catch { return emptyZones(); }
    }
    return value || emptyZones();
}

const Christmas = {
    async get() {
        const [rows] = await pool.execute(
            "SELECT is_enabled, announcement, zones, updated_at FROM christmas_configuration WHERE id = 1"
        );
        if (!rows[0]) return { is_enabled: false, announcement: "", zones: emptyZones() };
        return {
            is_enabled: Number(rows[0].is_enabled) === 1,
            announcement: rows[0].announcement || "",
            zones: decodeZones(rows[0].zones),
            updated_at: rows[0].updated_at,
        };
    },

    async save(configuration) {
        await pool.execute(
            `INSERT INTO christmas_configuration (id, is_enabled, announcement, zones)
             VALUES (1, ?, ?, CAST(? AS JSON))
             ON DUPLICATE KEY UPDATE is_enabled = VALUES(is_enabled),
             announcement = VALUES(announcement), zones = VALUES(zones)`,
            [configuration.is_enabled ? 1 : 0, configuration.announcement, JSON.stringify(configuration.zones)]
        );
        return this.get();
    },

    async clear() {
        await pool.execute("DELETE FROM christmas_configuration WHERE id = 1");
    },

    async registerUpload(publicId, url) {
        await pool.execute(
            "INSERT INTO christmas_uploads (public_id, media_url) VALUES (?, ?) ON DUPLICATE KEY UPDATE media_url = VALUES(media_url)",
            [publicId, url]
        );
    },

    async attachUpload(publicId, url, zone, slot) {
        const connection = await pool.getConnection();
        try {
            await connection.beginTransaction();
            await connection.execute(
                `INSERT IGNORE INTO christmas_configuration (id, is_enabled, announcement, zones)
                 VALUES (1, FALSE, '', CAST(? AS JSON))`,
                [JSON.stringify(emptyZones())]
            );
            const [rows] = await connection.execute(
                "SELECT zones FROM christmas_configuration WHERE id = 1 FOR UPDATE"
            );
            const zones = decodeZones(rows[0]?.zones);
            if (!Array.isArray(zones[zone]) || zones[zone].length !== 10) {
                throw new Error("Stored Christmas zones are invalid.");
            }
            zones[zone][slot] = { url, public_id: publicId };
            await connection.execute(
                "UPDATE christmas_configuration SET zones = CAST(? AS JSON) WHERE id = 1",
                [JSON.stringify(zones)]
            );
            await connection.execute(
                "INSERT INTO christmas_uploads (public_id, media_url) VALUES (?, ?) ON DUPLICATE KEY UPDATE media_url = VALUES(media_url)",
                [publicId, url]
            );
            await connection.commit();
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }
        return this.get();
    },

    async isRegisteredUpload(publicId) {
        const [rows] = await pool.execute(
            "SELECT public_id FROM christmas_uploads WHERE public_id = ? LIMIT 1",
            [publicId]
        );
        return rows.length > 0;
    },

    async listUploads() {
        const [rows] = await pool.execute("SELECT public_id, media_url FROM christmas_uploads ORDER BY created_at");
        return rows;
    },

    async forgetUpload(publicId) {
        await pool.execute("DELETE FROM christmas_uploads WHERE public_id = ?", [publicId]);
    },

    async isUsedElsewhere(publicId) {
        const [rows] = await pool.execute(
            `SELECT
                EXISTS(SELECT 1 FROM product_images WHERE cloudinary_public_id = ? OR media_url LIKE ?) OR
                EXISTS(SELECT 1 FROM categories WHERE image_url LIKE ?) OR
                EXISTS(SELECT 1 FROM order_payment_evidence WHERE evidence_url LIKE ?) OR
                EXISTS(SELECT 1 FROM business_settings WHERE CAST(setting_value AS CHAR) LIKE ?) AS is_used`,
            [publicId, `%${publicId}%`, `%${publicId}%`, `%${publicId}%`, `%${publicId}%`]
        );
        return Boolean(rows[0]?.is_used);
    },
};

module.exports = Christmas;
