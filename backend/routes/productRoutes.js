
const express = require("express");
const router = express.Router();

const productController = require("../controllers/productController");
const authenticate = require("../middleware/authMiddleware");

router.get("/", productController.getAll);
router.get("/:id", productController.getById);

router.post("/", authenticate, productController.create);
router.put("/:id", authenticate, productController.update);
router.delete("/:id", authenticate, productController.delete);

module.exports = router;
