# 0012 · RustFS como doble local de S3

- **Estado:** aceptada
- **Fecha:** 2026-12-07
- **Reemplaza en parte:** [0009](0009-servicios-externos-con-dobles.md) (MinIO como doble del almacenamiento)

## Contexto

El ADR 0009 eligió **MinIO** como doble local del almacenamiento compatible con S3. Al armar el Docker Compose del 02 (07/12/2026):

- `minio/minio` y `minio/mc` **ya no existen en Docker Hub** ("repository does not exist").
- `quay.io/minio/minio` y `quay.io/minio/mc` responden 401: ya no son públicos.

MinIO dejó de publicar imágenes de su edición comunitaria, así que el doble del 0009 no se puede levantar.

## Decisión

- El doble local de S3 es **RustFS** (`rustfs/rustfs:1.0.7`, licencia Apache 2.0), en el servicio `storage` del `compose.yaml`.
  - Mismos puertos que pedía MinIO: **9000** (API S3) y **9001** (consola, en `http://localhost:9001/rustfs/console/index.html`).
  - Credenciales por `RUSTFS_ACCESS_KEY` y `RUSTFS_SECRET_KEY`, tomadas de `S3_ACCESS_KEY` y `S3_SECRET_KEY` del `.env`.
- El bucket `estrella-media` lo crea el servicio `storage-init`, con la misma imagen y su cliente `rc` (`rc bucket create -p`, idempotente).
- La interfaz `Storage` y el resto del ADR 0009 no cambian. El proveedor de producción sigue `A VALIDAR`.

## Alternativas descartadas

- **SeaweedFS:** maduro, pero con otra forma de configurarse y otros puertos.
- **Garage:** pide armar un layout del cluster antes de usarlo y no trae consola.
- **Compilar MinIO desde el código fuente:** hay que mantener ese build y la edición comunitaria ya no recibe parches.

## Consecuencias

- RustFS es un proyecto más joven que MinIO. Como es solo un doble de desarrollo y de tests, una incompatibilidad se nota en los tests contra `Storage` y no en producción.
- Lo que haga falta del lado de S3 (políticas de lectura pública, URLs firmadas) se prueba contra RustFS en el prompt de imágenes y se vuelve a probar contra el proveedor real en staging.
