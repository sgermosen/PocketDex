-- Somebody at the store still has to agree, or to carry the money to a shop: until then the order may cost money.
ALTER TABLE orders ADD COLUMN waits_until BIGINT;
