# Vista previa · referencia visual

> **El aspecto lo define la vista previa; el comportamiento lo define [`docs/domain/`](../../domain/).** (D26, [ADR 0010](../../adr/0010-vista-previa-referencia-visual.md))

## Qué hay acá

| Archivo | Qué es |
| --- | --- |
| [`VISTA-PREVIA-ESTRELLA.html`](VISTA-PREVIA-ESTRELLA.html) | La tienda y el panel navegables en un solo archivo, con las imágenes en base64. Se abre directo en el navegador |
| `capturas/inicio-390.png`, `capturas/inicio-1440.png` | Inicio en celular y en escritorio |
| `capturas/catalogo-390.png`, `capturas/catalogo-1440.png` | Catálogo |
| `capturas/ficha-390.png`, `capturas/ficha-1440.png` | Ficha de producto |
| `capturas/panel-390.png`, `capturas/panel-1440.png` | Panel de administración |

**No se edita.** Si cambia la dirección visual, se reemplaza con un PR y se actualiza el ADR 0010. Cada prompt de UI compara sus capturas en 390 y 1440 px con estas, y justifica cualquier diferencia.

> **Las fotos parecen generadas con IA y no son de producto real.** Sirven para mocks y para `/dev/*`, pero no salen a producción como fotos de producto (`A VALIDAR`, AV-15 y AV-16 en [a-validar.md](../../domain/a-validar.md)).

## Cómo leer el CSS

El CSS tiene **tres capas que se pisan entre sí**, porque se fue iterando. **Mandan los valores de la última capa** (la que empieza con `:root{--night:#1b111c;…}`). Es referencia visual, no código a portar.

## Qué se copia tal cual

Resumen de la sección 1.1 del arranque del front; el detalle fino lo toma el 03-FRONT.

- **Paleta** (valores finales), que ya sale del logo (estrella dorada sobre violeta):

  | Rol | Valor |
  | --- | --- |
  | Noche (fondos oscuros) | `#1b111c` · hero `#180e1a` · spotlight `#28192a` · footer `#211425` · barra superior `#241525` |
  | Profundo / ciruela | `#2d192e` · `#421f43` |
  | Dorado (acento) | `#e9bf88` · botón primario `#ecc998`, hover `#ffe0b3`, texto encima `#271825` |
  | Papel / crema | fondo `#f5eee5` · marfil `#fff6e8` · card `#fff8ef` |
  | Tinta / texto | `#251724` · apagado `#645360` · eyebrow sobre claro `#8a536f` |
  | Líneas | `#ded0c9` |
  | Hover de nav | `#782e5d` |
  | Panel | barra lateral `#26162b` · activo `#51304f` con filete `#efc18d` · métricas con borde superior `#9f6984` |
  | Estado de stock | ok `#e0eee1` / `#264c32` · bajo `#f7e6ce` / `#754619` |

  Se verifican con un test de contraste WCAG AA; si alguno no pasa, se corrige lo mínimo y se documenta.
- **Tipografía:** títulos en serif grande y apretada (`h1` `clamp(4rem, 8.9vw, 9.2rem)`, line-height `.82`, letter-spacing `-.085em`), con la palabra destacada en **itálica dorada**. Texto en sans del sistema 16/1.5. Eyebrows en mayúsculas con tracking amplio. **Georgia es un placeholder:** la fuente final se elige en el 03-FRONT.
- **Forma:** esquinas rectas (radio 0 o 1 px) en todo, salvo el sello del logo y el corazón. Botones de 43 px de alto mínimo; primario dorado sólido, secundario con borde fino; "Ver producto" es un link subrayado.
- **Layout:** contenedor `min(90%, 1340px)`, secciones con 81 px de padding vertical (50 px desde 860 px hacia abajo), cortes en 860 y 520 px, grilla de 4 a 2 columnas.
- **Componentes:** header crema en grilla `1fr auto 1fr`; hero a todo el ancho con foto y degradado de noche; cards de colección altas con filete dorado en hover; spotlight en dos columnas sobre noche; card de producto; bloque oscuro de terapias; drawer "Agregado al carrito" de 430 px desde la derecha; panel con barra lateral oscura de 240 px, métricas con filete y tablas con pills de stock.
- **Movimiento** (todo se apaga con `prefers-reduced-motion`): entrada de la itálica del `h1`, parallax suave del hero solo con `pointer: fine`, cards escalonadas cada 75 ms, zoom de las fotos de colección, chispas `✦` en el hero y latido del contador del carrito.

## Qué es placeholder (`A VALIDAR`)

- **Las fotos** (ver arriba). La foto ambiental del hero y la de terapias pueden quedar si el cliente las aprueba.
- **Los productos, precios, textos y categorías** (velas de forma, velas de color, esencias, sahumerios). No se copian al seed como reales.
- **Los textos de voz** ("Encendé tu ritual", "Elegí por dónde empezar", "Un momento para vos"): son la referencia del tono, pero quedan para validar con el cliente.
- **Los SKU `EM-00x`** y los códigos de pedido `EM-104`: son de demo. El código real es `EM-` + 6 caracteres (D2).

## Qué NO se copia: manda `docs/domain/`

| La vista previa hace | Lo que va en la Fase 1 |
| --- | --- |
| Checkout con Mercado Pago **simulado** en la misma página | Mercado Pago Checkout Pro real (redirección), solo medios al instante, con pantallas de resultado que consultan al servidor ([flujos.md](../../domain/flujos.md), flujo 2) |
| Registro y login como pantalla aparte, previa a comprar | Cuenta obligatoria pero no un muro: registro, verificación por código e ingreso **dentro del checkout** (flujo 1). Se mantiene el look de la pantalla de cuenta |
| Cuentas en `localStorage` con PBKDF2 | Cuentas reales en la API, sesión en cookie HttpOnly con CSRF. El front no guarda contraseñas ni tokens |
| Favoritos sin cuenta en el navegador | Favoritos en la cuenta; sin sesión, el corazón pide ingresar |
| Checkout con nombre, email, entrega y dirección | Datos precargados de la cuenta (con teléfono); la dirección se puede cambiar; el envío lo calcula el servidor antes de pagar |
| Seguimiento en `#seguimiento/EM-...` | Link público con token aleatorio no adivinable; el código es solo para mostrar |
| Estados Nuevo → Confirmado → … → Entregado, y "Confirmar" a mano | Las dos máquinas de [maquina-de-estados.md](../../domain/maquina-de-estados.md). El admin no confirma: lo confirma el pago aprobado |
| Stock que baja al confirmar el admin | Reserva al iniciar el pago y venta al aprobarse ([reglas.md](../../domain/reglas.md), `R-STOCK-*`) |
| Historial de stock con antes → después | También motivo, quién y cuándo |
| Umbral de poco stock fijo en 3 | Se lee de la configuración |
| Variantes solo de color | Atributos libres por producto (aroma, tamaño, color…) |
| Ficha con descripción y stock | También galería, modo de uso, advertencias de seguridad y "solo retiro" |
| Filtros de categoría, texto, orden por precio y "solo con stock" | También intención, aroma, rango de precio y orden por novedades |
| Terapias como una sección con un toast | Listado y ficha con "Consultar por WhatsApp" y el mensaje armado. El aviso médico se mantiene |
| "Sobre la tienda" como un párrafo | Institucionales completos y un bloque "Sobre nosotros" al final del inicio |
| Barra superior "Vista previa · Abrir panel" | Se saca: el panel es otra app |
| Panel sin acceso, sin ABM, sin configuración y sin cancelar | Todo eso entra en el 07 y el 08 del front |
