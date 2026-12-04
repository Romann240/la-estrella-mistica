# 0003 · Postgres 18 con Drizzle, sin Redis, PostGIS ni WebSocket

- **Estado:** aceptada
- **Fecha:** 2026-12-03

## Contexto

El gate de la Fase 1 es que **el stock del sistema coincida con el real**. Eso pide garantías en la base (restricciones, transacciones y actualizaciones condicionales), no en memoria. El volumen esperado es bajo: no hay mapas, ni tiempo real, ni colas que justifiquen más infraestructura.

## Decisión

- **Postgres 18** como única base. IDs con `uuidv7()` nativo.
- **Drizzle ORM.** Las migraciones se generan en SQL, se revisan a mano y se commitean. **Nunca se usa `push`.** Lo que Drizzle no genera (extensiones, columnas generadas, índices parciales, `CHECK`) va en migraciones SQL escritas a mano.
- **Concurrencia en la base:** `UPDATE … WHERE` condicionales, `CHECK`, transacciones y una columna `version` para el bloqueo optimista.
- **Tareas programadas** (vencimiento de reservas, conciliación de pagos y reintento de webhooks) como barridos dentro de la API, protegidos con `pg_try_advisory_lock` para que corra una sola instancia.
- **Búsqueda:** full-text search de Postgres en `spanish`, con `unaccent`, `pg_trgm` e índices GIN. Sin motor externo.
- **Límites de intentos, sesiones e idempotencia** en tablas de Postgres.
- **Fuera de la Fase 1:** Redis, PostGIS y WebSocket.

## Alternativas descartadas

- **Prisma:** el SQL que genera es menos controlable y las migraciones a mano (índices parciales, columnas generadas) son más incómodas.
- **Redis para sesiones, rate limit y colas:** un servicio más que operar y respaldar, para un volumen que Postgres maneja de sobra.
- **Cola de trabajos (BullMQ, pg-boss):** los barridos con advisory lock alcanzan para un trabajo por minuto.
- **Elasticsearch o Meilisearch:** el catálogo es chico; se revisa cuando lo pida.

## Consecuencias

- Toda la lógica crítica se prueba con tests de integración contra un Postgres real (Testcontainers).
- Postgres es punto único de falla: backups y restauración probada antes de producción (prompt 10).
- Los barridos tienen una latencia de hasta un minuto: aceptable para reservas de 30 minutos.
