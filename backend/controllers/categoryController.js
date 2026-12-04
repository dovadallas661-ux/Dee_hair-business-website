
const Category = require("../models/categoryModel");
const validId = (value) => /^\d+$/.test(String(value)) && Number(value) > 0;
const validCategory = (body) => body && typeof body === "object" && !Array.isArray(body) &&
    typeof body.name === "string" && body.name.trim().length > 0 && body.name.length <= 150 &&
    typeof body.slug === "string" && body.slug.trim().length > 0 && body.slug.length <= 180 &&
    (body.description === undefined || body.description === null || typeof body.description === "string") &&
    (body.image_url === undefined || body.image_url === null || (typeof body.image_url === "string" && body.image_url.length <= 1000)) &&
    (body.sort_order === undefined || ((typeof body.sort_order === "number" || (typeof body.sort_order === "string" && body.sort_order.trim() !== "")) && Number.isInteger(Number(body.sort_order)) && Number(body.sort_order) >= 0 && Number(body.sort_order) <= 2147483647)) &&
    (body.is_active === undefined || typeof body.is_active === "boolean");

const categoryController = {
    async getAll(_req, res) {
        try {
            const categories = await Category.getAll();

            res.status(200).json({
                success: true,
                count: categories.length,
                data: categories
            });
        } catch (error) {
            res.status(500).json({
                success: false,
                message: "Failed to retrieve categories"
            });
        }
    },

    async getById(req, res) {
        try {
            if (!validId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid category ID" });
            const category = await Category.getById(req.params.id);

            if (!category) {
                return res.status(404).json({
                    success: false,
                    message: "Category not found"
                });
            }

            res.status(200).json({
                success: true,
                data: category
            });
        } catch (error) {
            res.status(500).json({
                success: false,
                message: "Failed to retrieve category"
            });
        }
    },

    async create(req, res) {
        try {
            if (!validCategory(req.body)) {
                return res.status(400).json({
                    success: false,
                    message: "Valid category name, slug and optional fields are required"
                });
            }

            const category = await Category.create({ ...req.body, name: req.body.name.trim(), slug: req.body.slug.trim() });

            res.status(201).json({
                success: true,
                message: "Category created successfully",
                data: category
            });
        } catch (error) {
            res.status(500).json({
                success: false,
                message: "Failed to create category"
            });
        }
    },

    async update(req, res) {
        try {
            if (!validId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid category ID" });
            const existingCategory = await Category.getById(req.params.id);

            if (!existingCategory) {
                return res.status(404).json({
                    success: false,
                    message: "Category not found"
                });
            }

            if (!validCategory(req.body)) {
                return res.status(400).json({
                    success: false,
                    message: "Valid category name, slug and optional fields are required"
                });
            }

            const category = await Category.update(req.params.id, { ...req.body, name: req.body.name.trim(), slug: req.body.slug.trim() });

            res.status(200).json({
                success: true,
                message: "Category updated successfully",
                data: category
            });
        } catch (error) {
            res.status(500).json({
                success: false,
                message: "Failed to update category"
            });
        }
    },

    async delete(req, res) {
        try {
            if (!validId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid category ID" });
            const deleted = await Category.delete(req.params.id);

            if (!deleted) {
                return res.status(404).json({
                    success: false,
                    message: "Category not found"
                });
            }

            res.status(200).json({
                success: true,
                message: "Category deleted successfully"
            });
        } catch (error) {
            res.status(500).json({
                success: false,
                message: "Failed to delete category"
            });
        }
    }
};

module.exports = categoryController;
