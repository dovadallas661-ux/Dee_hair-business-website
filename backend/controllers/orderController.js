const Order = require("../models/orderModel");

const states = ["Abia","Adamawa","Akwa Ibom","Anambra","Bauchi","Bayelsa","Benue","Borno","Cross River","Delta","Ebonyi","Edo","Ekiti","Enugu","Federal Capital Territory","Gombe","Imo","Jigawa","Kaduna","Kano","Katsina","Kebbi","Kogi","Kwara","Lagos","Nasarawa","Niger","Ogun","Ondo","Osun","Oyo","Plateau","Rivers","Sokoto","Taraba","Yobe","Zamfara"];
const clean = (value) => typeof value === "string" ? value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim() : "";
const validEmail = (value) => value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
const validId = (value) => /^\d+$/.test(String(value)) && Number(value) > 0;

const orderController = {
    async create(req, res) {
        const body = req.body || {};
        const customer = {
            name: clean(body.customer_name),
            email: clean(body.customer_email).toLowerCase(),
            phone: clean(body.customer_phone),
            address: clean(body.delivery_address),
            state: clean(body.delivery_state),
        };
        if (!customer.name || customer.name.length > 150 ||
            !validEmail(customer.email) ||
            customer.phone.length < 7 || customer.phone.length > 40 ||
            !customer.address || customer.address.length > 1000 ||
            !states.includes(customer.state)) {
            return res.status(400).json({ success: false, message: "Enter valid customer details and select a Nigerian state." });
        }
        if (!Array.isArray(body.items) || body.items.length < 1 || body.items.length > 50) {
            return res.status(400).json({ success: false, message: "Your cart is empty or contains too many items." });
        }

        const items = [];
        for (const item of body.items) {
            if (!validId(item?.productId) || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 10 ||
                !Array.isArray(item.variationIds) || item.variationIds.length > 20 ||
                item.variationIds.some((id) => !validId(id))) {
                return res.status(400).json({ success: false, message: "The cart contains an invalid product or quantity." });
            }
            const uniqueVariations = [...new Set(item.variationIds.map(Number))];
            items.push({ productId: Number(item.productId), variationIds: uniqueVariations, quantity: item.quantity });
        }

        try {
            const order = await Order.create({ customer, items });
            return res.status(201).json({
                success: true,
                data: order,
                message: "Order recorded. Payment is pending verification.",
            });
        } catch (error) {
            if (error.code === "PRODUCT_UNAVAILABLE") return res.status(409).json({ success: false, message: "One of the products is no longer available." });
            if (error.code === "PRODUCT_SOLD_OUT") return res.status(409).json({ success: false, message: "One of the products is sold out." });
            if (error.code === "VARIATION_UNAVAILABLE") return res.status(409).json({ success: false, message: "One of the selected product options is unavailable." });
            if (error.code === "INVALID_VARIATIONS") return res.status(400).json({ success: false, message: "One of the selected product options is invalid." });
            console.error("Order creation failed:", error.message);
            return res.status(500).json({ success: false, message: "The order could not be recorded. Please try again." });
        }
    },

    async list(req, res) {
        try { return res.json({ success: true, data: await Order.listForAdmin() }); }
        catch (error) { return res.status(500).json({ success: false, message: "Orders could not be loaded." }); }
    },

    async get(req, res) {
        if (!validId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid order ID." });
        try {
            const result = await Order.getForAdmin(req.params.id);
            if (!result) return res.status(404).json({ success: false, message: "Order not found." });
            return res.json({ success: true, data: result });
        } catch (error) { return res.status(500).json({ success: false, message: "The order could not be loaded." }); }
    },

    async updatePayment(req, res) {
        if (!validId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid order ID." });
        const status = req.body?.status;
        const verification = req.body?.payment_verification;
        if (!["pending_payment","confirmed","cancelled"].includes(status) ||
            !["pending","verified","rejected"].includes(verification)) {
            return res.status(400).json({ success: false, message: "Invalid order or payment status." });
        }
        try {
            const result = await Order.updatePayment(req.params.id, { status, payment_verification: verification });
            if (!result) return res.status(404).json({ success: false, message: "Order not found." });
            return res.json({ success: true, data: result });
        } catch (error) { return res.status(500).json({ success: false, message: "The order status could not be updated." }); }
    },
};

module.exports = orderController;
