
const multer = require("multer");

const storage = multer.memoryStorage();

const fileFilter = (_req, file, callback) => {
    const allowedTypes = {
        "image/jpeg": [".jpg", ".jpeg"],
        "image/png": [".png"],
        "image/webp": [".webp"],
        "video/mp4": [".mp4"],
        "video/webm": [".webm"]
    };
    const extensions = allowedTypes[file.mimetype];

    if (extensions && extensions.includes(require("node:path").extname(file.originalname).toLowerCase())) {
        callback(null, true);
    } else {
        callback(new Error("Unsupported file type"), false);
    }
};

const upload = multer({
    storage,
    fileFilter,
    limits: {
        fileSize: 50 * 1024 * 1024
    }
});

const christmasImageUpload = multer({
    storage,
    fileFilter: (_req, file, callback) => {
        const allowed = {
            "image/jpeg": [".jpg", ".jpeg"],
            "image/png": [".png"],
            "image/webp": [".webp"],
        };
        const extensions = allowed[file.mimetype];
        if (extensions && extensions.includes(require("node:path").extname(file.originalname).toLowerCase())) {
            return callback(null, true);
        }
        return callback(new Error("Unsupported file type"), false);
    },
    limits: { fileSize: 10 * 1024 * 1024 },
});

module.exports = upload;
module.exports.christmasImage = christmasImageUpload;
