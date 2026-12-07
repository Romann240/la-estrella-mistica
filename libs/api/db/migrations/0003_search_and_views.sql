-- Migración a mano (03B). Búsqueda del catálogo (R-CAT-08) y vista de disponibilidad (R-STOCK-04).
--
-- search_vector es una columna generada y solo puede leer su propia fila. La categoría y los
-- atributos viven en otras tablas, así que se copian a catalog_products.search_category y
-- search_attributes con triggers: quedan al día aunque se escriba desde el seed o con SQL directo.

-- Nombre de la categoría al crear el producto o cambiarle la categoría.
CREATE FUNCTION catalog_products_set_search_category() RETURNS trigger
  LANGUAGE plpgsql AS $$
BEGIN
  NEW.search_category := coalesce((SELECT name FROM catalog_categories WHERE id = NEW.category_id), '');
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER catalog_products_search_category_trg
  BEFORE INSERT OR UPDATE OF category_id ON catalog_products
  FOR EACH ROW EXECUTE FUNCTION catalog_products_set_search_category();
--> statement-breakpoint
-- Si cambia el nombre de la categoría, se copia a sus productos.
CREATE FUNCTION catalog_categories_propagate_name() RETURNS trigger
  LANGUAGE plpgsql AS $$
BEGIN
  UPDATE catalog_products SET search_category = NEW.name WHERE category_id = NEW.id;
  RETURN NULL;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER catalog_categories_propagate_name_trg
  AFTER UPDATE OF name ON catalog_categories
  FOR EACH ROW WHEN (OLD.name IS DISTINCT FROM NEW.name)
  EXECUTE FUNCTION catalog_categories_propagate_name();
--> statement-breakpoint
-- Valores de atributos de las variantes activas de un producto, sin repetir y en orden.
CREATE FUNCTION catalog_refresh_search_attributes(p_product_id uuid) RETURNS void
  LANGUAGE sql AS $$
  UPDATE catalog_products
     SET search_attributes = coalesce((
           SELECT string_agg(DISTINCT attr.value, ' ' ORDER BY attr.value)
             FROM catalog_variants v, jsonb_each_text(v.attributes) AS attr(key, value)
            WHERE v.product_id = p_product_id AND v.active
         ), '')
   WHERE id = p_product_id;
$$;
--> statement-breakpoint
CREATE FUNCTION catalog_variants_refresh_search() RETURNS trigger
  LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP IN ('INSERT', 'UPDATE') THEN
    PERFORM catalog_refresh_search_attributes(NEW.product_id);
  END IF;
  IF TG_OP = 'DELETE' THEN
    PERFORM catalog_refresh_search_attributes(OLD.product_id);
  ELSIF TG_OP = 'UPDATE' AND OLD.product_id IS DISTINCT FROM NEW.product_id THEN
    PERFORM catalog_refresh_search_attributes(OLD.product_id);
  END IF;
  RETURN NULL;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER catalog_variants_refresh_search_trg
  AFTER INSERT OR UPDATE OF product_id, attributes, active OR DELETE ON catalog_variants
  FOR EACH ROW EXECUTE FUNCTION catalog_variants_refresh_search();
--> statement-breakpoint
-- Búsqueda por parecido (trigramas): nombre del producto y nombre del cliente en el panel.
CREATE INDEX "catalog_products_name_trgm_idx" ON "catalog_products" USING gin (immutable_unaccent(lower("name")) gin_trgm_ops);
--> statement-breakpoint
CREATE INDEX "orders_orders_customer_name_trgm_idx" ON "orders_orders" USING gin (immutable_unaccent(lower("customer_name")) gin_trgm_ops);
--> statement-breakpoint
-- Disponible = on_hand - reserved (R-STOCK-04).
CREATE VIEW "inventory_availability_v" AS
  SELECT variant_id, on_hand, reserved, on_hand - reserved AS available, version
    FROM inventory_stock;
