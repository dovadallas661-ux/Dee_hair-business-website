
const cloudinary = require("../config/cloudinary");

function uploadToCloudinary(file, { folder = "hair-business/products", resourceType = "auto" } = {}) {
    return new Promise((resolve, reject) => {
        const uploadStream = cloudinary.uploader.upload_stream(
            {
                folder,
                resource_type: resourceType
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

function uploadChristmasImage(file) {
    return uploadToCloudinary(file, {
        folder: "hair-business/christmas",
        resourceType: "image",
    });
}

async function deleteFromCloudinary(publicId, resourceType) {
    if (typeof publicId !== "string" || !publicId.trim() || !["image", "video"].includes(resourceType)) {
        throw new Error("A valid Cloudinary public ID and resource type are required");
    }
    return cloudinary.uploader.destroy(publicId, { resource_type: resourceType });
}

module.exports = uploadToCloudinary;
module.exports.uploadChristmasImage = uploadChristmasImage;
module.exports.deleteFromCloudinary = deleteFromCloudinary;
