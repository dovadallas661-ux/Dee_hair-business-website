CREATE TABLE IF NOT EXISTS customer_orders (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    order_number VARCHAR(40) NOT NULL UNIQUE,
    customer_name VARCHAR(150) NOT NULL,
    customer_email VARCHAR(254) NOT NULL,
    customer_phone VARCHAR(40) NOT NULL,
    delivery_address TEXT NOT NULL,
    delivery_state VARCHAR(100) NOT NULL,
    payment_method ENUM('bank_transfer') NOT NULL DEFAULT 'bank_transfer',
    status ENUM('pending_payment','confirmed','cancelled') NOT NULL DEFAULT 'pending_payment',
    payment_verification ENUM('pending','verified','rejected') NOT NULL DEFAULT 'pending',
    subtotal DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    delivery_fee DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    total DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    delivery_fee_status ENUM('to_be_confirmed') NOT NULL DEFAULT 'to_be_confirmed',
    idempotency_key VARCHAR(128) NULL,
    idempotency_hash CHAR(64) NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    KEY idx_customer_orders_created (created_at),
    KEY idx_customer_orders_status (status, payment_verification),
    UNIQUE KEY uq_customer_orders_idempotency (idempotency_key)
);

CREATE TABLE IF NOT EXISTS customer_order_items (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    order_id BIGINT UNSIGNED NOT NULL,
    product_id INT UNSIGNED NOT NULL,
    product_name VARCHAR(255) NOT NULL,
    variation_ids JSON NULL,
    variation_snapshot JSON NULL,
    unit_price DECIMAL(12,2) NOT NULL,
    quantity INT UNSIGNED NOT NULL,
    line_total DECIMAL(12,2) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_customer_order_items_order
        FOREIGN KEY (order_id) REFERENCES customer_orders(id) ON DELETE CASCADE,
    KEY idx_customer_order_items_order (order_id),
    KEY idx_customer_order_items_product (product_id)
);
