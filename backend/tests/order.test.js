const test = require("node:test");
const assert = require("node:assert/strict");
const Order = require("../models/orderModel");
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
            delivery_fee: 0,
            total: 25000,
            delivery_fee_status: "to_be_confirmed",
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
                items: [{ productId: 1, quantity: 2, variationIds: [3], price: 1 }],
            },
        }, res);
        assert.equal(res.statusCode, 201);
        assert.equal(received.items[0].quantity, 2);
        assert.equal("price" in received.items[0], false);
        assert.equal(res.body.data.payment_verification, "pending");
        assert.equal(res.body.data.delivery_fee_status, "to_be_confirmed");
    } finally {
        Order.create = oldCreate;
    }
});
