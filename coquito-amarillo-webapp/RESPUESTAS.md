# Respuestas del OVA · POO en JavaScript (LPW01)

Todas las actividades del libro, resueltas y explicadas. El código de los retos está en
`ejercicios/capitulo2.js` y `ejercicios/capitulo3.js`; el proyecto del Capítulo 4 está en `js/`.

---

## Capítulo 1 · Fundamentos de POO

### Trabajo en grupo (20 min): cinco objetos de Coquito Amarillo

| Objeto (ejemplo) | Clase | Estado (3 atributos) | Comportamiento (2 métodos) | Identidad (qué lo hace único) |
|---|---|---|---|---|
| Ana Restrepo | `Cliente` | nombre, correo, ciudad de entrega | `saludar()`, `describir()` | Su correo/id: otra Ana con los mismos datos sigue siendo otro objeto |
| «Café de origen 500 g» | `Producto` | sku, precio, stock | `hayDisponible(n)`, `reservar(n)` | Su SKU `CAF-500` |
| El carrito de Ana | `Carrito` | ítems, cliente, subtotal | `agregar(p, n)`, `quitar(sku)` | Es la instancia que pertenece a esa compra; otro carrito vacío no es el mismo objeto |
| La compra de Ana | `Transaccion` | id, fecha, estado | `pagar(medio)`, `toJSON()` | Su id `TX-…` |
| El pago por Nequi | `PagoNequi` | celular, comisión, estado de validación | `validar()`, `calcularComision()` | Es una instancia distinta por cada pago, aunque el celular sea igual |

### Para la plenaria

1. **¿Por qué `typeof Producto` devuelve `"function"` si lo declaramos con `class`?**
   Porque `class` es azúcar sintáctica sobre las funciones constructoras: la clase *es* una función
   cuya propiedad `prototype` guarda los métodos que comparten las instancias.
2. **¿Un método añadido a `Producto.prototype` después de crear 100 instancias lo ven todas?**
   Sí. Las instancias no copian los métodos: cuando no los encuentran en sí mismas, los buscan en
   su `[[Prototype]]` *en el momento de la llamada*, así que ven el cambio.
3. **El carrito con objetos.** Sin objetos, 5 productos con nombre, precio y cantidad exigen
   3 × 5 = 15 variables sueltas (y 1500 con 500 productos). Con objetos basta un arreglo de
   `ItemCarrito` y un método `carrito.total()` que no cambia aunque crezca el catálogo.

### Actividad 1 · Cuestionario

| # | Respuesta | Por qué |
|---|---|---|
| 1 | **B** | Un objeto tiene estado, comportamiento e identidad (Meyer, 1997). |
| 2 | **A** | La clase es la plantilla; la instancia es un objeto concreto creado a partir de ella. |
| 3 | **C** | JavaScript hereda con la cadena de prototipos `[[Prototype]]`. |
| 4 | **D** | `typeof` de una clase es `"function"`. |
| 5 | **A** | `b` no tiene `x`, pero la encuentra en su prototipo `a`: devuelve `1`. |
| 6 | **C** | `class` es azúcar sintáctica sobre prototipos, con reglas propias (modo estricto, `new` obligatorio, privados). |

---

## Capítulo 2 · Sintaxis ES6+

### Reto 2.5 · `aplicarDescuento(porcentaje)`

```js
aplicarDescuento(porcentaje) {
  if (!Number.isFinite(porcentaje) || porcentaje < 0 || porcentaje > 50) {
    throw new RangeError("El porcentaje debe estar entre 0 y 50");
  }
  this.precio = this.precio * (1 - porcentaje / 100);
}
```

Se valida primero y se modifica después: si el dato es inválido, el estado no cambia.

### Trabajo en grupo (25 min)

Resuelto en `ejercicios/capitulo2.js`: `Cliente`, `Producto` y `Carrito`, cada una con constructor,
métodos, un getter (`dominioCorreo`, `precioFormateado`, `total`) y un método estático de fábrica
(`desdeObjeto`, `paraCliente`).

