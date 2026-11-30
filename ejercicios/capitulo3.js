// Capítulo 3 · Laboratorio y trabajo en grupo

class MedioPago {
  constructor() {
    if (new.target === MedioPago) {
      throw new TypeError("MedioPago es abstracta: use una subclase");
    }
  }

  calcularComision() {
    throw new Error(`${this.constructor.name} debe implementar calcularComision()`);
  }

  procesar(monto) {
    const comision = this.calcularComision(monto);
    return `${this.constructor.name}: $${monto} + $${comision} = $${monto + comision}`;
  }
}

class PagoTarjeta extends MedioPago {
  calcularComision(monto) { return Math.round(monto * 0.029); }
}
class PagoNequi extends MedioPago {
  calcularComision() { return 0; }
}

// Reto: solo se agrega una clase.
class PagoDaviplata extends MedioPago {
  calcularComision() { return 800; }
}

const medios = [new PagoTarjeta(), new PagoNequi(), new PagoDaviplata()];
medios.forEach((m) => console.log(m.procesar(50000)));

try {
  new MedioPago();
} catch (e) {
  console.log("Error esperado →", e.message);
}

// Solo el administrador puede cambiar precios; la validación vive en Producto.cambiarPrecio().

class Usuario {
  #nombre;
  #correo;

  constructor(nombre, correo) {
    this.#nombre = nombre;
    this.#correo = correo;
  }

  get nombre() { return this.#nombre; }
  get correo() { return this.#correo; }

  puedeCambiarPrecios() { return false; }

  describir() { return `${this.#nombre} <${this.#correo}>`; }
}

class Cliente extends Usuario {
  describir() { return `Cliente: ${super.describir()}`; }
}

class Administrador extends Usuario {
  puedeCambiarPrecios() { return true; }
  describir() { return `Administrador: ${super.describir()}`; }
}

class ProductoSeguro {
  #precio;

  constructor(nombre, precio) {
    this.nombre = nombre;
    this.#precio = precio;
  }

  get precio() { return this.#precio; }

  cambiarPrecio(usuario, nuevoPrecio) {
    if (!usuario.puedeCambiarPrecios()) {
      throw new Error(`${usuario.nombre} no tiene permiso para cambiar precios`);
    }
    if (!Number.isFinite(nuevoPrecio) || nuevoPrecio <= 0) {
      throw new RangeError("El precio debe ser un número positivo");
    }
    this.#precio = nuevoPrecio;
  }
}

const cafe = new ProductoSeguro("Café de origen 500 g", 38000);
const cliente = new Cliente("Ana", "ana@correo.com");
const admin = new Administrador("Luis", "luis@coquito.com");

console.log(cliente.describir());
console.log(admin.describir());

try {
  cafe.cambiarPrecio(cliente, 40000);
} catch (e) {
  console.log("Error esperado →", e.message);
}

cafe.cambiarPrecio(admin, 40000);
console.log("Precio tras el cambio del admin:", cafe.precio);
