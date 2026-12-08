ALTER TABLE customer_orders
    MODIFY status ENUM('pending_payment','processing','dispatched','delivered','cancelled','confirmed') NOT NULL DEFAULT 'pending_payment';

CREATE TABLE IF NOT EXISTS order_status_history (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    order_id BIGINT UNSIGNED NOT NULL,
    status ENUM('pending_payment','processing','dispatched','delivered','cancelled','confirmed') NOT NULL,
    payment_verification ENUM('pending','verified','rejected') NOT NULL,
    note VARCHAR(255) NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY idx_order_status_history_order (order_id, created_at),
    CONSTRAINT fk_order_status_history_order
        FOREIGN KEY (order_id) REFERENCES customer_orders(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS delivery_rates (
    state VARCHAR(100) NOT NULL PRIMARY KEY,
    fee DECIMAL(12,2) NOT NULL,
    is_confirmed BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS order_payment_evidence (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    order_id BIGINT UNSIGNED NOT NULL,
    evidence_url VARCHAR(1000) NOT NULL,
    evidence_note VARCHAR(500) NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY idx_order_payment_evidence_order (order_id),
    CONSTRAINT fk_order_payment_evidence_order
        FOREIGN KEY (order_id) REFERENCES customer_orders(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS admin_notifications (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    type ENUM('order','message','order_status','review') NOT NULL,
    title VARCHAR(150) NOT NULL,
    body VARCHAR(500) NOT NULL,
    link VARCHAR(255) NULL,
    entity_id BIGINT UNSIGNED NULL,
    unread BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY idx_admin_notifications_unread (unread, created_at)
);

CREATE TABLE IF NOT EXISTS product_reviews (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    product_id INT UNSIGNED NOT NULL,
    order_id BIGINT UNSIGNED NULL,
    reviewer_name VARCHAR(150) NOT NULL,
    reviewer_email VARCHAR(254) NOT NULL,
    rating TINYINT UNSIGNED NOT NULL,
    content TEXT NOT NULL,
    status ENUM('pending','approved','rejected') NOT NULL DEFAULT 'pending',
    is_verified_purchase BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    KEY idx_product_reviews_product_status (product_id, status),
    CONSTRAINT fk_product_reviews_product
        FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
    CONSTRAINT fk_product_reviews_order
        FOREIGN KEY (order_id) REFERENCES customer_orders(id) ON DELETE SET NULL,
    CONSTRAINT chk_product_reviews_rating CHECK (rating BETWEEN 1 AND 5)
);

ALTER TABLE customer_conversations
    ADD COLUMN ai_mode ENUM('ai','human') NOT NULL DEFAULT 'ai',
    ADD COLUMN ai_handled_at TIMESTAMP NULL DEFAULT NULL;
ALTER TABLE customer_orders
    MODIFY delivery_fee_status ENUM('to_be_confirmed','confirmed') NOT NULL DEFAULT 'to_be_confirmed';

