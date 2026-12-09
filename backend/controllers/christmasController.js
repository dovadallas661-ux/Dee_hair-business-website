const Christmas = require("../models/christmasModel");
const cloudinaryService = require("../services/cloudinaryService");

const ZONE_NAMES = ["zone1", "zone2", "zone3"];
const IMAGE_SLOTS = 10;

function emptyZones() {
    return Object.fromEntries(ZONE_NAMES.map((zone) => [zone, Array(IMAGE_SLOTS).fill(null)]));
}

function validImage(image) {
    if (image === null) return true;
    if (!image || typeof image !== "object" || Array.isArray(image)) return false;
    if (typeof image.url !== "string" || image.url.length > 2000) return false;
    let url;
    try {
        url = new URL(image.url);
        if (url.protocol !== "https:") return false;
        if (url.username || url.password) return false;
    } catch (_error) {
        return false;
    }
    if (image.public_id !== undefined && image.public_id !== null) {
        if (typeof image.public_id !== "string" ||
            !/^hair-business\/(?:christmas|products)\/[A-Za-z0-9_-]+$/.test(image.public_id) ||
            url.hostname !== "res.cloudinary.com") return false;
        try {
            if (!decodeURIComponent(url.pathname).includes(image.public_id)) return false;
        } catch (_error) {
            return false;
        }
    }
    return true;
}

function validateConfiguration(body, previous) {
    if (!body || typeof body !== "object" || Array.isArray(body)) return null;
    if (typeof body.is_enabled !== "boolean") return null;
    if (body.announcement !== undefined && (typeof body.announcement !== "string" || body.announcement.length > 240)) return null;
    if (!body.zones || typeof body.zones !== "object" || Array.isArray(body.zones)) return null;
    if (ZONE_NAMES.some((zone) => !Array.isArray(body.zones[zone]) || body.zones[zone].length !== IMAGE_SLOTS)) return null;
    if (Object.keys(body.zones).some((zone) => !ZONE_NAMES.includes(zone))) return null;
    if (ZONE_NAMES.some((zone) => body.zones[zone].some((image) => !validImage(image)))) return null;
    return {
        is_enabled: body.is_enabled,
        announcement: body.announcement || previous?.announcement || "",
        zones: Object.fromEntries(ZONE_NAMES.map((zone) => [zone, body.zones[zone]])),
    };
}

function cloudinaryIds(configuration) {
    return ZONE_NAMES.flatMap((zone) => configuration?.zones?.[zone] || [])
        .filter((image) => image?.public_id)
        .map((image) => image.public_id);
}

async function removeUnusedAssets(oldConfiguration, newConfiguration) {
    const uploads = await Christmas.listUploads();
    const oldIds = new Set([...cloudinaryIds(oldConfiguration), ...uploads.map((image) => image.public_id)]);
    const newIds = new Set(cloudinaryIds(newConfiguration));
    const cleanupErrors = [];
    for (const publicId of oldIds) {
        if (newIds.has(publicId)) continue;
        try {
            if (!await Christmas.isUsedElsewhere(publicId)) {
            const result = await cloudinaryService.deleteFromCloudinary(publicId, "image");
                if (result.result !== "ok" && result.result !== "not found") {
                    cleanupErrors.push(publicId);
                    continue;
                }
            }
            await Christmas.forgetUpload(publicId);
        } catch (_error) {
            cleanupErrors.push(publicId);
        }
    }
    return cleanupErrors;
}

