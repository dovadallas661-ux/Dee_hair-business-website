const Product = require("../models/productModel");
const ProductImage = require("../models/productImageModel");
const cloudinaryService = require("../services/cloudinaryService");

const validId = (value) => /^\d+$/.test(String(value)) && Number(value) > 0;

function cloudinaryAssetMatches(url, publicId, mediaType) {
    try {
        const parsed = new URL(url);
        if (parsed.hostname !== "res.cloudinary.com") return false;
        const marker = `/${mediaType}/upload/`;
        const markerIndex = parsed.pathname.indexOf(marker);
        if (markerIndex < 0) return false;
        let assetPath = parsed.pathname.slice(markerIndex + marker.length);
        assetPath = assetPath.replace(/^v\d+\//, "");
        try { assetPath = decodeURIComponent(assetPath); } catch (_error) { return false; }
        const lastSlash = assetPath.lastIndexOf("/");
        const lastSegment = assetPath.slice(lastSlash + 1);
        const extensionIndex = lastSegment.lastIndexOf(".");
        if (extensionIndex > 0) assetPath = assetPath.slice(0, assetPath.length - (lastSegment.length - extensionIndex));
        return assetPath === publicId;
    } catch (_error) {
        return false;
    }
}

const productImageController = {
    async addMedia(req, res) {
        try {
            const productId = Number(req.params.productId);
            const body = req.body;
            if (!body || typeof body !== "object" || Array.isArray(body)) {
                return res.status(400).json({
                    success: false,
                    message: "A JSON request body is required"
                });
            }
            const {
                media_type,
                media_url,
                cloudinary_public_id,
                alt_text,
                sort_order
            } = req.body;

            if (!validId(req.params.productId)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid product ID"
                });
            }

            if (typeof media_url !== "string" || !/^https:\/\//i.test(media_url) || media_url.length > 1000) {
                return res.status(400).json({
                    success: false,
                    message: "A valid media URL is required"
                });
            }

            if (media_type && !["image", "video"].includes(media_type)) {
                return res.status(400).json({
                    success: false,
                    message: "Media type must be image or video"
                });
            }

            if (cloudinary_public_id !== undefined &&
                (typeof cloudinary_public_id !== "string" || !cloudinary_public_id.trim() || cloudinary_public_id.length > 255)) {
                return res.status(400).json({ success: false, message: "Invalid Cloudinary public ID" });
            }
            if (cloudinary_public_id && !cloudinaryAssetMatches(media_url, cloudinary_public_id, media_type || "image")) {
                return res.status(400).json({ success: false, message: "Media URL, type and Cloudinary public ID must identify the same asset" });
            }
            if (alt_text !== undefined && (typeof alt_text !== "string" || alt_text.length > 255)) {
                return res.status(400).json({ success: false, message: "Alt text must be 255 characters or fewer" });
            }
            if (sort_order !== undefined && (!(typeof sort_order === "number" || (typeof sort_order === "string" && sort_order.trim() !== "")) || !Number.isInteger(Number(sort_order)) || Number(sort_order) < 0 || Number(sort_order) > 2147483647)) {
                return res.status(400).json({ success: false, message: "Sort order must be a non-negative integer" });
            }

            const product = await Product.getById(productId);

            if (!product) {
                return res.status(404).json({
                    success: false,
                    message: "Product not found"
                });
            }

            const media = await ProductImage.create({
                product_id: productId,
                media_type: media_type || "image",
                media_url,
                cloudinary_public_id,
                alt_text,
                sort_order: sort_order ?? 0
            });

            return res.status(201).json({
                success: true,
                message: "Product media added successfully",
                data: media
            });

        } catch (error) {
            console.error("Add product media failed:", error.message);

            return res.status(500).json({
                success: false,
                message: "Failed to add product media"
            });
        }
    }
    ,

    async updateMedia(req, res) {
        try {
            if (!validId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid media ID" });
            const body = req.body;
            if (!body || typeof body !== "object" || Array.isArray(body)) {
                return res.status(400).json({ success: false, message: "A JSON request body is required" });
            }
            const existing = await ProductImage.getById(req.params.id);
            if (!existing) return res.status(404).json({ success: false, message: "Product media not found" });
            const altText = body.alt_text === undefined ? existing.alt_text : body.alt_text;
            const sortOrder = body.sort_order === undefined ? existing.sort_order : body.sort_order;
            if ((altText !== null && (typeof altText !== "string" || altText.length > 255)) ||
                !Number.isInteger(Number(sortOrder)) || Number(sortOrder) < 0 || Number(sortOrder) > 2147483647) {
                return res.status(400).json({ success: false, message: "Enter valid media text and a non-negative display order." });
            }
            const updated = await ProductImage.updateMetadata(req.params.id, {
                alt_text: typeof altText === "string" && altText.trim() ? altText.trim() : null,
                sort_order: Number(sortOrder),
            });
            return res.json({ success: true, message: "Product media updated successfully", data: updated });
        } catch (error) {
            console.error("Update product media failed:", error.message);
            return res.status(500).json({ success: false, message: "Product media could not be updated." });
        }
    },

    async reorder(req, res) {
        if (!validId(req.params.productId)) return res.status(400).json({ success: false, message: "Invalid product ID" });
        const mediaIds = req.body?.media_ids;
        if (!Array.isArray(mediaIds) || mediaIds.some((id) => !validId(id)) ||
            new Set(mediaIds.map(Number)).size !== mediaIds.length) {
            return res.status(400).json({ success: false, message: "A unique ordered list of media IDs is required." });
        }
        try {
            const product = await Product.getById(Number(req.params.productId));
            if (!product) return res.status(404).json({ success: false, message: "Product not found." });
            await ProductImage.reorderForProduct(Number(req.params.productId), mediaIds.map(Number));
            return res.json({ success: true, message: "Product media order updated." });
        } catch (error) {
            if (error.code === "MEDIA_ORDER_MISMATCH") return res.status(400).json({ success: false, message: "The media list does not match this product." });
            console.error("Reorder product media failed:", error.message);
            return res.status(500).json({ success: false, message: "Product media order could not be updated." });
        }
    },

    async deleteMedia(req, res) {
        try {
            if (!validId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid media ID" });
            const media = await ProductImage.getById(req.params.id);
            if (!media) return res.status(404).json({ success: false, message: "Product media not found" });
            if (Number(media.id) !== Number(req.params.id) || !validId(media.product_id) || !await Product.getById(media.product_id)) {
                return res.status(409).json({ success: false, message: "Media product association could not be verified; asset was not deleted" });
            }
            if (media.cloudinary_public_id && !["image", "video"].includes(media.media_type)) {
                return res.status(400).json({ success: false, message: "Stored media type is invalid; asset was not deleted" });
            }
            const deleted = await ProductImage.delete(req.params.id);
            if (!deleted) return res.status(404).json({ success: false, message: "Product media not found" });

            if (media.cloudinary_public_id && await ProductImage.countByCloudinaryPublicId(media.cloudinary_public_id) === 0) {
                try {
                    await cloudinaryService.deleteFromCloudinary(media.cloudinary_public_id, media.media_type);
                } catch (_error) {
                    return res.status(502).json({ success: false, message: "Product media record deleted, but Cloudinary cleanup failed" });
                }
            }
            return res.status(200).json({ success: true, message: "Product media deleted successfully" });
        } catch (_error) {
            return res.status(500).json({ success: false, message: "Failed to delete product media" });
        }
    }
};

module.exports = productImageController;
