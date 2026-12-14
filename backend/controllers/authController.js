const bcrypt = require("bcryptjs");
const { randomUUID } = require("node:crypto");
const jwt = require("jsonwebtoken");

const Admin = require("../models/adminModel");
const AdminSession = require("../models/adminSessionModel");

const authController = {
    async register(req, res) {
        try {
            const { name, email, password } = req.body || {};

            if (typeof name !== "string" || !name.trim() || name.length > 150 ||
                typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
                typeof password !== "string" || password.length < 8) {
                return res.status(400).json({
                    success: false,
                    message: "Name, email and password are required"
                });
            }

            const normalizedEmail = email.trim().toLowerCase();
            const existingAdmin = await Admin.findByEmail(normalizedEmail);

            if (existingAdmin) {
                return res.status(409).json({
                    success: false,
                    message: "An admin with this email already exists"
                });
            }

            const passwordHash = await bcrypt.hash(password, 12);

            const admin = await Admin.create({
                name,
                email: normalizedEmail,
                passwordHash
            });

            res.status(201).json({
                success: true,
                message: "Admin created successfully",
                data: admin
            });
        } catch (error) {
            res.status(500).json({
                success: false,
                message: "Failed to create admin"
            });
        }
    },

    async login(req, res) {
        try {
            const { email, password } = req.body || {};

            if (typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
                typeof password !== "string" || !password) {
                return res.status(400).json({
                    success: false,
                    message: "Email and password are required"
                });
            }

            const admin = await Admin.findByEmail(email.trim().toLowerCase());

            if (!admin) {
                return res.status(401).json({
                    success: false,
                    message: "Invalid email or password"
                });
            }

            const passwordMatches = await bcrypt.compare(
                password,
                admin.password_hash
            );

            if (!passwordMatches) {
                return res.status(401).json({
                    success: false,
                    message: "Invalid email or password"
                });
            }

            if (!process.env.JWT_SECRET) {
                return res.status(500).json({ success: false, message: "Login failed" });
            }

            const sessionId = randomUUID();
            const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
            await AdminSession.create(sessionId, admin.id, expiresAt);
            const token = jwt.sign(
                {
                    id: admin.id,
                    role: admin.role,
                    sid: sessionId,
                },
                process.env.JWT_SECRET,
                {
                    expiresIn: "1d"
                }
            );

            res.status(200).json({
                success: true,
                message: "Login successful",
                token,
                data: {
                    id: admin.id,
                    name: admin.name,
                    email: admin.email,
                    role: admin.role
                }
            });
        } catch (error) {
            res.status(500).json({
                success: false,
                message: "Login failed"
            });
        }
    },

    async session(req, res) {
        return res.status(200).json({ success: true, data: req.admin });
    },

    async logout(req, res) {
        try {
            await AdminSession.revoke(req.admin.sessionId);
            return res.status(200).json({ success: true, message: "Session ended." });
        } catch (_error) {
            return res.status(500).json({ success: false, message: "The administrator session could not be revoked." });
        }
    },
};

module.exports = authController;
