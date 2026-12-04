const express = require("express");
const router = express.Router();

const productImageController = require("../controllers/productImageController");
const authenticate = require("../middleware/authMiddleware");

router.post(
    "/:productId",
    authenticate,
    productImageController.addMedia
);
router.delete("/:id", authenticate, productImageController.deleteMedia);

module.exports = router;
