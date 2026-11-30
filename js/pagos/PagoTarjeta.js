import { MedioPago } from "./MedioPago.js";
import { ErrorValidacion } from "../modelo/ErrorValidacion.js";

/** Pago con tarjeta. Los datos sensibles se borran al terminar procesar(); solo quedan los últimos 4 dígitos. */
export class PagoTarjeta extends MedioPago {
  static DESCRIPCION = "comisión 2,9 %";
  static #TASA = 0.029;

  #numero;
  #vencimiento;
  #cvv;
  #ultimos4;

  constructor({ numero, vencimiento, cvv } = {}) {
    super();
    this.#numero = String(numero ?? "").replace(/[\s-]/g, "");
    this.#vencimiento = String(vencimiento ?? "").trim();
    this.#cvv = String(cvv ?? "").trim();
    this.#ultimos4 = this.#numero.slice(-4);
  }

  get etiqueta() { return "Tarjeta"; }

  validar() {
    if (!/^\d{13,19}$/.test(this.#numero) || !PagoTarjeta.#luhn(this.#numero)) {
      throw new ErrorValidacion("El número de tarjeta no es válido");
    }
    if (!PagoTarjeta.#vigente(this.#vencimiento)) {
      throw new ErrorValidacion("La tarjeta está vencida o la fecha no tiene el formato MM/AA");
    }
    if (!/^\d{3,4}$/.test(this.#cvv)) {
      throw new ErrorValidacion("El CVV debe tener 3 o 4 dígitos");
    }
  }

  calcularComision(monto) {
    return Math.round(monto * PagoTarjeta.#TASA);
  }

  resumen() { return `Tarjeta terminada en ${this.#ultimos4}`; }

  /** Borra los datos sensibles (de un solo uso). */
  finalizar() {
    this.#numero = "";
    this.#vencimiento = "";
    this.#cvv = "";
  }

  /** Valida el número con el algoritmo de Luhn. */
  static #luhn(numero) {
    let suma = 0;
    let doble = false;
    for (let i = numero.length - 1; i >= 0; i--) {
      let digito = Number(numero[i]);
      if (doble) {
        digito *= 2;
        if (digito > 9) digito -= 9;
      }
      suma += digito;
      doble = !doble;
    }
    return suma % 10 === 0;
  }

  /** Valida MM/AA vigente. */
  static #vigente(texto, ahora = new Date()) {
    const partes = /^(0[1-9]|1[0-2])\/(\d{2})$/.exec(texto);
    if (!partes) return false;
    const primerDiaMesSiguiente = new Date(2000 + Number(partes[2]), Number(partes[1]), 1);
    return primerDiaMesSiguiente > ahora;
  }
}
