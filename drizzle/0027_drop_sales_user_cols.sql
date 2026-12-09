ALTER TABLE "customers" DROP CONSTRAINT IF EXISTS "customers_sales_user_id_users_id_fk";--> statement-breakpoint
ALTER TABLE "orders" DROP CONSTRAINT IF EXISTS "orders_sales_user_id_users_id_fk";--> statement-breakpoint
ALTER TABLE "customers" DROP COLUMN IF EXISTS "sales_user_id";--> statement-breakpoint
ALTER TABLE "orders" DROP COLUMN IF EXISTS "sales_user_id";
