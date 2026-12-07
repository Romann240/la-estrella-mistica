CREATE TYPE "public"."account_kind" AS ENUM('admin', 'customer');--> statement-breakpoint
CREATE TYPE "public"."actor_type" AS ENUM('admin', 'customer', 'system');--> statement-breakpoint
CREATE TYPE "public"."auth_attempt_scope" AS ENUM('customer_login', 'customer_code', 'admin_code_request', 'admin_code', 'admin_second_factor', 'password_reset_request', 'tracking_lookup');--> statement-breakpoint
CREATE TYPE "public"."cancel_reason" AS ENUM('expired', 'payment_rejected', 'abandoned', 'admin', 'late_payment_no_stock');--> statement-breakpoint
CREATE TYPE "public"."movement_reason" AS ENUM('adjustment', 'sale', 'return', 'breakage', 'cancellation');--> statement-breakpoint
CREATE TYPE "public"."one_time_code_purpose" AS ENUM('email_verification', 'password_reset', 'admin_login');--> statement-breakpoint
CREATE TYPE "public"."order_status" AS ENUM('pending_payment', 'paid', 'preparing', 'shipped', 'ready_for_pickup', 'delivered', 'cancelled');--> statement-breakpoint
CREATE TYPE "public"."payment_status" AS ENUM('pending', 'in_process', 'approved', 'rejected', 'refunded', 'in_dispute');--> statement-breakpoint
CREATE TYPE "public"."reservation_status" AS ENUM('active', 'converted', 'released');--> statement-breakpoint
CREATE TYPE "public"."shipping_method_kind" AS ENUM('pickup', 'local_delivery', 'national_shipping');--> statement-breakpoint
CREATE TYPE "public"."therapy_modality" AS ENUM('in_person', 'remote');--> statement-breakpoint
CREATE TYPE "public"."webhook_event_status" AS ENUM('received', 'processed', 'failed', 'ignored');--> statement-breakpoint
CREATE TYPE "public"."withdrawal_request_status" AS ENUM('received', 'in_review', 'resolved');--> statement-breakpoint
CREATE TABLE "catalog_categories" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"image_asset_id" uuid,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "catalog_categories_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "catalog_intentions" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "catalog_intentions_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "catalog_product_images" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"product_id" uuid NOT NULL,
	"asset_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"alt_text" text DEFAULT '' NOT NULL,
	CONSTRAINT "catalog_product_images_position_key" UNIQUE("product_id","position")
);
--> statement-breakpoint
CREATE TABLE "catalog_product_intentions" (
	"product_id" uuid NOT NULL,
	"intention_id" uuid NOT NULL,
	CONSTRAINT "catalog_product_intentions_product_id_intention_id_pk" PRIMARY KEY("product_id","intention_id")
);
--> statement-breakpoint
CREATE TABLE "catalog_products" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"category_id" uuid NOT NULL,
	"description" text NOT NULL,
	"usage_instructions" text,
	"safety_warnings" text,
	"attribute_axes" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"pickup_only" boolean DEFAULT false NOT NULL,
	"featured_rank" integer,
	"active" boolean DEFAULT false NOT NULL,
	"search_category" text DEFAULT '' NOT NULL,
	"search_attributes" text DEFAULT '' NOT NULL,
	"search_vector" "tsvector" GENERATED ALWAYS AS (setweight(to_tsvector('spanish'::regconfig, immutable_unaccent(name)), 'A') || setweight(to_tsvector('spanish'::regconfig, immutable_unaccent(search_category || ' ' || search_attributes)), 'B') || setweight(to_tsvector('spanish'::regconfig, immutable_unaccent(description)), 'C')) STORED NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "catalog_products_slug_unique" UNIQUE("slug"),
	CONSTRAINT "catalog_products_attribute_axes_check" CHECK (jsonb_typeof(attribute_axes) = 'array'),
	CONSTRAINT "catalog_products_featured_rank_check" CHECK (featured_rank > 0)
);
--> statement-breakpoint
CREATE TABLE "catalog_variants" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"product_id" uuid NOT NULL,
	"sku" text NOT NULL,
	"attributes" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"price_cents" bigint NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "catalog_variants_sku_unique" UNIQUE("sku"),
	CONSTRAINT "catalog_variants_product_attributes_key" UNIQUE("product_id","attributes"),
	CONSTRAINT "catalog_variants_attributes_check" CHECK (jsonb_typeof(attributes) = 'object'),
	CONSTRAINT "catalog_variants_price_check" CHECK (price_cents >= 0)
);
--> statement-breakpoint
CREATE TABLE "customers_addresses" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"customer_id" uuid NOT NULL,
	"recipient_name" text NOT NULL,
	"street" text NOT NULL,
	"street_number" text NOT NULL,
	"unit" text,
	"city" text NOT NULL,
	"province_code" text NOT NULL,
	"postal_code" text NOT NULL,
	"notes" text,
	"is_default" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "customers_addresses_province_check" CHECK (province_code ~ '^AR-[A-HJ-NP-Z]$')
);
--> statement-breakpoint
CREATE TABLE "customers_customers" (
	"account_id" uuid PRIMARY KEY NOT NULL,
	"full_name" text NOT NULL,
	"phone" text NOT NULL,
	"anonymized_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "customers_favorites" (
	"customer_id" uuid NOT NULL,
	"product_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "customers_favorites_customer_id_product_id_pk" PRIMARY KEY("customer_id","product_id")
);
--> statement-breakpoint
CREATE TABLE "identity_accounts" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"kind" "account_kind" NOT NULL,
	"email" text NOT NULL,
	"email_verified_at" timestamp with time zone,
	"password_hash" text,
	"totp_secret_enc" "bytea",
	"totp_enabled_at" timestamp with time zone,
	"disabled_at" timestamp with time zone,
	"deleted_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "identity_accounts_admin_no_password_check" CHECK (kind = 'customer' OR password_hash IS NULL),
	CONSTRAINT "identity_accounts_customer_no_totp_check" CHECK (kind = 'admin' OR (totp_secret_enc IS NULL AND totp_enabled_at IS NULL)),
	CONSTRAINT "identity_accounts_customer_password_check" CHECK (kind = 'admin' OR password_hash IS NOT NULL OR deleted_at IS NOT NULL)
);
--> statement-breakpoint
CREATE TABLE "identity_auth_attempts" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"scope" "auth_attempt_scope" NOT NULL,
	"subject" text NOT NULL,
	"ip" "inet",
	"succeeded" boolean NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "identity_one_time_codes" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"account_id" uuid NOT NULL,
	"purpose" "one_time_code_purpose" NOT NULL,
	"code_hash" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"consumed_at" timestamp with time zone,
	"invalidated_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "identity_one_time_codes_attempts_check" CHECK (attempts BETWEEN 0 AND 5)
);
--> statement-breakpoint
CREATE TABLE "identity_recovery_codes" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"account_id" uuid NOT NULL,
	"code_hash" text NOT NULL,
	"used_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "identity_sessions" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"account_id" uuid NOT NULL,
	"token_hash" "bytea" NOT NULL,
	"kind" "account_kind" NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"last_seen_at" timestamp with time zone DEFAULT now() NOT NULL,
	"revoked_at" timestamp with time zone,
	"ip" "inet",
	"user_agent" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "identity_sessions_token_hash_unique" UNIQUE("token_hash")
);
--> statement-breakpoint
CREATE TABLE "inventory_movements" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"variant_id" uuid NOT NULL,
	"reason" "movement_reason" NOT NULL,
	"quantity_before" integer NOT NULL,
	"quantity_after" integer NOT NULL,
	"delta" integer NOT NULL,
	"actor_type" "actor_type" NOT NULL,
	"actor_account_id" uuid,
	"order_id" uuid,
	"note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "inventory_movements_quantities_check" CHECK (quantity_before >= 0 AND quantity_after >= 0 AND delta <> 0 AND quantity_after = quantity_before + delta),
	CONSTRAINT "inventory_movements_actor_check" CHECK ((actor_type = 'system') = (actor_account_id IS NULL)),
	CONSTRAINT "inventory_movements_order_check" CHECK (reason NOT IN ('sale', 'cancellation') OR order_id IS NOT NULL)
);
--> statement-breakpoint
CREATE TABLE "inventory_reservations" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"order_id" uuid NOT NULL,
	"variant_id" uuid NOT NULL,
	"quantity" integer NOT NULL,
	"status" "reservation_status" DEFAULT 'active' NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"converted_at" timestamp with time zone,
	"released_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "inventory_reservations_quantity_check" CHECK (quantity > 0),
	CONSTRAINT "inventory_reservations_converted_check" CHECK ((status = 'converted') = (converted_at IS NOT NULL)),
	CONSTRAINT "inventory_reservations_released_check" CHECK ((status = 'released') = (released_at IS NOT NULL))
);
--> statement-breakpoint
CREATE TABLE "inventory_stock" (
	"variant_id" uuid PRIMARY KEY NOT NULL,
	"on_hand" integer DEFAULT 0 NOT NULL,
	"reserved" integer DEFAULT 0 NOT NULL,
	"version" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "inventory_stock_quantities_check" CHECK (on_hand >= 0 AND reserved >= 0 AND reserved <= on_hand),
	CONSTRAINT "inventory_stock_version_check" CHECK (version >= 0)
);
--> statement-breakpoint
CREATE TABLE "media_assets" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"storage_key" text NOT NULL,
	"content_type" text NOT NULL,
	"byte_size" bigint NOT NULL,
	"width" integer NOT NULL,
	"height" integer NOT NULL,
	"renditions" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"uploaded_by_account_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "media_assets_storage_key_unique" UNIQUE("storage_key"),
	CONSTRAINT "media_assets_content_type_check" CHECK (content_type IN ('image/jpeg', 'image/png', 'image/webp')),
	CONSTRAINT "media_assets_byte_size_check" CHECK (byte_size > 0),
	CONSTRAINT "media_assets_dimensions_check" CHECK (width > 0 AND height > 0)
);
--> statement-breakpoint
CREATE TABLE "orders_idempotency_keys" (
	"customer_id" uuid NOT NULL,
	"key" text NOT NULL,
	"request_hash" "bytea" NOT NULL,
	"response_status" integer,
	"response_body" jsonb,
	"order_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	CONSTRAINT "orders_idempotency_keys_customer_id_key_pk" PRIMARY KEY("customer_id","key"),
	CONSTRAINT "orders_idempotency_keys_key_check" CHECK (length(key) BETWEEN 8 AND 255)
);
--> statement-breakpoint
CREATE TABLE "orders_items" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"order_id" uuid NOT NULL,
	"variant_id" uuid NOT NULL,
	"product_id" uuid NOT NULL,
	"product_name" text NOT NULL,
	"variant_label" text NOT NULL,
	"sku" text NOT NULL,
	"unit_price_cents" bigint NOT NULL,
	"quantity" integer NOT NULL,
	"line_total_cents" bigint NOT NULL,
	CONSTRAINT "orders_items_order_variant_key" UNIQUE("order_id","variant_id"),
	CONSTRAINT "orders_items_unit_price_check" CHECK (unit_price_cents >= 0),
	CONSTRAINT "orders_items_quantity_check" CHECK (quantity > 0),
	CONSTRAINT "orders_items_line_total_check" CHECK (line_total_cents = unit_price_cents * quantity)
);
--> statement-breakpoint
CREATE TABLE "orders_orders" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"code" text NOT NULL,
	"tracking_token" text NOT NULL,
	"customer_id" uuid NOT NULL,
	"status" "order_status" DEFAULT 'pending_payment' NOT NULL,
	"cancel_reason" "cancel_reason",
	"customer_name" text NOT NULL,
	"customer_email" text NOT NULL,
	"customer_phone" text NOT NULL,
	"shipping_method_id" uuid NOT NULL,
	"shipping_method_kind" "shipping_method_kind" NOT NULL,
	"shipping_method_name" text NOT NULL,
	"shipping_address" jsonb,
	"subtotal_cents" bigint NOT NULL,
	"shipping_cents" bigint NOT NULL,
	"total_cents" bigint NOT NULL,
	"currency" char(3) DEFAULT 'ARS' NOT NULL,
	"tracking_number" text,
	"expires_at" timestamp with time zone NOT NULL,
	"paid_at" timestamp with time zone,
	"shipped_at" timestamp with time zone,
	"delivered_at" timestamp with time zone,
	"cancelled_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "orders_orders_code_unique" UNIQUE("code"),
	CONSTRAINT "orders_orders_tracking_token_unique" UNIQUE("tracking_token"),
	CONSTRAINT "orders_orders_code_check" CHECK (code ~ '^EM-[0-9A-HJKMNP-TV-Z]{6}$'),
	CONSTRAINT "orders_orders_tracking_token_check" CHECK (tracking_token ~ '^[A-Za-z0-9_-]{22}$'),
	CONSTRAINT "orders_orders_cancel_reason_check" CHECK ((status = 'cancelled') = (cancel_reason IS NOT NULL)),
	CONSTRAINT "orders_orders_shipped_method_check" CHECK (status <> 'shipped' OR shipping_method_kind <> 'pickup'),
	CONSTRAINT "orders_orders_ready_for_pickup_method_check" CHECK (status <> 'ready_for_pickup' OR shipping_method_kind = 'pickup'),
	CONSTRAINT "orders_orders_shipping_address_check" CHECK ((shipping_method_kind = 'pickup') = (shipping_address IS NULL)),
	CONSTRAINT "orders_orders_tracking_number_check" CHECK (status NOT IN ('shipped', 'delivered') OR shipping_method_kind <> 'national_shipping' OR tracking_number IS NOT NULL),
	CONSTRAINT "orders_orders_amounts_check" CHECK (subtotal_cents >= 0 AND shipping_cents >= 0 AND total_cents >= 0),
	CONSTRAINT "orders_orders_total_check" CHECK (total_cents = subtotal_cents + shipping_cents),
	CONSTRAINT "orders_orders_currency_check" CHECK (currency = 'ARS')
);
--> statement-breakpoint
CREATE TABLE "orders_status_history" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"order_id" uuid NOT NULL,
	"from_status" "order_status",
	"to_status" "order_status" NOT NULL,
	"cancel_reason" "cancel_reason",
	"actor_type" "actor_type" NOT NULL,
	"actor_account_id" uuid,
	"note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "orders_withdrawal_requests" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"order_id" uuid,
	"order_code" text NOT NULL,
	"full_name" text NOT NULL,
	"email" text NOT NULL,
	"phone" text,
	"message" text,
	"status" "withdrawal_request_status" DEFAULT 'received' NOT NULL,
	"resolved_at" timestamp with time zone,
	"resolved_by_account_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "payments_payments" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"order_id" uuid NOT NULL,
	"provider" text DEFAULT 'mercadopago' NOT NULL,
	"preference_id" text,
	"provider_payment_id" text,
	"status" "payment_status" DEFAULT 'pending' NOT NULL,
	"provider_status" text,
	"provider_status_detail" text,
	"amount_cents" bigint,
	"currency" char(3),
	"approved_at" timestamp with time zone,
	"refunded_at" timestamp with time zone,
	"refunded_by_account_id" uuid,
	"refund_note" text,
	"refund_reference" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "payments_payments_order_id_unique" UNIQUE("order_id"),
	CONSTRAINT "payments_payments_preference_id_unique" UNIQUE("preference_id"),
	CONSTRAINT "payments_payments_amount_check" CHECK (amount_cents >= 0),
	CONSTRAINT "payments_payments_refunded_check" CHECK ((status = 'refunded') = (refunded_at IS NOT NULL))
);
--> statement-breakpoint
CREATE TABLE "payments_webhook_events" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"provider" text NOT NULL,
	"event_key" text NOT NULL,
	"topic" text NOT NULL,
	"resource_id" text NOT NULL,
	"payload" jsonb NOT NULL,
	"status" "webhook_event_status" DEFAULT 'received' NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"last_error" text,
	"received_at" timestamp with time zone DEFAULT now() NOT NULL,
	"processed_at" timestamp with time zone,
	CONSTRAINT "payments_webhook_events_provider_event_key" UNIQUE("provider","event_key")
);
--> statement-breakpoint
CREATE TABLE "audit_events" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"actor_type" "actor_type" NOT NULL,
	"actor_account_id" uuid,
	"entity_type" text NOT NULL,
	"entity_id" text NOT NULL,
	"action" text NOT NULL,
	"changes" jsonb,
	"ip" "inet",
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "settings_settings" (
	"key" text PRIMARY KEY NOT NULL,
	"value" jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by_account_id" uuid
);
--> statement-breakpoint
CREATE TABLE "shipping_methods" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"kind" "shipping_method_kind" NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"active" boolean DEFAULT false NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "shipping_methods_kind_unique" UNIQUE("kind")
);
--> statement-breakpoint
CREATE TABLE "shipping_rates" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"method_id" uuid NOT NULL,
	"zone_code" text NOT NULL,
	"cost_cents" bigint NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "shipping_rates_method_zone_key" UNIQUE("method_id","zone_code"),
	CONSTRAINT "shipping_rates_zone_check" CHECK (zone_code ~ '^AR-[A-HJ-NP-Z]$'),
	CONSTRAINT "shipping_rates_cost_check" CHECK (cost_cents >= 0)
);
--> statement-breakpoint
CREATE TABLE "therapies_therapies" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"summary" text NOT NULL,
	"description" text NOT NULL,
	"duration_minutes" integer,
	"modalities" "therapy_modality"[] NOT NULL,
	"reference_price_cents" bigint,
	"image_asset_id" uuid,
	"position" integer DEFAULT 0 NOT NULL,
	"active" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "therapies_therapies_slug_unique" UNIQUE("slug"),
	CONSTRAINT "therapies_therapies_duration_check" CHECK (duration_minutes > 0),
	CONSTRAINT "therapies_therapies_modalities_check" CHECK (cardinality(modalities) > 0),
	CONSTRAINT "therapies_therapies_reference_price_check" CHECK (reference_price_cents >= 0)
);
--> statement-breakpoint
ALTER TABLE "catalog_product_images" ADD CONSTRAINT "catalog_product_images_product_id_catalog_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."catalog_products"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "catalog_product_intentions" ADD CONSTRAINT "catalog_product_intentions_product_id_catalog_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."catalog_products"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "catalog_product_intentions" ADD CONSTRAINT "catalog_product_intentions_intention_id_catalog_intentions_id_fk" FOREIGN KEY ("intention_id") REFERENCES "public"."catalog_intentions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "catalog_products" ADD CONSTRAINT "catalog_products_category_id_catalog_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."catalog_categories"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "catalog_variants" ADD CONSTRAINT "catalog_variants_product_id_catalog_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."catalog_products"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "customers_addresses" ADD CONSTRAINT "customers_addresses_customer_id_customers_customers_account_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customers_customers"("account_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "customers_favorites" ADD CONSTRAINT "customers_favorites_customer_id_customers_customers_account_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customers_customers"("account_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "identity_one_time_codes" ADD CONSTRAINT "identity_one_time_codes_account_id_identity_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."identity_accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "identity_recovery_codes" ADD CONSTRAINT "identity_recovery_codes_account_id_identity_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."identity_accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "identity_sessions" ADD CONSTRAINT "identity_sessions_account_id_identity_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."identity_accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orders_idempotency_keys" ADD CONSTRAINT "orders_idempotency_keys_order_id_orders_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders_orders"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orders_items" ADD CONSTRAINT "orders_items_order_id_orders_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders_orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orders_status_history" ADD CONSTRAINT "orders_status_history_order_id_orders_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders_orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orders_withdrawal_requests" ADD CONSTRAINT "orders_withdrawal_requests_order_id_orders_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders_orders"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shipping_rates" ADD CONSTRAINT "shipping_rates_method_id_shipping_methods_id_fk" FOREIGN KEY ("method_id") REFERENCES "public"."shipping_methods"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "catalog_product_intentions_intention_idx" ON "catalog_product_intentions" USING btree ("intention_id");--> statement-breakpoint
CREATE UNIQUE INDEX "catalog_products_featured_rank_key" ON "catalog_products" USING btree ("featured_rank") WHERE featured_rank IS NOT NULL;--> statement-breakpoint
CREATE INDEX "catalog_products_search_idx" ON "catalog_products" USING gin ("search_vector");--> statement-breakpoint
CREATE INDEX "catalog_products_category_idx" ON "catalog_products" USING btree ("category_id");--> statement-breakpoint
CREATE INDEX "catalog_products_active_created_idx" ON "catalog_products" USING btree ("active","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "catalog_variants_attributes_idx" ON "catalog_variants" USING gin ("attributes" jsonb_path_ops);--> statement-breakpoint
CREATE INDEX "catalog_variants_product_idx" ON "catalog_variants" USING btree ("product_id");--> statement-breakpoint
CREATE UNIQUE INDEX "customers_addresses_default_key" ON "customers_addresses" USING btree ("customer_id") WHERE is_default;--> statement-breakpoint
CREATE INDEX "customers_addresses_customer_idx" ON "customers_addresses" USING btree ("customer_id");--> statement-breakpoint
CREATE UNIQUE INDEX "identity_accounts_kind_email_key" ON "identity_accounts" USING btree (kind,lower(email)) WHERE deleted_at IS NULL;--> statement-breakpoint
CREATE INDEX "identity_auth_attempts_subject_idx" ON "identity_auth_attempts" USING btree ("scope","subject","created_at");--> statement-breakpoint
CREATE INDEX "identity_auth_attempts_ip_idx" ON "identity_auth_attempts" USING btree ("scope","ip","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "identity_one_time_codes_current_key" ON "identity_one_time_codes" USING btree ("account_id","purpose") WHERE consumed_at IS NULL AND invalidated_at IS NULL;--> statement-breakpoint
CREATE INDEX "identity_recovery_codes_unused_idx" ON "identity_recovery_codes" USING btree ("account_id") WHERE used_at IS NULL;--> statement-breakpoint
CREATE INDEX "identity_sessions_account_idx" ON "identity_sessions" USING btree ("account_id");--> statement-breakpoint
CREATE INDEX "identity_sessions_expires_idx" ON "identity_sessions" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "inventory_movements_variant_created_idx" ON "inventory_movements" USING btree ("variant_id","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "inventory_movements_order_idx" ON "inventory_movements" USING btree ("order_id");--> statement-breakpoint
CREATE UNIQUE INDEX "inventory_reservations_active_key" ON "inventory_reservations" USING btree ("order_id","variant_id") WHERE status = 'active';--> statement-breakpoint
CREATE INDEX "inventory_reservations_active_expires_idx" ON "inventory_reservations" USING btree ("expires_at") WHERE status = 'active';--> statement-breakpoint
CREATE INDEX "inventory_reservations_active_variant_idx" ON "inventory_reservations" USING btree ("variant_id") WHERE status = 'active';--> statement-breakpoint
CREATE INDEX "orders_idempotency_keys_expires_idx" ON "orders_idempotency_keys" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "orders_orders_customer_created_idx" ON "orders_orders" USING btree ("customer_id","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "orders_orders_status_created_idx" ON "orders_orders" USING btree ("status","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "orders_orders_pending_expires_idx" ON "orders_orders" USING btree ("expires_at") WHERE status = 'pending_payment';--> statement-breakpoint
CREATE INDEX "orders_orders_customer_email_idx" ON "orders_orders" USING btree (lower(customer_email));--> statement-breakpoint
CREATE INDEX "orders_status_history_order_created_idx" ON "orders_status_history" USING btree ("order_id","created_at");--> statement-breakpoint
CREATE INDEX "orders_withdrawal_requests_status_created_idx" ON "orders_withdrawal_requests" USING btree ("status","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "payments_payments_status_idx" ON "payments_payments" USING btree ("status");--> statement-breakpoint
CREATE INDEX "payments_payments_provider_payment_idx" ON "payments_payments" USING btree ("provider_payment_id");--> statement-breakpoint
CREATE INDEX "payments_webhook_events_failed_idx" ON "payments_webhook_events" USING btree ("received_at") WHERE status = 'failed';--> statement-breakpoint
CREATE INDEX "audit_events_entity_idx" ON "audit_events" USING btree ("entity_type","entity_id","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "audit_events_actor_idx" ON "audit_events" USING btree ("actor_account_id","created_at" DESC NULLS LAST);