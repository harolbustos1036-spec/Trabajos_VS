# Coquito Amarillo SAS · Tienda web (prototipo)

Web App de una sola página (HTML5 + CSS3 + JavaScript ES6+ sin frameworks) cuyo modelo de dominio
está hecho con POO estricta y que consume dos servicios API externos. Proyecto integrador de la
Unidad 3 · LPW01 · Fundación Universitaria María Cano · 2026-2.

> Coquito Amarillo SAS es una empresa ficticia con fines académicos. Las comisiones y tarifas de
> envío son valores ilustrativos.

## Cómo ejecutarlo

Los módulos ES **no cargan** abriendo `index.html` con doble clic (`file://`). Opciones:

1. **VS Code:** instala la extensión *Live Server*, clic derecho sobre `index.html` → *Open with Live Server*.
2. **Terminal:** `npx serve .` (o `python -m http.server 8000`) y abre la dirección que muestre.
3. **GitHub Pages:** publica la rama principal desde *Settings → Pages*.

Pruebas del dominio (sin navegador): `npm test`.

## Estructura

```
index.html · css/estilos.css · data/productos.json · data/ciudades.json
js/main.js                      punto de entrada (arma las dependencias)
js/modelo/                      Usuario, Cliente, Producto, ItemCarrito, Carrito, Transaccion,
                                Dinero, Historial, ErrorValidacion
js/pagos/                       MedioPago (abstracta), PagoTarjeta, PagoPSE, PagoNequi,
                                PagoDaviplata, PagoPorCelular (abstracta intermedia)
js/servicios/                   ServicioDivisas (API 1), ServicioClima (API 2), ServicioEnvio
js/ui/                          CheckoutUI (controlador), dom.js
pruebas/pruebas.mjs · ejercicios/ · RESPUESTAS.md
```

## Diagrama de clases (UML)

```mermaid
classDiagram
  class Usuario {
    <<abstracta>>
    -id
    -nombre
    -correo
    +describir()*
  }
  class Cliente {
    -destino
    +describir()
  }
  class Producto {
    -sku
    -nombre
    -precio
    -stock
    +reservar(cantidad)
    +liberar(cantidad)
    +hayDisponible(cantidad)
    +desdeJSON(obj)$
  }
  class ItemCarrito {
    -producto
    -cantidad
    +subtotal
  }
  class Carrito {
    -items : Map
    +agregar(producto, cantidad)
    +quitar(sku)
    +modificar(sku, cantidad)
    +subtotal
  }
  class Transaccion {
    -id
    -fecha
    -estado
    -cliente
    -items
    -envio
    -pago
    -moneda
    -tasa
    +crear(datos)$
    +desdeJSON(obj)$
    +pagar(medio)
    +toJSON()
    +total
  }
  class MedioPago {
    <<abstracta>>
    +procesar(monto)
    +validar()*
    +calcularComision(monto)*
    +resumen()*
  }
  class PagoPorCelular {
    <<abstracta>>
    -celular
    +validar()
  }
  class PagoTarjeta
  class PagoPSE
  class PagoNequi
  class PagoDaviplata
  class ServicioDivisas {
    +factor(de, a)
  }
  class ServicioClima {
    +actual(lat, lon)
  }
  class ServicioEnvio {
    +distanciaKm(destino)
    +costo(km, llueve, subtotal)
    +cotizar(datos)
  }
  class CheckoutUI {
    +iniciar()
  }
  class Historial {
    +agregar(tx)
    +listar()
    +limpiar()
  }
  Usuario <|-- Cliente
  MedioPago <|-- PagoTarjeta
  MedioPago <|-- PagoPSE
  MedioPago <|-- PagoPorCelular
  PagoPorCelular <|-- PagoNequi
  PagoPorCelular <|-- PagoDaviplata
  Carrito *-- ItemCarrito
  ItemCarrito --> Producto
  Transaccion --> Cliente
  Transaccion ..> MedioPago : pagar(medio)
  Historial ..> Transaccion
  CheckoutUI ..> Carrito
  CheckoutUI ..> Transaccion
  CheckoutUI ..> Historial
  CheckoutUI ..> ServicioDivisas
  CheckoutUI ..> ServicioClima
  CheckoutUI ..> ServicioEnvio
```

## Los cuatro pilares en el proyecto

| Pilar | Dónde se evidencia |
|---|---|
| Encapsulamiento | `#precio`/`#stock` en `Producto` (solo cambian con `reservar`/`liberar`); `#cliente`, `#pago`, `#estado` en `Transaccion`; la tarjeta guarda sus datos en privados y los borra al terminar |
| Herencia | `Cliente extends Usuario`; `PagoNequi`/`PagoDaviplata extends PagoPorCelular extends MedioPago`; `ErrorValidacion extends Error` |
| Polimorfismo | `transaccion.pagar(medio)` envía `procesar()` sin saber si es tarjeta, PSE, Nequi o Daviplata |
| Abstracción | `Usuario`, `MedioPago` y `PagoPorCelular` no se instancian (`new.target`); sus métodos abstractos lanzan error |

