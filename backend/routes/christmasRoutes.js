const express = require("express");
const router = express.Router();
const authenticate = require("../middleware/authMiddleware");
const upload = require("../middleware/uploadMiddleware");
const controller = require("../controllers/christmasController");

router.get("/public", controller.public);
router.get("/", authenticate, controller.admin);
router.put("/", authenticate, controller.update);
router.post("/upload", authenticate, upload.christmasImage.single("file"), controller.upload);
router.delete("/", authenticate, controller.clear);

module.exports = router;
