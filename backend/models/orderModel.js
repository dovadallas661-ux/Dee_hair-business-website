const crypto = require("node:crypto");
const pool = require("../config/database");

const Order = {
    async create({ customer, items }) {
        const connection = await pool.getConnection();
        try {
            await connection.beginTransaction();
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
            const suffix = crypto.randomBytes(4).toString("hex").toUpperCase();
            const date = new Date().toISOString().slice(0, 10).replace(/-/g, "");
            const orderNumber = `DHL-${date}-${suffix}`;
            const [order] = await connection.execute(
                `INSERT INTO customer_orders
                 (order_number, customer_name, customer_email, customer_phone, delivery_address, delivery_state,
                  payment_method, status, payment_verification, subtotal, delivery_fee, total, delivery_fee_status)
                 VALUES (?, ?, ?, ?, ?, ?, 'bank_transfer', 'pending_payment', 'pending', ?, 0.00, ?, 'to_be_confirmed')`,
                [orderNumber, customer.name, customer.email, customer.phone, customer.address, customer.state, subtotal, subtotal]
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
            await connection.commit();
            return {
                id: order.insertId,
                order_number: orderNumber,
                status: "pending_payment",
                payment_verification: "pending",
                subtotal,
                delivery_fee: 0,
                total: subtotal,
                delivery_fee_status: "to_be_confirmed",
            };
        } catch (error) {
            await connection.rollback();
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
        return { order: orders[0], items };
    },

    async updatePayment(id, { status, payment_verification }) {
        await pool.execute(
            "UPDATE customer_orders SET status = ?, payment_verification = ? WHERE id = ?",
            [status, payment_verification, id]
        );
        return this.getForAdmin(id);
    },
};

module.exports = Order;
