-- Written by hand: Drizzle cannot describe triggers in the schema files.

-- 1. History tables are append-only. This runs once per statement, so it also blocks TRUNCATE.
CREATE FUNCTION "reject_history_change"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION '% is append-only: % is not allowed', TG_TABLE_NAME, TG_OP
    USING ERRCODE = 'restrict_violation';
END;
$$;
--> statement-breakpoint
CREATE TRIGGER "stock_movements_append_only"
  BEFORE UPDATE OR DELETE OR TRUNCATE ON "stock_movements"
  FOR EACH STATEMENT EXECUTE FUNCTION "reject_history_change"();
--> statement-breakpoint
CREATE TRIGGER "order_events_append_only"
  BEFORE UPDATE OR DELETE OR TRUNCATE ON "order_events"
  FOR EACH STATEMENT EXECUTE FUNCTION "reject_history_change"();
--> statement-breakpoint
CREATE TRIGGER "audit_log_append_only"
  BEFORE UPDATE OR DELETE OR TRUNCATE ON "audit_log"
  FOR EACH STATEMENT EXECUTE FUNCTION "reject_history_change"();
--> statement-breakpoint

-- 2. An order must have its number by COMMIT. It is null during checkout, which sets it last.
CREATE FUNCTION "orders_require_number"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  current_number integer;
BEGIN
  -- Re-read the row: NEW still holds the values from when the statement ran.
  SELECT order_number INTO current_number FROM public.orders WHERE id = NEW.id;
  -- FOUND is false if the order was deleted later in the same transaction.
  IF FOUND AND current_number IS NULL THEN
    RAISE EXCEPTION 'order % has no order_number at commit', NEW.id
      USING ERRCODE = 'check_violation', CONSTRAINT = 'orders_number_at_commit';
  END IF;
  RETURN NULL;
END;
$$;
--> statement-breakpoint
CREATE CONSTRAINT TRIGGER "orders_number_at_commit"
  AFTER INSERT OR UPDATE OF "order_number" ON "orders"
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION "orders_require_number"();
