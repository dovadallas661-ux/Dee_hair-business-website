
const fs = require("node:fs");
const path = require("node:path");
const pool = require("./config/database");

async function createTables() {
    let connection;

    try {
        const schemaPath = path.join(__dirname, "config", "schema.sql");
        const schema = fs.readFileSync(schemaPath, "utf8");

        const statements = schema
            .split(";")
            .map((statement) => statement.trim())
            .filter(Boolean);

        connection = await pool.getConnection();

        for (const statement of statements) {
            await connection.query(statement);
        }

        console.log("Database tables created successfully!");

        const [tables] = await connection.query("SHOW TABLES");

        console.log("Tables in your database:");
        tables.forEach((table) => {
            console.log(Object.values(table)[0]);
        });
    } catch (error) {
        console.error("Table creation failed:", error.message);
        process.exitCode = 1;
    } finally {
        if (connection) connection.release();
        await pool.end();
    }
}

createTables();
