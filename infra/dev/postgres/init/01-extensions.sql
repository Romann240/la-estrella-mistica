-- Extensiones de la búsqueda (ADR 0003). Corre solo cuando el volumen está vacío.
-- También van en template1, así las bases que se creen después las heredan.
CREATE EXTENSION IF NOT EXISTS unaccent;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

\connect template1
CREATE EXTENSION IF NOT EXISTS unaccent;
CREATE EXTENSION IF NOT EXISTS pg_trgm;
