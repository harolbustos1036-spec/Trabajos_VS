import { Transaccion } from "./Transaccion.js";

/**
 * Historial de transacciones en localStorage (RF-08): serializa con toJSON()
 * y reconstruye con el método estático Transaccion.desdeJSON().
 * El almacén se inyecta, así que también se puede probar fuera del navegador.
 */
export class Historial {
  static #CLAVE = "coquito-amarillo:transacciones";
  #almacen;

  constructor(almacen = null) {
    this.#almacen = almacen ?? Historial.#detectar();
  }

  static #detectar() {
    try {
      return globalThis.localStorage ?? null;
    } catch {
      return null; // acceso bloqueado por el navegador
    }
  }

  #leer() {
    try {
      const crudo = this.#almacen?.getItem(Historial.#CLAVE);
      const datos = crudo ? JSON.parse(crudo) : [];
      return Array.isArray(datos) ? datos : [];
    } catch {
      return [];
    }
  }

  /** @returns {Transaccion[]} las transacciones guardadas, ignorando registros dañados. */
  listar() {
    return this.#leer().flatMap((registro) => {
      try {
        return [Transaccion.desdeJSON(registro)];
      } catch {
        return [];
      }
    });
  }

  /** @returns {boolean} false si el navegador no permitió guardar. */
  agregar(transaccion) {
    const lista = this.#leer();
    lista.push(transaccion.toJSON());
    try {
      this.#almacen?.setItem(Historial.#CLAVE, JSON.stringify(lista));
      return Boolean(this.#almacen);
    } catch {
      return false;
    }
  }

  limpiar() {
    try {
      this.#almacen?.removeItem(Historial.#CLAVE);
    } catch {
      /* sin acceso al almacenamiento: nada que borrar */
    }
  }
}
