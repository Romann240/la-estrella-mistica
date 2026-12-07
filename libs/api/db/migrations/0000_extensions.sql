-- Migración a mano (03B, D2). Va antes del esquema porque la columna generada
-- catalog_products.search_vector usa immutable_unaccent.

CREATE EXTENSION IF NOT EXISTS unaccent;
--> statement-breakpoint
CREATE EXTENSION IF NOT EXISTS pg_trgm;
--> statement-breakpoint
-- unaccent() es STABLE (depende del search_path y del diccionario), así que no se puede usar
-- en columnas generadas ni en índices. Esta versión fija el diccionario y es IMMUTABLE.
CREATE OR REPLACE FUNCTION immutable_unaccent(text) RETURNS text
  LANGUAGE sql IMMUTABLE PARALLEL SAFE STRICT
  RETURN public.unaccent('public.unaccent'::regdictionary, $1);
