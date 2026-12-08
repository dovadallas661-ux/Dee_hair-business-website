const fs = require("node:fs");
const path = require("node:path");
const pool = require("../config/database");

async function migrate() {
    let connection;
    try {
        connection = await pool.getConnection();
        const sql = fs.readFileSync(path.join(__dirname, "..", "migrations", "003_completion_features.sql"), "utf8");
        for (const statement of sql.split(";").map((item) => item.trim()).filter(Boolean)) {
            try {
                await connection.query(statement);
            } catch (error) {
                if (["ER_DUP_FIELDNAME", "ER_DUP_KEYNAME"].includes(error.code)) continue;
                throw error;
            }
        }
        console.log("Completion feature tables and order status support are ready.");
    } catch (error) {
        console.error("Completion migration failed:", error.message);
        process.exitCode = 1;
    } finally {
        if (connection) connection.release();
        await pool.end();
    }
}

migrate();
