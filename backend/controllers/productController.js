
const Product = require("../models/productModel");
const Category = require("../models/categoryModel");

const validId = (value) => /^\d+$/.test(String(value)) && Number(value) > 0;
const validPrice = (value) => (typeof value === "number" || (typeof value === "string" && value.trim() !== "")) && Number.isFinite(Number(value)) && Number(value) >= 0 && Number(value) <= 9999999999.99;
const validProduct = (body) => body && typeof body === "object" && !Array.isArray(body) &&
    typeof body.name === "string" && body.name.trim().length > 0 && body.name.length <= 255 &&
    typeof body.slug === "string" && body.slug.trim().length > 0 && body.slug.length <= 280 &&
    validPrice(body.price) &&
    (body.description === undefined || body.description === null || typeof body.description === "string") &&
    ["is_featured", "is_sold_out", "is_archived"].every((key) => body[key] === undefined || typeof body[key] === "boolean") &&
    (body.category_id === undefined || body.category_id === null || validId(body.category_id));

const productController = {
    async getAllAdmin(req, res) {
        try {
            const products = await Product.getAllForAdmin();
            return res.status(200).json({ success: true, count: products.length, data: products });
        } catch (error) {
            return res.status(500).json({ success: false, message: "Failed to retrieve archived and active products" });
        }
    },

    async getAll(_req, res) {
        try {
            const products = await Product.getAll();

            res.status(200).json({
                success: true,
                count: products.length,
                data: products
            });
        } catch (error) {
            res.status(500).json({
                success: false,
                message: "Failed to retrieve products"
            });
        }
    },

    async getById(req, res) {
        try {
            if (!validId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid product ID" });
            const product = await Product.getById(req.params.id);

            if (!product || product.is_archived) {
                return res.status(404).json({
                    success: false,
                    message: "Product not found"
                });
            }

            res.status(200).json({
                success: true,
                data: product
            });
        } catch (error) {
            res.status(500).json({
                success: false,
                message: "Failed to retrieve product"
            });
        }
    },

    async create(req, res) {
        try {
            if (!validProduct(req.body) || req.body.price === undefined || req.body.price === null) {
                return res.status(400).json({
                    success: false,
                    message: "Valid product name, slug and non-negative price are required"
                });
            }

            if (req.body.category_id && !await Category.getById(req.body.category_id)) return res.status(400).json({ success: false, message: "Category not found" });

            const product = await Product.create({ ...req.body, name: req.body.name.trim(), slug: req.body.slug.trim() });

            res.status(201).json({
                success: true,
                message: "Product created successfully",
                data: product
            });
        } catch (error) {
            res.status(500).json({
                success: false,
                message: "Failed to create product"
            });
        }
    },


    async update(req, res) {
        try {
            if (!validId(req.params.id)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid product ID"
                });
            }
    
            const existingProduct = await Product.getById(req.params.id);
    
            if (!existingProduct) {
                return res.status(404).json({
                    success: false,
                    message: "Product not found"
                });
            }
    
            const updatedData = {
                ...existingProduct,
                is_featured: Boolean(existingProduct.is_featured),
                is_sold_out: Boolean(existingProduct.is_sold_out),
                is_archived: Boolean(existingProduct.is_archived),
                ...req.body
            };
    
            if (!validProduct(updatedData)) {
                return res.status(400).json({
                    success: false,
                    message: "Valid product name, slug and non-negative price are required"
                });
            }
    
            if (
                updatedData.category_id &&
                !await Category.getById(updatedData.category_id)
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Category not found"
                });
            }
    
            const product = await Product.update(req.params.id, {
                ...req.body,
                name: updatedData.name.trim(),
                slug: updatedData.slug.trim()
            });
    
            return res.status(200).json({
                success: true,
                message: "Product updated successfully",
                data: product
            });
    
        } catch (error) {
            console.error("Update product failed:", error.message);
    
            return res.status(500).json({
                success: false,
                message: "Failed to update product"
            });
        }
    },
    
    async delete(req, res) {
        try {
            if (!validId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid product ID" });
            const deleted = await Product.delete(req.params.id);

            if (!deleted) {
                return res.status(404).json({
                    success: false,
                    message: "Product not found"
                });
            }

            res.status(200).json({
                success: true,
                message: "Product deleted successfully"
            });
        } catch (error) {
            res.status(500).json({
                success: false,
                message: "Failed to delete product"
            });
        }
    }
};

module.exports = productController;
