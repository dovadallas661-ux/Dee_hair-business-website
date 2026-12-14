const test = require("node:test");
const assert = require("node:assert/strict");
const Order = require("../models/orderModel");
const pool = require("../config/database");
const orderController = require("../controllers/orderController");

function response() {
    return {
        statusCode: 200,
        body: null,
        status(code) { this.statusCode = code; return this; },
        json(body) { this.body = body; return this; },
    };
}

test("checkout rejects invalid customer details", async () => {
    const res = response();
    await orderController.create({
        body: {
            customer_name: "",
            customer_email: "bad",
            customer_phone: "123",
            delivery_address: "",
            delivery_state: "Unknown",
            items: [],
        },
    }, res);
    assert.equal(res.statusCode, 400);
});

test("checkout rejects malformed cart quantities and variation IDs", async () => {
    const res = response();
    await orderController.create({
        body: {
            customer_name: "Ada",
            customer_email: "ada@example.com",
            customer_phone: "08000000000",
            delivery_address: "12 Test Street",
            delivery_state: "Lagos",
            items: [{ productId: 1, quantity: 0, variationIds: [] }],
        },
    }, res);
    assert.equal(res.statusCode, 400);
});

test("checkout records an order without accepting a submitted price", async () => {
    const oldCreate = Order.create;
    let received;
    Order.create = async (data) => {
        received = data;
        return {
            id: 1,
            order_number: "DHL-20261208-TEST",
            status: "pending_payment",
            payment_verification: "pending",
            subtotal: 25000,
            delivery_fee: 2500,
            total: 27500,
            delivery_fee_status: "confirmed",
        };
    };
    try {
        const res = response();
        await orderController.create({
            body: {
                customer_name: "Ada",
                customer_email: "ada@example.com",
                customer_phone: "08000000000",
                delivery_address: "12 Test Street",
                delivery_state: "Lagos",
                idempotency_key: "test-checkout-request-0001",
                items: [{ productId: 1, quantity: 2, variationIds: [3], price: 1 }],
            },
        }, res);
        assert.equal(res.statusCode, 201);
        assert.equal(received.items[0].quantity, 2);
        assert.equal(received.idempotencyKey, "test-checkout-request-0001");
        assert.match(received.idempotencyHash, /^[a-f0-9]{64}$/);
        assert.equal("price" in received.items[0], false);
        assert.equal(res.body.data.payment_verification, "pending");
        assert.equal(res.body.data.delivery_fee_status, "confirmed");
    } finally {
        Order.create = oldCreate;
    }
});

test("repeating a checkout request key returns the existing order", async () => {
    const oldGetConnection = pool.getConnection;
    let committed = false;
    let queries = 0;
    pool.getConnection = async () => ({
        beginTransaction: async () => {},
        execute: async () => { queries += 1; return [[{
            id: 8,
            order_number: "DHL-20261214-EXIST",
            status: "pending_payment",
            payment_verification: "pending",
            subtotal: "12000.00",
            delivery_fee: "1500.00",
            total: "13500.00",
            delivery_fee_status: "confirmed",
            idempotency_hash: "same-request",
        }]]; },
        commit: async () => { committed = true; },
        rollback: async () => {},
        release: () => {},
    });
    try {
        const order = await Order.create({
            customer: {},
            items: [],
            idempotencyKey: "same-checkout-request",
            idempotencyHash: "same-request",
        });
        assert.equal(committed, true);
        assert.equal(queries, 1);
        assert.equal(order.id, 8);
        assert.equal(order.order_number, "DHL-20261214-EXIST");
        assert.equal(order.total, 13500);
    } finally {
        pool.getConnection = oldGetConnection;
    }
});

test("tracking rejects predictable ID-only or missing verification requests", async () => {
    const res = response();
    await orderController.track({
        ip: "127.0.0.1",
        body: { order_reference: "DHL-20261208-TEST" },
    }, res);
    assert.equal(res.statusCode, 400);
});

test("delivery quote does not return zero or invent a fee when unconfigured", async () => {
    const oldFee = Order.getDeliveryFee;
    Order.getDeliveryFee = async () => ({ configured: false, fee: null, reason: "Delivery pricing is not configured." });
    try {
        const res = response();
        await orderController.deliveryQuote({ body: { delivery_state: "Lagos" } }, res);
        assert.equal(res.statusCode, 503);
        assert.equal(res.body.data.configured, false);
        assert.equal(res.body.data.delivery_fee, undefined);
    } finally {
        Order.getDeliveryFee = oldFee;
    }
});

test("configured delivery quotes include the checkout-ready flag", async () => {
    const oldFee = Order.getDeliveryFee;
    Order.getDeliveryFee = async () => ({ configured: true, fee: 2500, estimated_days: "3-5 days" });
    try {
        const res = response();
        await orderController.deliveryQuote({ body: { delivery_state: "Lagos" } }, res);
        assert.equal(res.statusCode, 200);
        assert.equal(res.body.data.configured, true);
        assert.equal(res.body.data.delivery_fee, 2500);
    } finally {
        Order.getDeliveryFee = oldFee;
    }
});
