const express = require("express");
const router = express.Router();
const authenticate = require("../middleware/authMiddleware");
const notificationModel = require("../models/notificationModel");

router.get("/", authenticate, async (_req, res) => {
    try {
        const items = await notificationModel.list();
        return res.json({ success: true, data: items, unread_count: items.filter((item) => item.unread === 1).length });
    } catch (_error) {
        return res.status(500).json({ success: false, message: "Notifications could not be loaded." });
    }
});
router.patch("/:id/read", authenticate, async (req, res) => {
    await notificationModel.markRead(req.params.id);
    return res.json({ success: true, message: "Notification marked as read." });
});
router.post("/read-all", authenticate, async (_req, res) => {
    await notificationModel.markAllRead();
    return res.json({ success: true, message: "Notifications marked as read." });
});

module.exports = router;
