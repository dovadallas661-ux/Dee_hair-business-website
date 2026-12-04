
const bcrypt = require("bcryptjs");
const Admin = require("./models/adminModel");
const db = require("./config/database");

async function createFirstAdmin() {
    try {
        const name = process.env.ADMIN_NAME?.trim();
        const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
        const password = process.env.ADMIN_PASSWORD;

        if (!name || !email || !password) {
            throw new Error("Admin name, email and password are required.");
        }

        if (password.length < 8) {
            throw new Error("Admin password must be at least 8 characters.");
        }

        const existingAdmin = await Admin.findByEmail(email);

        if (existingAdmin) {
            throw new Error("An admin with this email already exists.");
        }

        const passwordHash = await bcrypt.hash(password, 8);

        const admin = await Admin.create({
            name,
            email,
            passwordHash,
            role: "super_admin"
        });

        console.log("First administrator created successfully!");
        console.log("Admin ID:", admin.id);
        console.log("Admin email:", admin.email);
        console.log("Admin role:", admin.role);

    } catch (error) {
        console.error("Admin setup failed:", error.message);
        process.exitCode = 1;
    } finally {
        await db.end();
    }
}

createFirstAdmin();
