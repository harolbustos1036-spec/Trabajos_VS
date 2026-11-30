import { ErrorValidacion } from "../modelo/ErrorValidacion.js";

/**
 * MedioPago «abstracta»: define el contrato común de los medios de pago.
 *
 * Patrón Método Plantilla (Gamma et al., 1994): procesar() fija el algoritmo
 * (validar → calcular comisión → limpiar) y las subclases completan los pasos
 * variables. Agregar un medio nuevo = crear una subclase; esta clase no cambia
 * (principio abierto/cerrado).
 */
export class MedioPago {
  /** Texto corto que la interfaz muestra junto al medio (lo define cada subclase). */
  static DESCRIPCION = "";

  constructor() {
    if (new.target === MedioPago) {
      throw new TypeError("MedioPago es abstracta: use una subclase");
    }
  }

  /** Nombre legible del medio. Las subclases lo sobrescriben. */
  get etiqueta() { return this.constructor.name; }

  /** «Abstractos»: cada subclase DEBE implementarlos. */
  validar() {
    throw new Error(`${this.constructor.name} debe implementar validar()`);
  }
  calcularComision(monto) {
    throw new Error(`${this.constructor.name} debe implementar calcularComision()`);
  }
  /** Texto seguro para el recibo: nunca incluye datos sensibles completos. */
  resumen() {
    throw new Error(`${this.constructor.name} debe implementar resumen()`);
  }

  /** Gancho opcional: se ejecuta siempre al terminar procesar() (p. ej. borrar datos). */
  finalizar() {}

  /** Método plantilla. @param {number} monto en COP */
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