const christmasController = {
    async public(_req, res) {
        try {
            const config = await Christmas.get();
            return res.json({
                success: true,
                data: config.is_enabled
                    ? { is_enabled: true, announcement: config.announcement, zones: config.zones }
                    : { is_enabled: false, announcement: "", zones: emptyZones() },
            });
        } catch (_error) {
            return res.status(500).json({ success: false, message: "Christmas settings could not be loaded." });
        }
    },

    async admin(_req, res) {
        try {
            return res.json({ success: true, data: await Christmas.get() });
        } catch (error) {
            console.error("Load Christmas settings failed:", error.message);
            return res.status(500).json({ success: false, message: "Christmas settings could not be loaded." });
        }
    },

    async update(req, res) {
        try {
            const previous = await Christmas.get();
            const configuration = validateConfiguration(req.body, previous);
            if (!configuration) return res.status(400).json({ success: false, message: "Provide three zones with exactly ten valid image slots each." });
            const uploadedIds = cloudinaryIds(configuration);
            for (const publicId of uploadedIds) {
                if (!await Christmas.isRegisteredUpload(publicId)) {
                    return res.status(400).json({ success: false, message: "Christmas uploads must be added using the authorized image uploader." });
                }
            }
            const saved = await Christmas.save(configuration);
            const cleanupErrors = await removeUnusedAssets(previous, saved);
            return res.json({
                success: true,
                message: cleanupErrors.length
                    ? "Christmas settings saved, but some replaced Cloudinary assets could not be removed."
                    : "Christmas settings saved.",
                cleanup_pending: cleanupErrors.length > 0,
                data: saved,
            });
        } catch (_error) {
            return res.status(500).json({ success: false, message: "Christmas settings could not be saved." });
        }
    },

    async upload(req, res) {
        const zone = req.body?.zone;
        const slot = Number(req.body?.slot);
        if (!ZONE_NAMES.includes(zone) || !Number.isInteger(slot) || slot < 0 || slot >= IMAGE_SLOTS) {
            return res.status(400).json({ success: false, message: "Choose a valid Christmas zone and image slot." });
        }
        if (!req.file || !["image/jpeg", "image/png", "image/webp"].includes(req.file.mimetype) ||
            !Buffer.isBuffer(req.file.buffer) || req.file.size > 10 * 1024 * 1024) {
            return res.status(400).json({ success: false, message: "Choose a supported image file." });
        }
        let uploaded;
        let attached = false;
        try {
            const previous = await Christmas.get();
            uploaded = await cloudinaryService.uploadChristmasImage(req.file);
            if (uploaded.resource_type !== "image" || !validImage({ url: uploaded.url, public_id: uploaded.public_id })) {
                throw new Error("The image service returned an invalid image.");
            }
            const saved = await Christmas.attachUpload(uploaded.public_id, uploaded.url, zone, slot);
            attached = true;
            let cleanupPending = false;
            try {
                cleanupPending = (await removeUnusedAssets(previous, saved)).length > 0;
            } catch (_cleanupError) {
                cleanupPending = true;
            }
            return res.status(201).json({
                success: true,
                message: cleanupPending
                    ? "Image uploaded to Cloudinary and saved in its slot; cleanup of the replaced image is pending."
                    : "Image uploaded to Cloudinary and saved in its slot.",
                cleanup_pending: cleanupPending,
                data: { url: uploaded.url, public_id: uploaded.public_id },
            });
        } catch (_error) {
            if (uploaded?.public_id && !attached) {
                try {
                    if (!await Christmas.isUsedElsewhere(uploaded.public_id)) {
                        await cloudinaryService.deleteFromCloudinary(uploaded.public_id, "image");
                    }
                } catch (_cleanupError) {
                    return res.status(502).json({ success: false, message: "Image upload failed and cleanup of the temporary image also failed." });
                }
            }
            return res.status(502).json({ success: false, message: "Christmas image upload failed." });
        }
    },

    async clear(_req, res) {
        try {
            const previous = await Christmas.get();
            await Christmas.clear();
            const cleanupErrors = await removeUnusedAssets(previous, null);
            return res.json({
                success: true,
                cleanup_pending: cleanupErrors.length > 0,
                message: cleanupErrors.length
                    ? "Christmas configuration was cleared, but some unused seasonal uploads could not be deleted."
                    : "Christmas configuration and unused seasonal uploads were removed.",
                data: { is_enabled: false, zones: emptyZones() },
            });
        } catch (_error) {
            return res.status(500).json({ success: false, message: "Christmas content could not be cleared." });
        }
    },
};

module.exports = christmasController;
