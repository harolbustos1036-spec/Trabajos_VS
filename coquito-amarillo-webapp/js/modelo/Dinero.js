import { ErrorValidacion } from "./ErrorValidacion.js";

/**
 * Reglas de dinero: monedas soportadas, redondeo por moneda y formato.
 * Todo el sistema trabaja en COP; otras monedas se calculan al mostrar.
 */
export class Dinero {
  static MONEDAS = Object.freeze(["COP", "USD", "EUR"]);
  static #DECIMALES = Object.freeze({ COP: 0, USD: 2, EUR: 2 });

  static #validar(moneda) {
    if (!Dinero.MONEDAS.includes(moneda)) {
      throw new ErrorValidacion(`Moneda no soportada: ${moneda}`);
    }
  }

  /** Convierte un valor en COP usando el factor (unidades de `moneda` por 1 COP). */
  static convertir(valorCOP, factor, moneda) {
    Dinero.#validar(moneda);
    const escala = 10 ** Dinero.#DECIMALES[moneda];
    return Math.round(valorCOP * factor * escala) / escala;
  }

  /** Texto con formato de moneda, p. ej. «$ 38.000» o «US$ 9,50». */
  static formatear(valor, moneda = "COP") {
    Dinero.#validar(moneda);
    const decimales = Dinero.#DECIMALES[moneda];
    return new Intl.NumberFormat("es-CO", {
      style: "currency",
      currency: moneda,
      minimumFractionDigits: decimales,
      maximumFractionDigits: decimales,
    }).format(valor);
  }
}
