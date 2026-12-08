const express = require("express");
const router = express.Router();
const authenticate = require("../middleware/authMiddleware");
const Review = require("../models/reviewModel");

const clean = (value) => typeof value === "string" ? value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim() : "";

router.get("/product/:productId", async (req, res) => {
    if (!/^\d+$/.test(req.params.productId)) return res.status(400).json({ success: false, message: "Invalid product ID." });
    try { return res.json({ success: true, data: await Review.listPublic(Number(req.params.productId)) }); }
    catch (_error) { return res.status(500).json({ success: false, message: "Reviews could not be loaded." }); }
});
router.post("/", async (req, res) => {
    const productId = Number(req.body?.product_id);
    const name = clean(req.body?.reviewer_name);
    const email = clean(req.body?.reviewer_email).toLowerCase();
    const rating = Number(req.body?.rating);
    const content = clean(req.body?.content);
    if (!Number.isInteger(productId) || productId < 1 || name.length < 1 || name.length > 150 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !Number.isInteger(rating) || rating < 1 || rating > 5 ||
        content.length < 3 || content.length > 3000) {
        return res.status(400).json({ success: false, message: "Enter a valid name, email, rating and review." });
    }
    try {
        const created = await Review.create({ productId, orderNumber: clean(req.body?.order_number).toUpperCase(), name, email, rating, content });
        return res.status(201).json({ success: true, data: created, message: "Review submitted for administrator approval." });
    } catch (_error) {
        return res.status(500).json({ success: false, message: "Review could not be submitted." });
    }
});
router.get("/admin", authenticate, async (_req, res) => {
    try { return res.json({ success: true, data: await Review.listAdmin() }); }
    catch (_error) { return res.status(500).json({ success: false, message: "Reviews could not be loaded." }); }
});
router.patch("/admin/:id/status", authenticate, async (req, res) => {
    const id = Number(req.params.id);
    const status = req.body?.status;
    if (!Number.isInteger(id) || id < 1 || !["pending","approved","rejected"].includes(status)) return res.status(400).json({ success: false, message: "Invalid review status." });
    await Review.setStatus(id, status);
    return res.json({ success: true, message: `Review ${status}.` });
});

module.exports = router;
