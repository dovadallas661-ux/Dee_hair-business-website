const Order = require("../models/orderModel");
const crypto = require("node:crypto");
const uploadToCloudinary = require("../services/cloudinaryService");
const trackingAttempts = new Map();

const states = ["Abia","Adamawa","Akwa Ibom","Anambra","Bauchi","Bayelsa","Benue","Borno","Cross River","Delta","Ebonyi","Edo","Ekiti","Enugu","Federal Capital Territory","Gombe","Imo","Jigawa","Kaduna","Kano","Katsina","Kebbi","Kogi","Kwara","Lagos","Nasarawa","Niger","Ogun","Ondo","Osun","Oyo","Plateau","Rivers","Sokoto","Taraba","Yobe","Zamfara"];
const clean = (value) => typeof value === "string" ? value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim() : "";
const validEmail = (value) => value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
const validId = (value) => /^\d+$/.test(String(value)) && Number(value) > 0;

const orderController = {
    async deliveryRates(req, res) {
        try { return res.json({ success: true, data: await Order.listDeliveryRates() }); }
        catch (_error) { return res.status(500).json({ success: false, message: "Delivery rates could not be loaded." }); }
    },
    async updateDeliveryRate(req, res) {
        const state = clean(req.body?.state);
        const fee = Number(req.body?.fee);
        if (!states.includes(state) || !Number.isFinite(fee) || fee < 0) return res.status(400).json({ success: false, message: "Enter a valid state and non-negative approved fee." });
        if (typeof req.body?.is_enabled !== "undefined" && typeof req.body.is_enabled !== "boolean") {
            return res.status(400).json({ success: false, message: "Delivery availability must be a boolean." });
        }
        const estimatedDays = clean(req.body?.estimated_days).slice(0, 100);
        const instructions = clean(req.body?.instructions).slice(0, 500);
        try {
            await Order.setDeliveryRate(state, fee, {
                is_enabled: req.body?.is_enabled !== false,
                estimated_days: estimatedDays,
                instructions,
            });
            return res.json({ success: true, message: `Delivery fee for ${state} saved.` });
        }
        catch (_error) { return res.status(500).json({ success: false, message: "Delivery fee could not be saved." }); }
    },

    async customers(_req, res) {
        try { return res.json({ success: true, data: await Order.listCustomers() }); }
        catch (_error) { return res.status(500).json({ success: false, message: "Customers could not be loaded." }); }
    },
    async reports(_req, res) {
        try { return res.json({ success: true, data: await Order.getReports() }); }
        catch (_error) { return res.status(500).json({ success: false, message: "Reports could not be loaded." }); }
    },

    async deliveryQuote(req, res) {
        const state = clean(req.body?.delivery_state);
        const result = await Order.getDeliveryFee(state);
        if (!result.configured) return res.status(503).json({ success: false, message: result.reason, data: { configured: false } });
        return res.json({
            success: true,
            data: {
                configured: true,
                delivery_fee: result.fee,
                state,
                delivery_period: result.estimated_days || null,
                delivery_instructions: result.instructions || null,
            },
        });
    },

    async track(req, res) {
        const key = `${req.ip}:${String(req.body?.order_reference || "").toUpperCase()}`;
        const now = Date.now();
        const recent = (trackingAttempts.get(key) || []).filter((time) => now - time < 10 * 60 * 1000);
        if (recent.length >= 8) return res.status(429).json({ success: false, message: "Too many tracking attempts. Please try again later." });
        recent.push(now); trackingAttempts.set(key, recent);
        const orderReference = clean(req.body?.order_reference).toUpperCase();
        const email = clean(req.body?.email).toLowerCase();
        const phone = clean(req.body?.phone);
        if (!orderReference || (!email && !phone)) return res.status(400).json({ success: false, message: "Enter an order reference and email or phone number." });
        try {
            const result = await Order.track(orderReference, email, phone);
            if (!result) return res.status(404).json({ success: false, message: "Order not found. Check the reference and verification detail." });
            return res.json({ success: true, data: result });
        } catch (_error) {
            return res.status(500).json({ success: false, message: "The order could not be retrieved." });
        }
    },

    async addEvidence(req, res) {
        const orderReference = clean(req.params.orderNumber).toUpperCase();
        const email = clean(req.body?.email).toLowerCase();
        const phone = clean(req.body?.phone);
        if (!req.file) return res.status(400).json({ success: false, message: "Payment evidence is required." });
        try {
            const tracked = await Order.track(orderReference, email, phone);
            if (!tracked) return res.status(404).json({ success: false, message: "Order not found or verification details do not match." });
            const uploaded = await uploadToCloudinary(req.file);
            await Order.addPaymentEvidence(orderReference, uploaded.url, clean(req.body?.note));
            return res.status(201).json({ success: true, message: "Payment evidence submitted for administrator review." });
        } catch (error) {
            console.error("Payment evidence upload failed:", error.message);
            return res.status(500).json({ success: false, message: "Payment evidence could not be submitted." });
        }
    },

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
        if (typeof body.idempotency_key !== "string" || !/^[A-Za-z0-9._:-]{16,128}$/.test(body.idempotency_key)) {
            return res.status(400).json({ success: false, message: "A valid checkout request key is required." });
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
            const idempotencyHash = crypto.createHash("sha256")
                .update(JSON.stringify({ customer, items }))
                .digest("hex");
            const order = await Order.create({
                customer,
                items,
                idempotencyKey: body.idempotency_key,
                idempotencyHash,
            });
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
            if (error.code === "DELIVERY_FEE_NOT_CONFIGURED") return res.status(503).json({ success: false, message: "Delivery pricing is not configured for this state. Please contact Dee HairLab." });
            if (error.code === "IDEMPOTENCY_CONFLICT") return res.status(409).json({ success: false, message: "This checkout request key was already used with different order details. Start a new checkout attempt." });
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
        if (!["pending_payment","processing","dispatched","delivered","cancelled","confirmed"].includes(status) ||
            !["pending","verified","rejected"].includes(verification)) {
            return res.status(400).json({ success: false, message: "Invalid order or payment status." });
        }
        try {
            if (verification === "verified") {
                const existing = await Order.getForAdmin(req.params.id);
                if (!existing) return res.status(404).json({ success: false, message: "Order not found." });
                if (!existing.evidence?.length) return res.status(409).json({ success: false, message: "Payment evidence must be submitted before marking payment as verified." });
            }
            const result = await Order.updatePayment(req.params.id, { status, payment_verification: verification });
            if (!result) return res.status(404).json({ success: false, message: "Order not found." });
            return res.json({ success: true, data: result });
        } catch (error) { return res.status(500).json({ success: false, message: "The order status could not be updated." }); }
    },
};

module.exports = orderController;