### Para la plenaria

1. **¿Estático o de instancia?** Estático cuando la operación o el dato pertenece a la clase y no
   depende del estado de un objeto concreto: fábricas (`desdeJSON`), contadores (`totalCreados`),
   constantes y utilidades. De instancia cuando lee o modifica el estado de ese objeto (`reservar`).
2. **Getter `precioFormateado` frente a guardar el texto ya formateado.** El getter calcula el texto
   cada vez desde la única fuente de verdad (`precio`): nunca queda desincronizado si el precio
   cambia, no duplica datos y permite cambiar el formato o la moneda sin migrar nada.

### Actividad 2 · Autoevaluación sintáctica

**Parte A (completar el código)**

| Casilla | Respuesta |
|---|---|
| 1 | `class` |
| 2 | `constructor` |
| 3 | `this` |
| 4 | `static` |
| 5 | `new` |
| 6 | `instanceof` |

**Parte B**

| # | Respuesta | Por qué |
|---|---|---|
| 7 | **B** | Una clase no puede invocarse sin `new`: lanza `TypeError`. |
| 8 | **C** | La clase está en la zona muerta temporal: `ReferenceError`. |
| 9 | **B** | `static total` es de la clase y cada `new` lo incrementa: imprime `3`. |

---

## Capítulo 3 · Pilares de la POO

### Reto 3.5 · `PagoDaviplata` (comisión fija de $ 800)

```js
class PagoDaviplata extends MedioPago {
  calcularComision() { return 800; }
}
const medios = [new PagoTarjeta(), new PagoNequi(), new PagoDaviplata()];
medios.forEach((m) => console.log(m.procesar(50000)));
```

**Principio de diseño:** *abierto/cerrado* (abierto a extensión, cerrado a modificación), que se
apoya en el **polimorfismo**: el ciclo envía el mismo mensaje `procesar()` y cada objeto responde a
su manera. Solo se **agrega** una clase; `MedioPago` y el ciclo no se tocan.

### Trabajo en grupo (30 min): `Usuario → Cliente / Administrador`

Resuelto en `ejercicios/capitulo3.js`. Decisiones:

- **Campos privados:** `#nombre` y `#correo` en `Usuario`; `#precio` en `ProductoSeguro`.
- **Método que se sobrescribe:** `puedeCambiarPrecios()` (`false` en `Usuario`/`Cliente`, `true` en
  `Administrador`) y `describir()`, que reutiliza al padre con `super.describir()`.
- **Dónde se valida el permiso:** en `ProductoSeguro.cambiarPrecio(usuario, precio)`. Quien protege
  el estado es quien decide si el cambio es legítimo; le pregunta al usuario por polimorfismo, sin
  `if (usuario instanceof Administrador)`.

```mermaid
classDiagram
  class Usuario {
    -nombre
    -correo
    +nombre
    +correo
    +puedeCambiarPrecios() bool
    +describir() string
  }
  class Cliente {
    +describir() string
  }
  class Administrador {
    +puedeCambiarPrecios() bool
    +describir() string
  }
  class ProductoSeguro {
    -precio
    +nombre
    +precio
    +cambiarPrecio(usuario, nuevoPrecio)
  }
  Usuario <|-- Cliente
  Usuario <|-- Administrador
  ProductoSeguro ..> Usuario : consulta permiso
```

### Para la plenaria

1. **¿Por qué los campos `#` del padre no son visibles en la subclase? ¿Ventaja o limitación?**
   Porque un campo privado pertenece a la clase que lo declara, no a la cadena de prototipos.
   *Ventaja:* la subclase no puede romper las invariantes del padre y el padre puede cambiar su
   implementación sin romper a nadie. *Limitación:* JavaScript no tiene `protected`; la subclase
   debe usar los getters y métodos públicos del padre.
2. **¿Qué cambia al agregar `PagoDaviplata`?** Solo se crea la clase nueva (y se registra como
   opción en `main.js`). `MedioPago`, `Transaccion` y el ciclo que procesa los pagos no cambian.
