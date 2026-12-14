const fs = require("node:fs");
const path = require("node:path");
const pool = require("../config/database");

async function migrate() {
    let connection;
    try {
        connection = await pool.getConnection();
        const sql = fs.readFileSync(path.join(__dirname, "..", "migrations", "006_admin_sessions.sql"), "utf8");
        for (const statement of sql.split(";").map((item) => item.trim()).filter(Boolean)) {
            await connection.query(statement);
        }
        console.log("Admin session storage is ready.");
    } catch (error) {
        console.error("Admin session migration failed:", error.message);
        process.exitCode = 1;
    } finally {
        if (connection) connection.release();
        await pool.end();
    }
}

migrate();
