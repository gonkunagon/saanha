ALTER TABLE "customers" ADD COLUMN "sales_user_id" integer;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "sales_user_id" integer;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "commission_pct" double precision;--> statement-breakpoint
ALTER TABLE "customers" ADD CONSTRAINT "customers_sales_user_id_users_id_fk" FOREIGN KEY ("sales_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_sales_user_id_users_id_fk" FOREIGN KEY ("sales_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;