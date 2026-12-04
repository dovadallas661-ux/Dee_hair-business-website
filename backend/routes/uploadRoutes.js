
const express = require("express");
const router = express.Router();

const upload = require("../middleware/uploadMiddleware");
const authenticate = require("../middleware/authMiddleware");
const uploadController = require("../controllers/uploadController");

router.post(
    "/",
    authenticate,
    upload.single("file"),
    uploadController.uploadMedia
);

module.exports = router;
