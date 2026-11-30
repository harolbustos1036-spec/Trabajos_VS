import { PagoPorCelular } from "./PagoPorCelular.js";

/** Pago con Nequi, sin comisión. */
export class PagoNequi extends PagoPorCelular {
  static DESCRIPCION = "sin costo";

  get etiqueta() { return "Nequi"; }

  calcularComision() { return 0; }
}
