ALTER TABLE customer_orders
    ADD COLUMN idempotency_key VARCHAR(128) NULL,
    ADD COLUMN idempotency_hash CHAR(64) NULL,
    ADD UNIQUE KEY uq_customer_orders_idempotency (idempotency_key);
