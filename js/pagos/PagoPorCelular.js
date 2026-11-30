import { MedioPago } from "./MedioPago.js";
import { ErrorValidacion } from "../modelo/ErrorValidacion.js";

/** Clase abstracta para billeteras con celular (Nequi, Daviplata). */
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

    if (!/^3\d{9}$/.test(this.#celular)) {
      throw new ErrorValidacion("El celular debe tener 10 dígitos y empezar por 3");
    }
  }

  resumen() { return `${this.etiqueta} · celular ***${this.#celular.slice(-4)}`; }
}
