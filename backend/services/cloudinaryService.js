
const cloudinary = require("../config/cloudinary");

function uploadToCloudinary(file) {
    return new Promise((resolve, reject) => {
        const uploadStream = cloudinary.uploader.upload_stream(
            {
                folder: "hair-business/products",
                resource_type: "auto"
            },
            (error, result) => {
                if (error) {
                    return reject(error);
                }

                resolve({
                    url: result.secure_url,
                    public_id: result.public_id,
                    resource_type: result.resource_type
                });
            }
        );

        uploadStream.end(file.buffer);
    });
}

async function deleteFromCloudinary(publicId, resourceType) {
    if (typeof publicId !== "string" || !publicId.trim() || !["image", "video"].includes(resourceType)) {
        throw new Error("A valid Cloudinary public ID and resource type are required");
    }
    return cloudinary.uploader.destroy(publicId, { resource_type: resourceType });
}

module.exports = uploadToCloudinary;
module.exports.deleteFromCloudinary = deleteFromCloudinary;
