-- Migración a mano (03B). FK entre tablas de distintos módulos: protegen la integridad en la
-- base (ADR 0002) sin que un módulo importe el esquema de otro (CLAUDE.md). Todas son
-- ON DELETE RESTRICT: productos, variantes, cuentas y pedidos no se borran.

-- customers
ALTER TABLE "customers_customers" ADD CONSTRAINT "customers_customers_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "identity_accounts"("id");
--> statement-breakpoint
ALTER TABLE "customers_favorites" ADD CONSTRAINT "customers_favorites_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "catalog_products"("id");
--> statement-breakpoint
-- catalog y media
ALTER TABLE "catalog_categories" ADD CONSTRAINT "catalog_categories_image_asset_id_fkey" FOREIGN KEY ("image_asset_id") REFERENCES "media_assets"("id");
--> statement-breakpoint
ALTER TABLE "catalog_product_images" ADD CONSTRAINT "catalog_product_images_asset_id_fkey" FOREIGN KEY ("asset_id") REFERENCES "media_assets"("id");
--> statement-breakpoint
ALTER TABLE "media_assets" ADD CONSTRAINT "media_assets_uploaded_by_account_id_fkey" FOREIGN KEY ("uploaded_by_account_id") REFERENCES "identity_accounts"("id");
--> statement-breakpoint
-- inventory
ALTER TABLE "inventory_stock" ADD CONSTRAINT "inventory_stock_variant_id_fkey" FOREIGN KEY ("variant_id") REFERENCES "catalog_variants"("id");
--> statement-breakpoint
ALTER TABLE "inventory_movements" ADD CONSTRAINT "inventory_movements_variant_id_fkey" FOREIGN KEY ("variant_id") REFERENCES "catalog_variants"("id");
--> statement-breakpoint
ALTER TABLE "inventory_movements" ADD CONSTRAINT "inventory_movements_actor_account_id_fkey" FOREIGN KEY ("actor_account_id") REFERENCES "identity_accounts"("id");
--> statement-breakpoint
ALTER TABLE "inventory_movements" ADD CONSTRAINT "inventory_movements_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders_orders"("id");
--> statement-breakpoint
ALTER TABLE "inventory_reservations" ADD CONSTRAINT "inventory_reservations_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders_orders"("id");
--> statement-breakpoint
ALTER TABLE "inventory_reservations" ADD CONSTRAINT "inventory_reservations_variant_id_fkey" FOREIGN KEY ("variant_id") REFERENCES "catalog_variants"("id");
--> statement-breakpoint
-- orders
ALTER TABLE "orders_orders" ADD CONSTRAINT "orders_orders_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers_customers"("account_id");
--> statement-breakpoint
ALTER TABLE "orders_orders" ADD CONSTRAINT "orders_orders_shipping_method_id_fkey" FOREIGN KEY ("shipping_method_id") REFERENCES "shipping_methods"("id");
--> statement-breakpoint
ALTER TABLE "orders_items" ADD CONSTRAINT "orders_items_variant_id_fkey" FOREIGN KEY ("variant_id") REFERENCES "catalog_variants"("id");
--> statement-breakpoint
ALTER TABLE "orders_items" ADD CONSTRAINT "orders_items_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "catalog_products"("id");
--> statement-breakpoint
ALTER TABLE "orders_status_history" ADD CONSTRAINT "orders_status_history_actor_account_id_fkey" FOREIGN KEY ("actor_account_id") REFERENCES "identity_accounts"("id");
--> statement-breakpoint
ALTER TABLE "orders_idempotency_keys" ADD CONSTRAINT "orders_idempotency_keys_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers_customers"("account_id");
--> statement-breakpoint
ALTER TABLE "orders_withdrawal_requests" ADD CONSTRAINT "orders_withdrawal_requests_resolved_by_account_id_fkey" FOREIGN KEY ("resolved_by_account_id") REFERENCES "identity_accounts"("id");
--> statement-breakpoint
-- payments
ALTER TABLE "payments_payments" ADD CONSTRAINT "payments_payments_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders_orders"("id");
--> statement-breakpoint
ALTER TABLE "payments_payments" ADD CONSTRAINT "payments_payments_refunded_by_account_id_fkey" FOREIGN KEY ("refunded_by_account_id") REFERENCES "identity_accounts"("id");
--> statement-breakpoint
-- therapies, settings y auditoría
ALTER TABLE "therapies_therapies" ADD CONSTRAINT "therapies_therapies_image_asset_id_fkey" FOREIGN KEY ("image_asset_id") REFERENCES "media_assets"("id");
--> statement-breakpoint
ALTER TABLE "settings_settings" ADD CONSTRAINT "settings_settings_updated_by_account_id_fkey" FOREIGN KEY ("updated_by_account_id") REFERENCES "identity_accounts"("id");
--> statement-breakpoint
ALTER TABLE "audit_events" ADD CONSTRAINT "audit_events_actor_account_id_fkey" FOREIGN KEY ("actor_account_id") REFERENCES "identity_accounts"("id");
