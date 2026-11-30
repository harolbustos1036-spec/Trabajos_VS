import { ErrorValidacion } from "./ErrorValidacion.js";

/**
 * Usuario «abstracta»: identidad y datos de contacto validados.
 * Pilares: abstracción (no se puede instanciar) y encapsulamiento (#campos).
 */
export class Usuario {
  static #contador = 0;
  #id;
  #nombre;
  #correo;

  constructor(nombre, correo) {
    if (new.target === Usuario) {
      throw new TypeError("Usuario es abstracta: use una subclase (p. ej. Cliente)");
    }
    this.#nombre = Usuario.#validarNombre(nombre);
    this.#correo = Usuario.#validarCorreo(correo);
    this.#id = `U-${String(++Usuario.#contador).padStart(4, "0")}`;
  }

  get id() { return this.#id; }
  get nombre() { return this.#nombre; }
  get correo() { return this.#correo; }

  /** Método abstracto: cada subclase describe a su manera. */
  describir() {
    throw new Error(`${this.constructor.name} debe implementar describir()`);
  }

  static #validarNombre(nombre) {
    const limpio = String(nombre ?? "").trim().replace(/\s+/g, " ");
    if (limpio.length < 3) {
      throw new ErrorValidacion("El nombre debe tener al menos 3 caracteres");
    }
    return limpio;
  }

  static #validarCorreo(correo) {
    const limpio = String(correo ?? "").trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(limpio)) {
      throw new ErrorValidacion("El correo no tiene un formato válido");
    }
    return limpio;
  }
}
