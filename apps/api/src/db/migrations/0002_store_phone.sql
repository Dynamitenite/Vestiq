ALTER TABLE "stores" ADD COLUMN "phone" text;--> statement-breakpoint
ALTER TABLE "stores" ADD CONSTRAINT "stores_code_uppercase_check" CHECK ("stores"."code" = upper("stores"."code"));