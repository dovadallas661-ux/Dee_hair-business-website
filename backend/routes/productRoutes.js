
const express = require("express");
const router = express.Router();
const authenticate = require("../middleware/authMiddleware");

const productController = require("../controllers/productController");

router.get("/", productController.getAll);
router.get("/admin/all", authenticate, productController.getAllAdmin);
router.get("/:id", productController.getById);

router.post("/", authenticate, productController.create);
router.put("/:id", authenticate, productController.update);
router.delete("/:id", authenticate, productController.delete);

module.exports = router;
