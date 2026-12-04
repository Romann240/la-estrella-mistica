# Pendientes (`A VALIDAR`)

Decisiones de negocio, legales o de contenido que **no se inventan** (CLAUDE.md). Mientras estén abiertas, el código usa `null`, datos visiblemente de ejemplo ("Ejemplo · …") o un `code` claro cuando algo bloquea un flujo.

**Qué bloquea:**

- **Diseño:** no se puede cerrar la UI sin el dato.
- **Seed:** el seed usa ejemplos hasta tenerlo.
- **Producción:** no se sale al público sin resolverlo (prompt 10).

Cuando un ítem se resuelve, se marca `Resuelto` con la fecha y dónde quedó el dato (setting, seed, documento).

| # | Qué | Quién lo define | Qué bloquea | Notas |
| --- | --- | --- | --- | --- |
| AV-01 | **Categorías** reales del catálogo | Cliente | Diseño · Seed · Producción | La vista previa usa velas de forma, velas de color, esencias y sahumerios; el contexto nombra sahumerios, bombas de humo y esencias. No coinciden |
| AV-02 | **Intenciones** o propósitos para filtrar (limpieza, protección, abundancia…) | Cliente | Diseño · Seed · Producción | |
| AV-03 | **Atributos y sus valores** por tipo de producto (aromas, tamaños, colores) | Cliente | Seed · Producción | El modelo ya admite atributos libres (D6) |
| AV-04 | **Precios** de los productos | Cliente | Producción | El seed usa precios redondos de ejemplo |
| AV-05 | **Formato del SKU** | Cliente | Seed | Recomendación: que no empiece con `EM-`, para no confundirse con el código del pedido |
| AV-06 | **Costos y zonas de envío**: tarifas por provincia, qué cubre el "envío local" y plazos | Cliente | Producción | Sin tarifas, la API responde `SHIPPING_NOT_CONFIGURED` y solo hay retiro |
| AV-07 | **Correo para envíos nacionales** (empresa, contrato, cómo se cotiza) | Cliente | Producción | La integración con el correo es de la Fase 2 |
| AV-08 | **Facturación electrónica (ARCA)**: quién factura, cómo y en qué momento | Contador | Producción | Al cobrar online hay que emitir factura |
| AV-09 | **Política de privacidad y términos y condiciones** | Abogado | Producción | |
| AV-10 | **Ley 25.326**: registro de la base, plazo de retención de datos tras la baja de la cuenta, derechos de acceso y rectificación | Abogado | Producción | La baja de la cuenta ya anonimiza (R-CUST-04); falta el plazo de retención |
| AV-11 | **Defensa del consumidor**: botón de arrepentimiento, datos del comercio visibles y lo que exige hoy la normativa | Abogado | Producción | Ya hay `orders_withdrawal_requests` (R-LEGAL-02) |
| AV-12 | **Datos del comercio**: razón social, CUIT, dirección y email de contacto (setting `store.legal`) | Cliente · Contador | Producción | |
| AV-13 | **Bombas de humo**: si son pirotecnia regulada y si el correo las acepta | Abogado · Cliente | Seed · Producción | Hasta confirmarlo, se marcan "solo retiro" |
| AV-14 | **Proveedor de imágenes** (almacenamiento compatible con S3) | Dev · Cliente (costo) | Producción | En desarrollo, MinIO |
| AV-15 | **Fotos reales de producto** | Cliente | Producción | Las de la vista previa parecen generadas con IA: son placeholders |
| AV-16 | **Fotos ambientales** del hero y de terapias | Cliente | Producción | Pueden quedar si el cliente las aprueba |
| AV-17 | **Textos de voz** ("Encendé tu ritual", "Elegí por dónde empezar", "Un momento para vos") y textos institucionales (sobre nosotros, preguntas frecuentes, envíos y cambios) | Cliente | Diseño · Producción | Los de la vista previa son la referencia del tono |
| AV-18 | **Mensajes de error y de estado** de la tienda | Cliente | Producción | Hay sugerencias en [errores.md](errores.md) y [maquina-de-estados.md](maquina-de-estados.md) |
| AV-19 | **Terapias**: nombres, descripciones, duración, modalidades y precio de referencia | Cliente | Seed · Producción | Sin promesas de salud (R-THER-02) |
| AV-20 | **Número de WhatsApp** (setting `store.whatsapp`) | Cliente | Producción | |
| AV-21 | **Umbral de poco stock** (default 3) | Cliente | — | Editable desde Configuración |
| AV-22 | **Logo en SVG** (o PNG grande con fondo transparente) | Cliente | Diseño | El de la vista previa es una miniatura de 80 px |
| AV-23 | **Email al cliente por pago tardío sin stock** ("te vamos a devolver el dinero") | Cliente | Producción | En la Fase 1 hay cuatro emails y este no está (flujo 5) |
| AV-24 | **Dominio y remitente de email** (dominio verificado en Resend) | Cliente · Dev | Producción | Prompt 10 |
