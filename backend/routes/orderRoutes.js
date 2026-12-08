const express = require("express");
const router = express.Router();
const authenticate = require("../middleware/authMiddleware");
const controller = require("../controllers/orderController");

router.post("/", controller.create);
router.get("/admin", authenticate, controller.list);
router.get("/admin/:id", authenticate, controller.get);
router.patch("/admin/:id/payment", authenticate, controller.updatePayment);

module.exports = router;
