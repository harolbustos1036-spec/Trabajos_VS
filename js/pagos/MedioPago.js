import { ErrorValidacion } from "../modelo/ErrorValidacion.js";

/** Clase abstracta de medios de pago. procesar() es el método plantilla; cada subclase completa los pasos. */
export class MedioPago {
  static DESCRIPCION = "";

  constructor() {
    if (new.target === MedioPago) {
      throw new TypeError("MedioPago es abstracta: use una subclase");
    }
  }

  get etiqueta() { return this.constructor.name; }

  validar() {
    throw new Error(`${this.constructor.name} debe implementar validar()`);
  }
  calcularComision(monto) {
    throw new Error(`${this.constructor.name} debe implementar calcularComision()`);
  }
  /** Texto para el recibo, sin datos sensibles. */
  resumen() {
    throw new Error(`${this.constructor.name} debe implementar resumen()`);
  }

  finalizar() {}

  procesar(monto) {
    if (!Number.isFinite(monto) || monto <= 0) {
      throw new ErrorValidacion("El monto a pagar debe ser positivo");
    }
    try {
      this.validar();
      const comision = this.calcularComision(monto);
      return Object.freeze({ medio: this.etiqueta, monto, comision, total: monto + comision });
    } finally {
      this.finalizar();
    }
  }
}
