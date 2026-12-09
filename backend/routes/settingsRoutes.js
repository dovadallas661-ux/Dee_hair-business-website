const express = require("express");
const router = express.Router();
const authenticate = require("../middleware/authMiddleware");
const controller = require("../controllers/settingsController");

router.get("/public", controller.public);
router.get("/", authenticate, controller.admin);
router.put("/", authenticate, controller.update);

module.exports = router;
