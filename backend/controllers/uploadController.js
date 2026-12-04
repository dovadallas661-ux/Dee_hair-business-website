
const uploadToCloudinary = require("../services/cloudinaryService");

const uploadController = {
    async uploadMedia(req, res) {
        try {
            if (!req.file) {
                return res.status(400).json({
                    success: false,
                    message: "Please select a file to upload"
                });
            }

            const result = await uploadToCloudinary(req.file);

            return res.status(200).json({
                success: true,
                message: "File uploaded successfully",
                data: result
            });

        } catch (error) {
            console.error("Media upload failed:", error.message);

            return res.status(500).json({
                success: false,
                message: "File upload failed"
            });
        }
    }
};

module.exports = uploadController;
