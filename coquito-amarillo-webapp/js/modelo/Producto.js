import { ErrorValidacion } from "./ErrorValidacion.js";

/**
 * Producto del catálogo. Precio y stock solo cambian por operaciones
 * validadas (encapsulamiento): no existen setters públicos.
 */
export class Producto {
  static #totalCreados = 0;
  #sku;
  #nombre;
  #precio;
  #stock;
  #emoji;
  #categoria;

  constructor({ sku, nombre, precio, stock, emoji = "🛒", categoria = "Alimentos" }) {
    if (!String(sku ?? "").trim()) throw new ErrorValidacion("El producto requiere un SKU");
    if (!String(nombre ?? "").trim()) throw new ErrorValidacion("El producto requiere un nombre");
    if (!Number.isFinite(precio) || precio <= 0) {
      throw new ErrorValidacion("El precio debe ser un número positivo");
    }
    if (!Number.isInteger(stock) || stock < 0) {
      throw new ErrorValidacion("El stock debe ser un entero mayor o igual a 0");
    }
    this.#sku = String(sku).trim();
    this.#nombre = String(nombre).trim();
    this.#precio = precio;
    this.#stock = stock;
    this.#emoji = emoji;
    this.#categoria = categoria;
    Producto.#totalCreados++;
  }

  get sku() { return this.#sku; }
  get nombre() { return this.#nombre; }
  get precio() { return this.#precio; }
  get stock() { return this.#stock; }
  get emoji() { return this.#emoji; }
  get categoria() { return this.#categoria; }
  static get totalCreados() { return Producto.#totalCreados; }

  hayDisponible(cantidad = 1) {
    return Number.isInteger(cantidad) && cantidad >= 1 && cantidad <= this.#stock;
  }

  /** Descuenta stock. Devuelve el stock restante. */
  reservar(cantidad) {
    this.#validarCantidad(cantidad);
    this.#stock -= cantidad;
    return this.#stock;
  }

  /** Devuelve stock (por ejemplo, si una compra se revierte). */
  liberar(cantidad) {
    if (!Number.isInteger(cantidad) || cantidad < 1) {
      throw new ErrorValidacion("La cantidad a liberar debe ser un entero positivo");
    }
    this.#stock += cantidad;
    return this.#stock;
  }

  #validarCantidad(cantidad) {
    if (!Number.isInteger(cantidad) || cantidad < 1) {
      throw new ErrorValidacion("La cantidad debe ser un entero mayor o igual a 1");
    }
    if (cantidad > this.#stock) {
      throw new ErrorValidacion(`Stock insuficiente: ${this.#nombre} (disponibles: ${this.#stock})`);
    }
  }

  /** Método estático de fábrica: crea instancias desde datos JSON. */
  static desdeJSON(obj) {
    return new Producto(obj);
  }
}
