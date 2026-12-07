# 0009 · Servicios externos detrás de interfaces, con dobles locales

- **Estado:** aceptada; el doble de S3 (MinIO) lo reemplaza [0012](0012-rustfs-como-doble-de-s3.md)
- **Fecha:** 2026-12-03

## Contexto

La tienda depende de Mercado Pago (pagos), Resend (email) y un almacenamiento compatible con S3 (imágenes). Ninguno se puede usar en desarrollo ni en la CI sin credenciales, costos o efectos reales, y Claude Code no puede mandar pedidos a servicios reales sin aprobación explícita.

## Decisión

- Cada servicio externo vive detrás de una interfaz propia:
  - `PaymentGateway` (crear preferencia, consultar pago, buscar pagos por referencia, verificar firma);
  - `EmailSender` (enviar un email transaccional a partir de una plantilla);
  - `Storage` (subir, borrar y obtener la URL pública de un objeto).
- **Dobles locales**, levantados con Docker Compose de desarrollo (`compose.yaml`, desde el 02):
  - **Mailpit** en lugar de Resend;
  - **MinIO** en lugar del proveedor S3 (bucket `estrella-media`);
  - **un servidor falso de Mercado Pago** (`tools/fake-mercadopago`, A COMPLETAR EN EL 07) que implementa solo los endpoints que usa `MercadoPagoGateway`, firma sus webhooks y tiene una página de checkout con "Aprobar", "Rechazar" y "Dejar pendiente".
- La implementación se elige por configuración (URL base y credenciales en variables de entorno). Las credenciales nunca están en el repo.
- **Prohibido** usar un servicio real (incluido el sandbox de Mercado Pago) sin aprobación explícita en el chat.

## Alternativas descartadas

- **Usar el sandbox de Mercado Pago en desarrollo y CI:** depende de la red, de credenciales y de un servicio que cambia; los tests se vuelven frágiles.
- **Mocks solo en memoria:** no prueban HTTP, firmas ni serialización.
- **Llamar a los SDK directamente desde los módulos de dominio:** ata el dominio al proveedor y lo hace imposible de testear.

## Consecuencias

- El falso de Mercado Pago tiene que seguir las formas de la documentación oficial; si Mercado Pago cambia, hay que actualizarlo.
- Staging (prompt 09) es el primer lugar donde se prueba contra el sandbox real, con aprobación.
- Cambiar de proveedor de email o de imágenes es implementar una interfaz, sin tocar el dominio.
