const express = require("express");
const router = express.Router();
const authenticate = require("../middleware/authMiddleware");
const controller = require("../controllers/messageController");

router.post("/conversations", controller.createConversation);
router.get("/conversations/:id", controller.getCustomerConversation);
router.post("/conversations/:id/messages", controller.addCustomerMessage);
router.post("/conversations/:id/ai", controller.generateAIReply);
router.get("/admin/conversations", authenticate, controller.listAdminConversations);
router.get("/admin/conversations/:id", authenticate, controller.getAdminConversation);
router.post("/admin/conversations/:id/messages", authenticate, controller.addAdminMessage);
router.patch("/admin/conversations/:id/mode", authenticate, controller.setAIMode);

module.exports = router;