## Trazabilidad de requerimientos

| RF | Dónde |
|---|---|
| RF-01 | `Usuario`/`Cliente` validan nombre, correo, destino y autorización de datos |
| RF-02 | `data/productos.json` → `Producto.desdeJSON()` |
| RF-03 | `Carrito`/`ItemCarrito` (no superan el stock) |
| RF-04 | `ServicioEnvio` + `ServicioClima` (API 2) + geolocalización del navegador |
| RF-05 | `ServicioDivisas` (API 1) + `Dinero` |
| RF-06 | `MedioPago` y subclases: cada una valida sus datos |
| RF-07 | `Transaccion`: id, fecha, tasa usada, estado y recibo |
| RF-08 | `Historial` (localStorage) con `toJSON()` y `Transaccion.desdeJSON()` |

## Decisiones de diseño (tomadas a partir del diagrama propuesto)

1. **Las APIs viven solo en clases de servicio y fallan «con elegancia».** `ServicioDivisas` y
   `ServicioClima` usan `async/await`, un tiempo máximo con `AbortController` y valores de
   respaldo; si la API falla, la compra continúa y la interfaz avisa. Cambiar de proveedor toca un
   solo archivo.
2. **`Transaccion` congela lo que se cobró.** Guarda precios, envío, tasa, fecha y fuente de la
   tasa al crearse; solo se crea con `crear()`/`desdeJSON()` (constructor protegido por un
   `Symbol`) y su `toJSON()` nunca incluye datos de tarjeta.
3. **La interfaz no tiene reglas de negocio y recibe sus dependencias por el constructor.**
   `CheckoutUI` solo lee formularios y muestra resultados; `main.js` arma los servicios y registra
   los medios de pago. Agregar un medio = crear su clase y una línea en `main.js`.

## Cambios respecto al diagrama propuesto (justificación)

| Cambio | Motivo |
|---|---|
| `Dinero` | Concentra monedas, redondeo y formato; evita duplicar esa regla en la interfaz y en `Transaccion` |
| `Historial` | Separa la persistencia en `localStorage` (RF-08) del modelo; recibe el almacén por parámetro y se puede probar |
| `ErrorValidacion` | La interfaz distingue errores de negocio (se muestran tal cual) de errores técnicos |
| `PagoPorCelular` | Nequi y Daviplata comparten la validación del celular; evita código repetido |
| `PagoDaviplata` | Aplica el principio abierto/cerrado (Reto 3.5) |
| `ui/dom.js` | Construye el DOM sin `innerHTML`, así el texto del usuario nunca se interpreta como HTML |

## APIs usadas y atribución

| Servicio | Uso | Atribución |
|---|---|---|
| [ExchangeRate-API](https://www.exchangerate-api.com/docs/free) (`open.er-api.com`) | Tasas de cambio COP ↔ USD/EUR | Visible en el pie de página |
| [Open-Meteo](https://open-meteo.com/en/docs) | Clima en el destino (recargo por lluvia) | Datos CC BY 4.0, visible en el pie de página |
| Geolocation API del navegador | Coordenadas del cliente (con su permiso, solo en HTTPS o `localhost`) | — |

## Datos personales

Aviso de privacidad y casilla de autorización obligatoria (Ley 1581 de 2012). El prototipo solo
guarda en el navegador el historial de transacciones; **los datos de tarjeta nunca se almacenan ni
se envían** y solo se muestran los últimos cuatro dígitos.

## Equipo

- Integrante 1 — rol (modelo)
- Integrante 2 — rol (servicios)
- Integrante 3 — rol (interfaz)

## Versión 2: presentación más realista

- **Imágenes de producto**: cada producto muestra una ilustración original en `img/productos/<SKU>.svg` (con texto alternativo para accesibilidad). Son ilustraciones propias, no fotografías.
- **Cambiar a fotos reales**: guarda tu foto en `img/productos/` (por ejemplo `CAF-500.jpg`) y en `data/productos.json` cambia el campo `"imagen"` de ese producto a `"img/productos/CAF-500.jpg"`. No hay que tocar código. Usa fotos propias o con licencia (Unsplash, Pexels) y cita al autor si la licencia lo pide. Formato recomendado: cuadrado, 800×800 px.
- **Nuevos campos en `Producto`**: `descripcion`, `imagen` y `etiqueta` (opcionales, con getters).
- **Interfaz**: portada con banner, filtros por categoría y buscador, tarjetas con fotos, carrito con miniaturas y botones − / +, barra de envío gratis, medios de pago como tarjetas, formato automático de tarjeta y vencimiento, avisos que se cierran solos, barra inferior de total en móvil y recibo tipo ticket imprimible.
