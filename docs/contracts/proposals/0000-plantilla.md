# NNNN · Título corto del cambio

- **Estado:** propuesta
- **Fecha:** AAAA-MM-DD
- **Rol que propone:** front | back
- **Rama donde surgió:** `front/…` o `back/…`
- **PR que la implementa:** (cuando exista) `contracts/<tema>`

## Motivo

Qué falta o qué está mal en el contrato actual, y qué pantalla, flujo o regla lo necesita. Citá las reglas (`R-…`), los flujos o las transiciones (`O…`, `P…`) de `docs/domain/` que correspondan.

## Cambio propuesto

Qué se agrega, cambia o elimina en `libs/contracts`: esquemas, endpoints, `code` de error, estados, settings o filtros. Si ayuda, un fragmento ilustrativo:

```ts
// Ilustrativo
```

¿Es compatible con lo que ya existe? Si no, qué se rompe.

## Impacto

- **Front:** qué pantallas, mocks o fixtures hay que tocar.
- **Back:** qué endpoints, validaciones, tablas o tests hay que tocar.
- **`docs/domain/`:** qué archivos se actualizan (reglas, estados, errores, modelo).

## Alternativa

Qué otra opción se consideró (incluido "no cambiar nada y resolverlo de un solo lado") y por qué se descarta.

## Tipo local mientras tanto

Qué tipo provisorio se usa en la rama de feature hasta que se mergee el contrato, y dónde está.
