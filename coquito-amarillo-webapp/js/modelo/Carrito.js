import { ItemCarrito } from "./ItemCarrito.js";
import { Producto } from "./Producto.js";
import { ErrorValidacion } from "./ErrorValidacion.js";

/** Carrito: composición de ItemCarrito indexados por SKU. */
export class Carrito {
  #items = new Map();

  agregar(producto, cantidad = 1) {
    if (!(producto instanceof Producto)) {
      throw new ErrorValidacion("Solo se pueden agregar productos del catálogo");
    }
    const existente = this.#items.get(producto.sku);
    if (existente) {
      existente.cantidad = existente.cantidad + cantidad; // el setter valida stock
      return existente;
    }
    const item = new ItemCarrito(producto, cantidad);
    this.#items.set(producto.sku, item);
    return item;
  }

  quitar(sku) {
    if (!this.#items.delete(sku)) {
      throw new ErrorValidacion("Ese producto no está en el carrito");
    }
  }

  /** Cambia la cantidad; 0 equivale a quitar el producto. */
  modificar(sku, cantidad) {
    const item = this.#items.get(sku);
    if (!item) throw new ErrorValidacion("Ese producto no está en el carrito");
    if (cantidad === 0) {
      this.quitar(sku);
      return;
    }
    item.cantidad = cantidad;
  }

  vaciar() { this.#items.clear(); }

  /** Copia del contenido: el arreglo interno no se expone. */
  get items() { return [...this.#items.values()]; }
  get vacio() { return this.#items.size === 0; }
  get cantidadTotal() { return this.items.reduce((suma, i) => suma + i.cantidad, 0); }
  get subtotal() { return this.items.reduce((suma, i) => suma + i.subtotal, 0); }
}