3. **Composición mejor que herencia.** `Carrito` *tiene* `ItemCarrito`; `Transaccion` *tiene* un
   `MedioPago` y no «es un» medio de pago. Otro caso: un `Producto` *tiene* una política de
   descuento intercambiable, en vez de crear `ProductoConDescuento`, `ProductoDeTemporada`, etc.

### Actividad 3 · Quiz conceptual

| # | Respuesta | Por qué |
|---|---|---|
| 1 | **C** | Referenciar un campo privado fuera de la clase es un `SyntaxError`. |
| 2 | **A** | `this` no existe hasta que `super()` construye el objeto: `ReferenceError`. |
| 3 | **B** | Cada objeto ejecuta su propio `calcularComision()`: despacho dinámico. |
| 4 | **D** | Se verifica `new.target` en el constructor y los métodos abstractos lanzan error. |
| 5 | **B** | `"Café · Producto"`: `super.etiqueta()` funciona en cualquier método. |
| 6 | **C** | Lo contrario del encapsulamiento: que cualquiera modifique el estado interno. |
| 7 | **A** | `Cliente` *es un* `Usuario` (herencia); `Carrito` *tiene* `ItemCarrito` (composición). |

---

## Capítulo 4 · Proyecto integrador

El proyecto completo (RF-01 a RF-08) está en `index.html` y `js/`; el README explica el diseño.

### Para la plenaria

1. **Si la API de divisas cambia de proveedor, ¿cuántos archivos se modifican?** Uno:
   `servicios/ServicioDivisas.js` (más la atribución en el README y el pie de página). Un número
   tan bajo indica bajo acoplamiento y alta cohesión: lo externo está aislado en su capa y el
   dominio y la interfaz no conocen la URL ni el formato de la respuesta.
2. **Responsabilidades legales al pedir nombre, correo y ubicación (Ley 1581 de 2012).** Obtener la
   autorización previa, expresa e informada del titular; informarle la finalidad del tratamiento
   (aviso de privacidad); pedir solo los datos necesarios para esa finalidad; garantizarle los
   derechos de conocer, actualizar, rectificar y suprimir sus datos; y protegerlos con medidas de
   seguridad. En el prototipo: casilla de autorización obligatoria (validada en `Cliente`), aviso
   de privacidad visible y tarjeta que nunca se almacena ni se envía.

### Actividad final · Autoevaluación de arquitectura

**Parte A (calificable)**

| # | Respuesta | Por qué |
|---|---|---|
| 1 | **B** | Las llamadas `fetch` van en una clase de servicio, separada del modelo y de la interfaz. |
| 2 | **C** | `try/catch`, valor por defecto, aviso al usuario y la compra continúa. |
| 3 | **A** | `Transaccion` (o `Carrito`): tiene ítems, envío y comisión. |
| 4 | **D** | `PagoDaviplata extends MedioPago` sin modificar lo existente (abierto/cerrado). |
| 5 | **B** | Validar en memoria, mostrar solo los últimos cuatro dígitos y no almacenar ni enviar. |
| 6 | **C** | Registrar en la `Transaccion` la tasa y la fecha al confirmar, y no permitir cambiarlas. |

**Parte B (autodiagnóstico, no calificable).** Estado del proyecto entregado:

- [x] Cada clase tiene una sola responsabilidad clara.
- [x] El estado con reglas usa campos `#` con getters.
- [x] Hay jerarquías con herencia y métodos sobrescritos (`Usuario→Cliente`, `MedioPago→…`).
- [x] Se recorren objetos de distintas clases con la misma llamada (`procesar`).
- [x] Las URL de las APIs solo aparecen en las clases de servicio.
- [x] Todas las llamadas asíncronas manejan errores y tienen valores de respaldo.
- [x] La interfaz no contiene reglas de negocio.
- [ ] El README explica el diagrama y atribuye las APIs: **completa la sección «Equipo» con los nombres de tu grupo**.
