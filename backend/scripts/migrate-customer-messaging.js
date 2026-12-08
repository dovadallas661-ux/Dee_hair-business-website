const fs = require("node:fs");
const path = require("node:path");
const pool = require("../config/database");

async function migrate() {
    let connection;
    try {
        const sql = fs.readFileSync(path.join(__dirname, "..", "migrations", "001_customer_messaging.sql"), "utf8");
        const statements = sql.split(";").map((statement) => statement.trim()).filter(Boolean);
        connection = await pool.getConnection();
        for (const statement of statements) await connection.query(statement);
        console.log("Customer messaging tables are ready. Existing tables and records were not modified.");
    } catch (error) {
        console.error("Customer messaging migration failed:", error.message);
        process.exitCode = 1;
    } finally {
        if (connection) connection.release();
        await pool.end();
    }
}

migrate();
