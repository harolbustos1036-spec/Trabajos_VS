import { Producto } from "./Producto.js";
import { ErrorValidacion } from "./ErrorValidacion.js";

/** Línea del carrito: un producto y una cantidad que nunca supera el stock. */
export class ItemCarrito {
  #producto;
  #cantidad;

  constructor(producto, cantidad = 1) {
    if (!(producto instanceof Producto)) {
      throw new ErrorValidacion("El ítem requiere un Producto válido");
    }
    this.#producto = producto;
    this.cantidad = cantidad; // pasa por el setter → se valida
  }

  get producto() { return this.#producto; }
  get cantidad() { return this.#cantidad; }

  set cantidad(valor) {
    if (!Number.isInteger(valor) || valor < 1) {
      throw new ErrorValidacion("La cantidad debe ser un entero mayor o igual a 1");
    }
    if (!this.#producto.hayDisponible(valor)) {
      throw new ErrorValidacion(
        `Stock insuficiente de ${this.#producto.nombre}: disponibles ${this.#producto.stock}`
      );
    }
    this.#cantidad = valor;
  }

  get subtotal() { return this.#producto.precio * this.#cantidad; }
}
