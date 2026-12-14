const jwt = require("jsonwebtoken");
const Admin = require("../models/adminModel");
const AdminSession = require("../models/adminSessionModel");

async function authenticate(req, res, next) {
    try {
        const authHeader = req.headers.authorization;

        if (!authHeader || !authHeader.startsWith("Bearer ")) {
            return res.status(401).json({
                success: false,
                message: "Authentication required"
            });
        }

        const token = authHeader.split(" ")[1];

        if (!process.env.JWT_SECRET) {
            return res.status(500).json({ success: false, message: "Authentication is not configured." });
        }
        let decoded;
        try {
            decoded = jwt.verify(token, process.env.JWT_SECRET);
        } catch (_error) {
            return res.status(401).json({
                success: false,
                code: "SESSION_EXPIRED",
                message: "Your administrator session has expired. Please sign in again.",
            });
        }

        if (!["admin", "super_admin"].includes(decoded.role) || !Number.isInteger(Number(decoded.id))) {
            return res.status(403).json({ success: false, message: "Administrator access is required." });
        }
        if (typeof decoded.sid !== "string") {
            return res.status(401).json({
                success: false,
                code: "SESSION_EXPIRED",
                message: "Your administrator session has expired. Please sign in again.",
            });
        }
        const active = await AdminSession.isActive(
            decoded.sid,
            Number(decoded.id),
            req.headers["x-admin-activity"] === "true"
        );
        if (!active) {
            return res.status(401).json({
                success: false,
                code: "SESSION_EXPIRED",
                message: "Your administrator session has expired. Please sign in again.",
            });
        }
        const admin = await Admin.findById(Number(decoded.id));
        if (!admin || !["admin", "super_admin"].includes(admin.role)) {
            return res.status(403).json({ success: false, message: "This administrator account is no longer authorized." });
        }
        req.admin = { ...decoded, sessionId: decoded.sid, role: admin.role, name: admin.name, email: admin.email };
        return next();
    } catch (error) {
        console.error("Administrator authentication failed:", error.message);
        return res.status(500).json({ success: false, message: "Administrator authentication could not be verified." });
    }
}

module.exports = authenticate;