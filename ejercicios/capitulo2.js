// Capítulo 2 · Laboratorio y trabajo en grupo

class Producto {
  constructor(nombre, precio) {
    this.nombre = nombre;
    this.precio = precio;
  }

  describir() {
    return `${this.nombre} → $${this.precio.toLocaleString("es-CO")}`;
  }

  get precioFormateado() {
    return `$${this.precio.toLocaleString("es-CO")}`;
  }

  aplicarDescuento(porcentaje) {
    if (!Number.isFinite(porcentaje) || porcentaje < 0 || porcentaje > 50) {
      throw new RangeError("El porcentaje debe estar entre 0 y 50");
    }
    this.precio = this.precio * (1 - porcentaje / 100);
  }

  static desdeObjeto({ nombre, precio }) {
    return new Producto(nombre, precio);
  }
}

class Cliente {
  constructor(nombre, correo) {
    this.nombre = nombre;
    this.correo = correo;
  }

  saludar() {
    return `Hola, soy ${this.nombre}`;
  }

  get dominioCorreo() {
    return this.correo.split("@")[1];
  }

  static desdeObjeto({ nombre, correo }) {
    return new Cliente(nombre, correo);
  }
}

class Carrito {
  items = [];

  constructor(cliente) {
    this.cliente = cliente;
  }

  agregar(producto) {
    this.items.push(producto);
  }

  get total() {
    return this.items.reduce((suma, p) => suma + p.precio, 0);
  }

  static paraCliente(cliente) {
    return new Carrito(cliente);
  }
}

const catalogo = [
  new Producto("Café de origen 500 g", 38000),
  new Producto("Bocadillo veleño x24", 16000),
];

catalogo.forEach((p) => console.log(p.describir()));
console.log("¿Es instancia de Producto?", catalogo[0] instanceof Producto);

catalogo[0].aplicarDescuento(10);
console.log("Con 10 % de descuento:", catalogo[0].precioFormateado);

try {
  catalogo[1].aplicarDescuento(80);
} catch (e) {
  console.log(`${e.name} esperado →`, e.message);
}

const ana = Cliente.desdeObjeto({ nombre: "Ana", correo: "ana@correo.com" });
const carrito = Carrito.paraCliente(ana);
catalogo.forEach((p) => carrito.agregar(p));

console.log(ana.saludar(), "| dominio:", ana.dominioCorreo);
console.log("Total del carrito:", `$${carrito.total.toLocaleString("es-CO")}`);
