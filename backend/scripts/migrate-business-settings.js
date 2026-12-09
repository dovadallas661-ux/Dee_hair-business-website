const fs = require("node:fs");
const path = require("node:path");
const db = require("../config/database");

async function migrate() {
    const sql = fs.readFileSync(path.join(__dirname, "..", "migrations", "004_business_settings.sql"), "utf8");
    for (const statement of sql.split(";").map((item) => item.trim()).filter(Boolean)) {
        try {
            await db.execute(statement);
        } catch (error) {
            if (error.code !== "ER_DUP_FIELDNAME") throw error;
        }
    }
    console.log("Business settings migration completed.");
}

migrate().finally(() => db.end());
