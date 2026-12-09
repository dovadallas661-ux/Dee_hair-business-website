const Settings = require("../models/settingsModel");

const PUBLIC_CATEGORIES = new Set(["business", "social", "contact", "payment", "policies", "appearance", "delivery"]);
const MAX_STRING = 5000;

function cleanText(value) {
    return typeof value === "string"
        ? value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim()
        : "";
}

function validateEntry(entry) {
    if (!entry || typeof entry !== "object") return false;
    if (!/^[a-zA-Z][a-zA-Z0-9_.-]{1,99}$/.test(entry.key || "")) return false;
    if (!PUBLIC_CATEGORIES.has(entry.category) && entry.category !== "service") return false;
    if (typeof entry.value === "string" && entry.value.length > MAX_STRING) return false;
    if (entry.value && typeof entry.value === "object" && JSON.stringify(entry.value).length > MAX_STRING * 2) return false;
    const key = entry.key.toLowerCase();
    if (/(logo_url|^.*instagram$|^.*tiktok$|^.*facebook$|^.*pinterest$|^.*x$)/.test(key) && typeof entry.value === "string" && entry.value) {
        try {
            const url = new URL(entry.value);
            if (!["http:", "https:"].includes(url.protocol)) return false;
        } catch (_error) {
            return false;
        }
    }
    return true;
}

const settingsController = {
    async public(req, res) {
        try {
            const rows = await Settings.getAll();
            const settings = {};
            for (const row of rows) {
                if (!PUBLIC_CATEGORIES.has(row.category)) continue;
                if (!settings[row.category]) settings[row.category] = {};
                const field = String(row.key).startsWith(`${row.category}.`)
                    ? String(row.key).slice(row.category.length + 1)
                    : String(row.key);
                settings[row.category][field] = row.value;
            }
            return res.json({ success: true, data: settings });
        } catch (_error) {
            return res.status(500).json({ success: false, message: "Public website settings could not be loaded." });
        }
    },

    async admin(_req, res) {
        try {
            const rows = await Settings.getAll();
            const settings = {};
            for (const row of rows) {
                if (!settings[row.category]) settings[row.category] = {};
                const field = String(row.key).startsWith(`${row.category}.`)
                    ? String(row.key).slice(row.category.length + 1)
                    : String(row.key);
                settings[row.category][field] = row.value;
            }
            return res.json({ success: true, data: settings });
        } catch (_error) {
            return res.status(500).json({ success: false, message: "Business settings could not be loaded." });
        }
    },

    async update(req, res) {
        const body = req.body || {};
        if (!body.categories || typeof body.categories !== "object" || Array.isArray(body.categories)) {
            return res.status(400).json({ success: false, message: "No settings categories were provided." });
        }
        const entries = [];
        for (const [category, value] of Object.entries(body.categories)) {
            if (!PUBLIC_CATEGORIES.has(category) && category !== "service") {
                return res.status(400).json({ success: false, message: "A settings category is not supported." });
            }
            if (!value || typeof value !== "object" || Array.isArray(value)) {
                return res.status(400).json({ success: false, message: `The ${category} settings must be an object.` });
            }
            for (const [key, raw] of Object.entries(value)) {
                const entry = { key: `${category}.${key}`, category, value: typeof raw === "string" ? cleanText(raw) : raw };
                if (!validateEntry(entry)) return res.status(400).json({ success: false, message: "Invalid settings value." });
                entries.push(entry);
            }
        }
        if (!entries.length) return res.status(400).json({ success: false, message: "No settings values were provided." });
        try {
            await Settings.updateMany(entries);
            return res.json({ success: true, message: "Business settings saved." });
        } catch (_error) {
            return res.status(500).json({ success: false, message: "Business settings could not be saved." });
        }
    },
};

module.exports = settingsController;
