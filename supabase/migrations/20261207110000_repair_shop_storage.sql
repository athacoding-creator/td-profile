-- Idempotent repair for Shop Storage buckets.
-- Safe to run after the Shop ordering migration if a bucket was deleted manually.

INSERT INTO storage.buckets (id, name, public)
VALUES ('shop-products', 'shop-products', true)
ON CONFLICT (id) DO UPDATE SET public = true;

INSERT INTO storage.buckets (id, name, public)
VALUES ('shop_payment_proofs', 'shop_payment_proofs', false)
ON CONFLICT (id) DO NOTHING;
