const crypto = require("node:crypto");
const pool = require("../config/database");

const states = ["Abia","Adamawa","Akwa Ibom","Anambra","Bauchi","Bayelsa","Benue","Borno","Cross River","Delta","Ebonyi","Edo","Ekiti","Enugu","Federal Capital Territory","Gombe","Imo","Jigawa","Kaduna","Kano","Katsina","Kebbi","Kogi","Lagos","Nasarawa","Niger","Ogun","Ondo","Osun","Oyo","Plateau","Rivers","Sokoto","Taraba","Yobe","Zamfara"];

function parseConfiguredRates() {
    try {
        const parsed = JSON.parse(process.env.DELIVERY_RATES_JSON || "{}");
        return parsed && typeof parsed === "object" ? parsed : {};
    } catch {
        return {};
    }
}

function checkoutResult(order) {
    return {
        id: order.id,
        order_number: order.order_number,
        status: order.status,
        payment_verification: order.payment_verification,
        subtotal: Number(order.subtotal),
        delivery_fee: Number(order.delivery_fee),
        total: Number(order.total),
        delivery_fee_status: order.delivery_fee_status,
    };
}

const Order = {
    async listDeliveryRates() {
        const [rows] = await pool.execute("SELECT state, fee, is_confirmed, is_enabled, estimated_days, instructions, updated_at FROM delivery_rates ORDER BY state");
        return rows;
    },
    async setDeliveryRate(state, fee, options = {}) {
        await pool.execute(
            `INSERT INTO delivery_rates (state, fee, is_confirmed, is_enabled, estimated_days, instructions)
             VALUES (?, ?, TRUE, ?, ?, ?)
             ON DUPLICATE KEY UPDATE fee = VALUES(fee), is_confirmed = TRUE,
             is_enabled = VALUES(is_enabled), estimated_days = VALUES(estimated_days), instructions = VALUES(instructions)`,
            [state, fee, options.is_enabled === false ? 0 : 1, options.estimated_days || null, options.instructions || null]
        );
    },
    async getDeliveryFee(state) {
        if (!states.includes(state)) return { configured: false, fee: null, reason: "A valid Nigerian state is required." };
        const [rows] = await pool.execute(
            "SELECT fee, is_confirmed, is_enabled, estimated_days, instructions FROM delivery_rates WHERE state = ?",
            [state]
        );
        if (rows[0]?.is_confirmed === 1 && rows[0]?.is_enabled === 1) {
            return {
                configured: true,
                fee: Number(rows[0].fee),
                reason: null,
                estimated_days: rows[0].estimated_days || null,
                instructions: rows[0].instructions || null,
            };
        }
        const configured = parseConfiguredRates();
        const stateFee = configured[state];
        if (Number.isFinite(Number(stateFee))) {
            return { configured: true, fee: Number(stateFee), reason: null };
        }
        if (Number.isFinite(Number(process.env.DELIVERY_FEE_NGN))) {
            return { configured: true, fee: Number(process.env.DELIVERY_FEE_NGN), reason: null };
        }
        return { configured: false, fee: null, reason: "The approved delivery fee for this state has not been configured." };
    },

    async getByIdempotencyKey(idempotencyKey) {
        const [rows] = await pool.execute(
            `SELECT id, order_number, status, payment_verification, subtotal, delivery_fee, total,
                    delivery_fee_status, idempotency_hash
             FROM customer_orders WHERE idempotency_key = ?`,
            [idempotencyKey]
        );
        return rows[0] || null;
    },

    async create({ customer, items, idempotencyKey, idempotencyHash }) {
        const connection = await pool.getConnection();
        try {
            await connection.beginTransaction();
            const [existingOrders] = await connection.execute(
                `SELECT id, order_number, status, payment_verification, subtotal, delivery_fee, total,
                        delivery_fee_status, idempotency_hash
                 FROM customer_orders WHERE idempotency_key = ?`,
                [idempotencyKey]
            );
            if (existingOrders[0]) {
                if (existingOrders[0].idempotency_hash !== idempotencyHash) {
                    throw Object.assign(new Error("Checkout key reused with different details"), { code: "IDEMPOTENCY_CONFLICT" });
                }
                await connection.commit();
                return checkoutResult(existingOrders[0]);
            }
            let subtotal = 0;
            const validatedItems = [];

            for (const item of items) {
                const [products] = await connection.execute(
                    "SELECT id, name, price, is_sold_out, is_archived FROM products WHERE id = ?",
                    [item.productId]
                );
                const product = products[0];
                if (!product || product.is_archived === 1) {
                    throw Object.assign(new Error("Product unavailable"), { code: "PRODUCT_UNAVAILABLE", productId: item.productId });
                }
                if (product.is_sold_out === 1) {
                    throw Object.assign(new Error("Product sold out"), { code: "PRODUCT_SOLD_OUT", productId: item.productId });
                }

                let adjustment = 0;
                const variationSnapshot = [];
                const [configuredVariations] = await connection.execute(
                    "SELECT id, variation_name, variation_value, price_adjustment, is_available FROM product_variations WHERE product_id = ?",
                    [item.productId]
                );
                const requiredNames = [...new Set(configuredVariations.map((variation) => variation.variation_name))];
                if (item.variationIds.length) {
                    const placeholders = item.variationIds.map(() => "?").join(",");
                    const [variations] = await connection.execute(
                        `SELECT id, variation_name, variation_value, price_adjustment, is_available
                         FROM product_variations
                         WHERE product_id = ? AND id IN (${placeholders})`,
                        [item.productId, ...item.variationIds]
                    );
                    if (variations.length !== item.variationIds.length) {
                        throw Object.assign(new Error("Invalid product options"), { code: "INVALID_VARIATIONS", productId: item.productId });
                    }
                    for (const variation of variations) {
                        if (variation.is_available !== 1) {
                            throw Object.assign(new Error("Product option unavailable"), { code: "VARIATION_UNAVAILABLE", productId: item.productId });
                        }
                        adjustment += Number(variation.price_adjustment) || 0;
                        variationSnapshot.push({
                            id: variation.id,
                            name: variation.variation_name,
                            value: variation.variation_value,
                            price_adjustment: Number(variation.price_adjustment) || 0,
                        });
                    }
                }
                if (requiredNames.length) {
                    for (const name of requiredNames) {
                        const selectedForName = variationSnapshot.filter((variation) => variation.name === name);
                        if (selectedForName.length !== 1) {
                            throw Object.assign(new Error("Product options incomplete"), { code: "INVALID_VARIATIONS", productId: item.productId });
                        }
                    }
                }

                const unitPrice = Number(product.price) + adjustment;
                if (!Number.isFinite(unitPrice) || unitPrice < 0) {
                    throw Object.assign(new Error("Invalid product price"), { code: "INVALID_PRICE", productId: item.productId });
                }
                const lineTotal = unitPrice * item.quantity;
                subtotal += lineTotal;
                validatedItems.push({
                    productId: item.productId,
                    productName: product.name,
                    variationIds: item.variationIds,
                    variationSnapshot,
                    unitPrice,
                    quantity: item.quantity,
                    lineTotal,
                });
            }

            subtotal = Math.round((subtotal + Number.EPSILON) * 100) / 100;
            const delivery = await this.getDeliveryFee(customer.state);
            if (!delivery.configured) {
                throw Object.assign(new Error(delivery.reason), { code: "DELIVERY_FEE_NOT_CONFIGURED" });
            }
            const deliveryFee = Math.round((delivery.fee + Number.EPSILON) * 100) / 100;
            if (!Number.isFinite(deliveryFee) || deliveryFee < 0) {
                throw Object.assign(new Error("Invalid delivery fee"), { code: "DELIVERY_FEE_NOT_CONFIGURED" });
            }
            const total = Math.round((subtotal + deliveryFee + Number.EPSILON) * 100) / 100;
            const suffix = crypto.randomBytes(4).toString("hex").toUpperCase();
            const date = new Date().toISOString().slice(0, 10).replace(/-/g, "");
            const orderNumber = `DHL-${date}-${suffix}`;
            const [order] = await connection.execute(
                `INSERT INTO customer_orders
                 (order_number, customer_name, customer_email, customer_phone, delivery_address, delivery_state,
                 payment_method, status, payment_verification, subtotal, delivery_fee, total, delivery_fee_status,
                 idempotency_key, idempotency_hash)
                 VALUES (?, ?, ?, ?, ?, ?, 'bank_transfer', 'pending_payment', 'pending', ?, ?, ?, 'confirmed', ?, ?)`,
                [orderNumber, customer.name, customer.email, customer.phone, customer.address, customer.state, subtotal, deliveryFee, total, idempotencyKey, idempotencyHash]
            );

            for (const item of validatedItems) {
                await connection.execute(
                    `INSERT INTO customer_order_items
                     (order_id, product_id, product_name, variation_ids, variation_snapshot, unit_price, quantity, line_total)
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
                    [
                        order.insertId,
                        item.productId,
                        item.productName,
                        JSON.stringify(item.variationIds),
                        JSON.stringify(item.variationSnapshot),
                        item.unitPrice.toFixed(2),
                        item.quantity,
                        item.lineTotal.toFixed(2),
                    ]
                );
            }
            await connection.execute(
                "INSERT INTO order_status_history (order_id, status, payment_verification, note) VALUES (?, 'pending_payment', 'pending', 'Order submitted')",
                [order.insertId]
            );
            await connection.execute(
                "INSERT INTO admin_notifications (type, title, body, link, entity_id) VALUES ('order', 'New customer order', ?, ?, ?)",
                [`Order ${orderNumber} was submitted`, `/admin/orders/${order.insertId}`, order.insertId]
            );
            await connection.commit();
            return checkoutResult({
                id: order.insertId,
                order_number: orderNumber,
                status: "pending_payment",
                payment_verification: "pending",
                subtotal,
                delivery_fee: deliveryFee,
                total,
                delivery_fee_status: "confirmed",
            });
        } catch (error) {
            await connection.rollback();
            if (error.code === "ER_DUP_ENTRY" && idempotencyKey) {
                const existing = await this.getByIdempotencyKey(idempotencyKey);
                if (existing) {
                    if (existing.idempotency_hash !== idempotencyHash) {
                        throw Object.assign(new Error("Checkout key reused with different details"), { code: "IDEMPOTENCY_CONFLICT" });
                    }
                    return checkoutResult(existing);
                }
            }
            throw error;
        } finally {
            connection.release();
        }
    },

    async listForAdmin() {
        const [rows] = await pool.execute(
            `SELECT id, order_number, customer_name, customer_email, customer_phone, delivery_address, delivery_state,
                    payment_method, status, payment_verification, subtotal, delivery_fee, total, delivery_fee_status, created_at
             FROM customer_orders ORDER BY created_at DESC, id DESC`
        );
        return rows;
    },

    async getForAdmin(id) {
        const [orders] = await pool.execute(
            `SELECT id, order_number, customer_name, customer_email, customer_phone, delivery_address, delivery_state,
                    payment_method, status, payment_verification, subtotal, delivery_fee, total, delivery_fee_status, created_at
             FROM customer_orders WHERE id = ?`,
            [id]
        );
        if (!orders[0]) return null;
        const [items] = await pool.execute(
            "SELECT id, product_id, product_name, variation_ids, variation_snapshot, unit_price, quantity, line_total FROM customer_order_items WHERE order_id = ? ORDER BY id ASC",
            [id]
        );
        const [history] = await pool.execute(
            "SELECT status, payment_verification, note, created_at FROM order_status_history WHERE order_id = ? ORDER BY id",
            [id]
        );
        const [evidence] = await pool.execute(
            "SELECT id, evidence_url, evidence_note, created_at FROM order_payment_evidence WHERE order_id = ? ORDER BY id DESC",
            [id]
        );
        return { order: orders[0], items, history, evidence };
    },

    async updatePayment(id, { status, payment_verification }) {
        const connection = await pool.getConnection();
        try {
            await connection.beginTransaction();
            await connection.execute(
                "UPDATE customer_orders SET status = ?, payment_verification = ? WHERE id = ?",
                [status, payment_verification, id]
            );
            await connection.execute(
                "INSERT INTO order_status_history (order_id, status, payment_verification, note) VALUES (?, ?, ?, 'Admin status update')",
                [id, status, payment_verification]
            );
            await connection.commit();
            return this.getForAdmin(id);
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }
    },

    async track(orderNumber, email, phone) {
        const [orders] = await pool.execute(
            `SELECT id, order_number, customer_name, customer_email, customer_phone, delivery_address, delivery_state,
                    payment_method, status, payment_verification, subtotal, delivery_fee, total,
                    delivery_fee_status, created_at
             FROM customer_orders
             WHERE order_number = ? AND (customer_email = ? OR customer_phone = ?)`,
            [orderNumber, String(email || "").toLowerCase(), String(phone || "")]
        );
        if (!orders[0]) return null;
        const [items] = await pool.execute(
            "SELECT product_name, variation_snapshot, quantity, unit_price, line_total FROM customer_order_items WHERE order_id = ? ORDER BY id",
            [orders[0].id]
        );
        const [history] = await pool.execute(
            "SELECT status, payment_verification, note, created_at FROM order_status_history WHERE order_id = ? ORDER BY id",
            [orders[0].id]
        );
        return {
            order: {
                order_number: orders[0].order_number,
                customer_name: orders[0].customer_name,
                customer_email: orders[0].customer_email,
                customer_phone: orders[0].customer_phone,
                delivery_address: orders[0].delivery_address,
                delivery_state: orders[0].delivery_state,
                payment_method: orders[0].payment_method,
                status: orders[0].status,
                payment_verification: orders[0].payment_verification,
                subtotal: orders[0].subtotal,
                delivery_fee: orders[0].delivery_fee,
                total: orders[0].total,
                delivery_fee_status: orders[0].delivery_fee_status,
                created_at: orders[0].created_at,
            },
            items,
            history,
        };
    },

    async listCustomers() {
        const [rows] = await pool.execute(
            `SELECT customer_email AS email, customer_name AS name, customer_phone AS phone,
                    COUNT(*) AS order_count, SUM(total) AS order_total,
                    MAX(created_at) AS last_order_at
             FROM customer_orders
             GROUP BY customer_email, customer_name, customer_phone
             ORDER BY last_order_at DESC`
        );
        return rows;
    },

    async getReports() {
        const [statusRows] = await pool.execute(
            "SELECT status, COUNT(*) AS count FROM customer_orders GROUP BY status"
        );
        const [paymentRows] = await pool.execute(
            "SELECT payment_verification, COUNT(*) AS count FROM customer_orders GROUP BY payment_verification"
        );
        const [totals] = await pool.execute(
            `SELECT COUNT(*) AS order_count,
                    COALESCE(SUM(CASE WHEN payment_verification = 'verified' THEN total ELSE 0 END),0) AS verified_revenue,
                    COALESCE(SUM(CASE WHEN payment_verification = 'pending' THEN total ELSE 0 END),0) AS pending_value,
                    COALESCE(SUM(subtotal),0) AS submitted_subtotal
             FROM customer_orders`
        );
        const [best] = await pool.execute(
            `SELECT oi.product_id, oi.product_name,
                    SUM(oi.quantity) AS quantity_sold,
                    SUM(CASE WHEN o.payment_verification = 'verified' THEN oi.line_total ELSE 0 END) AS verified_value
             FROM customer_order_items oi
             JOIN customer_orders o ON o.id = oi.order_id
             GROUP BY oi.product_id, oi.product_name
             ORDER BY quantity_sold DESC
             LIMIT 10`
        );
        return { status_summary: statusRows, payment_summary: paymentRows, totals: totals[0], best_selling: best };
    },

    async addPaymentEvidence(orderNumber, evidenceUrl, note) {
        const [orders] = await pool.execute(
            "SELECT id FROM customer_orders WHERE order_number = ?",
            [orderNumber]
        );
        if (!orders[0]) return false;
        await pool.execute(
            "INSERT INTO order_payment_evidence (order_id, evidence_url, evidence_note) VALUES (?, ?, ?)",
            [orders[0].id, evidenceUrl, note || null]
        );
        await pool.execute(
            "INSERT INTO admin_notifications (type, title, body, link, entity_id) VALUES ('order', 'Payment evidence submitted', ?, '/admin', ?)",
            [`Evidence was submitted for order ${orderNumber}`, orders[0].id]
        );
        return true;
    },
};

module.exports = Order;
