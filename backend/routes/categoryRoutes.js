
const express = require("express");
const router = express.Router();

const categoryController = require("../controllers/categoryController");
const authenticate = require("../middleware/authMiddleware");

router.get("/", categoryController.getAll);
router.get("/:id", categoryController.getById);

router.post("/", authenticate, categoryController.create);
router.put("/:id", authenticate, categoryController.update);
router.delete("/:id", authenticate, categoryController.delete);

module.exports = router;
