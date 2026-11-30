import { MedioPago } from "./MedioPago.js";
import { ErrorValidacion } from "../modelo/ErrorValidacion.js";

/**
 * Clase abstracta intermedia para billeteras que se identifican con un celular
 * colombiano (Nequi, Daviplata). Concentra la validación del número para no
 * repetirla; cada subclase solo define su etiqueta y su comisión.
 */
export class PagoPorCelular extends MedioPago {
  #celular;

  constructor({ celular } = {}) {
    super();
    if (new.target === PagoPorCelular) {
      throw new TypeError("PagoPorCelular es abstracta: use una subclase");
    }
    this.#celular = String(celular ?? "").replace(/[\s-]/g, "");
  }

  validar() {
    // Celulares en Colombia: 10 dígitos y empiezan por 3
    if (!/^3\d{9}$/.test(this.#celular)) {
      throw new ErrorValidacion("El celular debe tener 10 dígitos y empezar por 3");
    }
  }

  resumen() { return `${this.etiqueta} · celular ***${this.#celular.slice(-4)}`; }
}
