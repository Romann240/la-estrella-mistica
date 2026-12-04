# 0010 · La vista previa como referencia visual

- **Estado:** aceptada
- **Fecha:** 2026-12-03

## Contexto

Antes del repo se hizo `VISTA-PREVIA-ESTRELLA.html`: una tienda y un panel navegables en un solo archivo, con la dirección estética elegida. Tiene lógica de demo (`localStorage`, cuentas falsas, Mercado Pago simulado, estados de pedido viejos) que contradice el dominio.

## Decisión

- La vista previa y sus capturas (390 y 1440 px) viven en [`docs/design/vista-previa/`](../design/vista-previa/README.md).
- **El aspecto lo define la vista previa; el comportamiento lo define `docs/domain/`.** Ante un conflicto, cada fuente manda en lo suyo.
- Del CSS mandan los valores de la **última capa** (la vista previa tiene tres capas que se pisan).
- Las fotos parecen generadas con IA: son placeholders, no fotos de producto.
- Los productos, precios, categorías y textos de la vista previa son de muestra: no se copian al seed como reales.
- Cada prompt de UI compara sus capturas con las de `docs/design/vista-previa/capturas/` y justifica cualquier diferencia.

## Alternativas descartadas

- **Portar el código de la vista previa:** el CSS tiene capas superpuestas y la lógica no sirve para producción.
- **Rediseñar desde cero:** la dirección visual ya está elegida y aprobada.
- **Dejarla fuera del repo:** cada sesión dependería de un archivo externo que se puede perder o desactualizar.

## Consecuencias

- El repo carga un HTML de unos 400 KB (base64) y 8 PNG. Se marca con `-diff` en `.gitattributes`.
- La vista previa no se edita: si cambia la dirección visual, se reemplaza con un PR y se actualiza este ADR.
