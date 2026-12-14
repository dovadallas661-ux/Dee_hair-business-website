const express = require("express");
const router = express.Router();

const productImageController = require("../controllers/productImageController");
const authenticate = require("../middleware/authMiddleware");

router.post(
    "/:productId",
    authenticate,
    productImageController.addMedia
);
router.patch("/:productId/order", authenticate, productImageController.reorder);
router.put("/:id", authenticate, productImageController.updateMedia);
router.delete("/:id", authenticate, productImageController.deleteMedia);

module.exports = router;
