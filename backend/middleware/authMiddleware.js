const jwt = require("jsonwebtoken");
const Admin = require("../models/adminModel");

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

        const decoded = jwt.verify(
            token,
            process.env.JWT_SECRET
        );

        if (!["admin", "super_admin"].includes(decoded.role) || !Number.isInteger(Number(decoded.id))) {
            return res.status(403).json({ success: false, message: "Administrator access is required." });
        }
        const admin = await Admin.findById(Number(decoded.id));
        if (!admin || !["admin", "super_admin"].includes(admin.role)) {
            return res.status(403).json({ success: false, message: "This administrator account is no longer authorized." });
        }
        req.admin = { ...decoded, role: admin.role, name: admin.name, email: admin.email };
        return next();
    } catch (error) {
        return res.status(401).json({
            success: false,
            message: "Invalid or expired authentication token"
        });
    }
}

module.exports = authenticate;