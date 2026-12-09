const fs = require("node:fs");
const path = require("node:path");
const db = require("../config/database");

async function migrate() {
    const sql = fs.readFileSync(path.join(__dirname, "..", "migrations", "005_christmas_mode.sql"), "utf8");
    for (const statement of sql.split(";").map((item) => item.trim()).filter(Boolean)) {
        await db.execute(statement);
    }
    console.log("Christmas mode migration completed.");
}

migrate().finally(() => db.end());
