const express = require("express");
const router = express.Router();
const authenticate = require("../middleware/authMiddleware");
const controller = require("../controllers/orderController");
const upload = require("../middleware/uploadMiddleware");

router.post("/", controller.create);
router.post("/delivery-quote", controller.deliveryQuote);
router.post("/track", controller.track);
router.post("/track/:orderNumber/evidence", upload.single("file"), controller.addEvidence);
router.get("/admin", authenticate, controller.list);
router.get("/admin/customers", authenticate, controller.customers);
router.get("/admin/reports", authenticate, controller.reports);
router.get("/admin/delivery-rates", authenticate, controller.deliveryRates);
router.put("/admin/delivery-rates", authenticate, controller.updateDeliveryRate);
router.get("/admin/:id", authenticate, controller.get);
router.patch("/admin/:id/payment", authenticate, controller.updatePayment);

module.exports = router;
