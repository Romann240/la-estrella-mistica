# 0002 · Monolito modular NestJS con un solo schema y prefijos

- **Estado:** aceptada; la versión de NestJS la reemplaza [0011](0011-versiones-del-stack.md)
- **Fecha:** 2026-12-03

## Contexto

Es una tienda chica con un equipo de una persona. El dominio tiene partes con reglas fuertes (stock, pedidos y pagos) que necesitan transacciones que crucen módulos: aprobar un pago convierte una reserva y cambia el estado del pedido en la misma transacción.

## Decisión

- **Un solo proceso NestJS 11** (`apps/api`) con módulos: `identity`, `customers`, `catalog`, `inventory`, `orders`, `payments`, `shipping`, `therapies`, `media` y `settings`. `audit_events` es un servicio transversal.
- Cada módulo vive en `libs/api/<modulo>` y **expone una API pública** (un servicio exportado). Los demás módulos solo usan esa API; nunca importan sus tablas ni sus archivos internos.
- **Un solo schema de Postgres** (`public`). Cada tabla lleva el prefijo de su módulo: `catalog_products`, `inventory_stock`, `orders_orders`.
- Se permiten claves foráneas entre tablas de distintos módulos: protegen la integridad y no rompen el encapsulamiento del código.
- Las transacciones entre módulos las abre el módulo dueño del caso de uso y pasan como parámetro por la API pública.

## Alternativas descartadas

- **Un schema de Postgres por módulo** (como en ANTOJO): complica las FK y las migraciones sin un beneficio real a esta escala.
- **Microservicios:** transacciones distribuidas y operación de varios procesos para un tráfico que no lo justifica.
- **Un módulo único sin fronteras:** a los pocos meses todo depende de todo y no se puede extraer nada.

## Consecuencias

- Las fronteras de código se controlan con las reglas de Nx (ADR 0001) y con revisión.
- Un fallo en un módulo tira todo el proceso; se compensa con un solo deploy simple y reinicio automático.
- Si algún día un módulo necesita escalar aparte, su API pública es el punto de corte.
