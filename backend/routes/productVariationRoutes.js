const express = require("express");
const router = express.Router();
const controller = require("../controllers/productVariationController");
const authenticate = require("../middleware/authMiddleware");

router.get("/:productId", controller.getAll);
router.post("/:productId", authenticate, controller.create);
router.put("/:productId/:id", authenticate, controller.update);
router.patch("/:productId/:id/availability", authenticate, controller.setAvailability);
router.delete("/:productId/:id", authenticate, controller.delete);

module.exports = router;
