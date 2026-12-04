const pool = require("./config/database");

async function testConnection() {
    try {
        const connection = await pool.getConnection();

        console.log("Connected to Railway MySQL successfully!");

        connection.release();
    } catch (error) {
        console.error("Database connection failed:", error.message);
    } finally {
        await pool.end();
    }
}

testConnection();
