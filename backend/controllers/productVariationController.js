const Product = require("../models/productModel");
const ProductVariation = require("../models/productVariationModel");

const validId = (value) => /^\d+$/.test(String(value)) && Number(value) > 0;
const validText = (value, max) => typeof value === "string" && value.trim().length > 0 && value.trim().length <= max;
const validPrice = (value) => (typeof value === "number" || (typeof value === "string" && value.trim() !== "")) && Number.isFinite(Number(value)) && Math.abs(Number(value)) <= 9999999999.99;

const productVariationController = {
    async getAll(req, res) {
        try {
            if (!validId(req.params.productId)) return res.status(400).json({ success: false, message: "Invalid product ID" });
            if (!await Product.getById(req.params.productId)) return res.status(404).json({ success: false, message: "Product not found" });
            const variations = await ProductVariation.getByProductId(req.params.productId);
            return res.status(200).json({ success: true, count: variations.length, data: variations });
        } catch (_error) {
            return res.status(500).json({ success: false, message: "Failed to retrieve product variations" });
        }
    },

    async create(req, res) {
        try {
            if (!validId(req.params.productId)) return res.status(400).json({ success: false, message: "Invalid product ID" });
            const body = req.body;
            if (!body || !validText(body.variation_name, 100) || !validText(body.variation_value, 150) ||
                (body.price_adjustment !== undefined && !validPrice(body.price_adjustment)) ||
                (body.is_available !== undefined && typeof body.is_available !== "boolean")) {
                return res.status(400).json({ success: false, message: "Valid variation name, value, price adjustment and availability are required" });
            }
            if (!await Product.getById(req.params.productId)) return res.status(404).json({ success: false, message: "Product not found" });
            const variation = await ProductVariation.create({
                product_id: Number(req.params.productId), variation_name: body.variation_name.trim(),
                variation_value: body.variation_value.trim(), price_adjustment: body.price_adjustment ?? 0,
                is_available: body.is_available ?? true
            });
            return res.status(201).json({ success: true, message: "Product variation created successfully", data: variation });
        } catch (_error) {
            return res.status(500).json({ success: false, message: "Failed to create product variation" });
        }
    },

    async update(req, res) {
        try {
            if (!validId(req.params.productId) || !validId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid product or variation ID" });
            const body = req.body;
            if (!body || !validText(body.variation_name, 100) || !validText(body.variation_value, 150) ||
                !validPrice(body.price_adjustment) || typeof body.is_available !== "boolean") {
                return res.status(400).json({ success: false, message: "Valid variation name, value, price adjustment and availability are required" });
            }
            const existing = await ProductVariation.getById(req.params.id);
            if (!existing || Number(existing.product_id) !== Number(req.params.productId)) return res.status(404).json({ success: false, message: "Product variation not found" });
            const variation = await ProductVariation.update(req.params.id, req.params.productId, {
                variation_name: body.variation_name.trim(), variation_value: body.variation_value.trim(),
                price_adjustment: body.price_adjustment, is_available: body.is_available
            });
            return res.status(200).json({ success: true, message: "Product variation updated successfully", data: variation });
        } catch (_error) {
            return res.status(500).json({ success: false, message: "Failed to update product variation" });
        }
    },

    async setAvailability(req, res) {
        try {
            if (!validId(req.params.productId) || !validId(req.params.id)) {
                return res.status(400).json({ success: false, message: "Invalid product or variation ID" });
            }
            if (!req.body || typeof req.body.is_available !== "boolean") {
                return res.status(400).json({ success: false, message: "is_available must be a boolean" });
            }
            const existing = await ProductVariation.getById(req.params.id);
            if (!existing || Number(existing.product_id) !== Number(req.params.productId)) {
                return res.status(404).json({ success: false, message: "Product variation not found" });
            }
            const variation = await ProductVariation.setAvailability(
                req.params.id,
                req.params.productId,
                req.body.is_available
            );
            return res.status(200).json({
                success: true,
                message: "Product variation availability updated successfully",
                data: variation
            });
        } catch (_error) {
            return res.status(500).json({ success: false, message: "Failed to update product variation availability" });
        }
    },

    async delete(req, res) {
        try {
            if (!validId(req.params.productId) || !validId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid product or variation ID" });
            const deleted = await ProductVariation.delete(req.params.id, req.params.productId);
            if (!deleted) return res.status(404).json({ success: false, message: "Product variation not found" });
            return res.status(200).json({ success: true, message: "Product variation deleted successfully" });
        } catch (_error) {
            return res.status(500).json({ success: false, message: "Failed to delete product variation" });
        }
    }
};

module.exports = productVariationController;
