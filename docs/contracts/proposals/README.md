# Propuestas de cambio de contrato

`libs/contracts` es la única frontera entre el front y el back ([ADR 0004](../../adr/0004-contracts-frontera-unica.md)). **Nadie lo cambia dentro de su rama de feature.**

## Cuándo escribir una propuesta

Cuando, trabajando en una rama `front/*` o `back/*`, falta algo en los contratos o hay que cambiarlo: un campo, un endpoint, un `code` de error, un estado, una clave de configuración o un filtro.

## Cómo

1. **Copiá** [`0000-plantilla.md`](0000-plantilla.md) a `NNNN-titulo-corto.md`, con el siguiente número libre.
2. **Completala** en tu rama de feature y commitéala ahí (`docs(contracts): propuesta NNNN …`).
3. **Seguí trabajando con un tipo local** en tu carpeta, marcado con `A COMPLETAR EN EL NN` (el prompt que lo va a reemplazar por el del contrato). No toques `libs/contracts`.
4. **Llevá la propuesta al chat del otro rol** si lo afecta (un contrato, un estado o un `code` de error siempre lo afectan). El chat no la resuelve solo.
5. **El cambio va en un PR `contracts/<tema>` propio**, desde `main`, con la propuesta enlazada y su estado cambiado a `aceptada`.
6. Cuando se mergea, cada rama de feature hace `git merge origin/main` y reemplaza su tipo local por el del contrato.

## Estados

| Estado | Significa |
| --- | --- |
| `propuesta` | Escrita, sin revisar por el otro rol |
| `aceptada` | Hay un PR `contracts/<tema>` que la implementa |
| `rechazada` | No se hace; la propuesta dice por qué |
| `reemplazada por NNNN` | Otra propuesta la cubre |

## Reglas

- La **v1** se puede cambiar libremente hasta la salida a producción. Después, solo cambios compatibles o una v2.
- Un `code` de error nunca se renombra ni se reutiliza; si se agrega uno, se suma también a [`docs/domain/errores.md`](../../domain/errores.md).
- Si el cambio toca reglas o estados, la propuesta también actualiza `docs/domain/`.
